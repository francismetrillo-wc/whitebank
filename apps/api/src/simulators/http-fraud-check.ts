import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type FraudCheckPort,
  type FraudCheckResult,
  RELEASE_PROVIDER_MODE,
  type SubjectIdentity,
} from '@whitebank/contracts';
import type { EnvironmentVariables } from '../config/env.validation';
import { baseOf, callOutside, isRecord } from './outside-http';

export const SIMULATED_FRAUD_CHECK = 'simulated-fraud-check';

/**
 * The adapter to the fraud check, which in this release is a simulation
 * that runs as a process of its own (simulated-services/fraud-check). It
 * is asked in edition 2.0 only.
 */
@Injectable()
export class HttpFraudCheck implements FraudCheckPort {
  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async check(subject: SubjectIdentity): Promise<FraudCheckResult> {
    const { status, body } = await callOutside(
      SIMULATED_FRAUD_CHECK,
      `${baseOf(this.config.get('FRAUD_CHECK_URL', { infer: true }))}/checks`,
      {
        method: 'POST',
        body: subject,
        waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }),
      },
    );
    if (
      status !== 200 ||
      !isRecord(body) ||
      typeof body.flagged !== 'boolean'
    ) {
      throw new Error('The fraud check gave an answer that cannot be used.');
    }
    return {
      // The label is lending's own statement of which adapter answered,
      // not something taken on the service's word.
      provider: {
        provider: SIMULATED_FRAUD_CHECK,
        mode: RELEASE_PROVIDER_MODE,
      },
      flagged: body.flagged,
    };
  }
}
