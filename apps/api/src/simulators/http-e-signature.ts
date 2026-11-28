import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type Envelope,
  type ESignaturePort,
  type PrepareEnvelopeRequest,
  RELEASE_PROVIDER_MODE,
} from '@whitebank/contracts';
import type { EnvironmentVariables } from '../config/env.validation';
import { baseOf, callOutside, isRecord, isReference } from './outside-http';

export const SIMULATED_E_SIGNATURE = 'simulated-e-signature';

/**
 * The adapter to the e-signature service, which in this release is a
 * simulation that runs as a process of its own
 * (simulated-services/e-signature). It is asked in edition 2.0 only.
 *
 * It hands on what the service said, in the port's shape, and decides
 * nothing: whether an envelope is signed, and by whom, is for the lending
 * code that asked to judge.
 */
@Injectable()
export class HttpESignature implements ESignaturePort {
  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async prepare(request: PrepareEnvelopeRequest): Promise<Envelope> {
    const { status, body } = await callOutside(
      SIMULATED_E_SIGNATURE,
      `${this.base()}/envelopes`,
      { method: 'POST', body: request, waitMs: this.waitMs() },
    );
    // 201 the first time, 200 for a key already used: the same envelope.
    if (status !== 200 && status !== 201) {
      throw new Error('The e-signature service did not prepare the envelope.');
    }
    return this.envelope(body);
  }

  async getEnvelope(envelopeReference: string): Promise<Envelope> {
    const { status, body } = await callOutside(
      SIMULATED_E_SIGNATURE,
      `${this.base()}/envelopes/${encodeURIComponent(envelopeReference)}`,
      { waitMs: this.waitMs() },
    );
    if (status !== 200) {
      // Lending asks only about envelopes it had prepared, so "not found"
      // is a fault between the two systems, not an answer.
      throw new Error('The e-signature service does not know the envelope.');
    }
    return this.envelope(body);
  }

  private base(): string {
    return baseOf(this.config.get('ESIGNATURE_URL', { infer: true }));
  }

  private waitMs(): number {
    return this.config.get('PROVIDER_TIMEOUT_MS', { infer: true });
  }

  /** The service's answer in the port's shape, or a refusal to use it. */
  private envelope(body: unknown): Envelope {
    if (
      !isRecord(body) ||
      !isReference(body.envelopeReference) ||
      !isReference(body.signerReference) ||
      typeof body.signed !== 'boolean'
    ) {
      throw new Error(
        'The e-signature service gave an answer that cannot be used.',
      );
    }
    const text = (value: unknown): string | null =>
      typeof value === 'string' ? value : null;
    return {
      provider: {
        provider: SIMULATED_E_SIGNATURE,
        mode: RELEASE_PROVIDER_MODE,
      },
      envelopeReference: body.envelopeReference,
      signerReference: body.signerReference,
      signed: body.signed,
      signedByReference: text(body.signedByReference),
      signedAt: text(body.signedAt),
      signatureReference: text(body.signatureReference),
    };
  }
}
