import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type DisbursementPort,
  type DisbursementReceipt,
  ProviderUnavailableError,
  RELEASE_PROVIDER_MODE,
  type ReleaseFundsRequest,
} from '@whitebank/contracts';
import { DataSource } from 'typeorm';
import { Clock } from '../common/clock';
import type { EnvironmentVariables } from '../config/env.validation';
import { baseOf, callOutside, isReference } from './outside-http';
import { SimulatorSwitches } from './simulator-switches.service';

export const SIMULATED_DISBURSEMENT = 'simulated-disbursement';

/** A release the service will not make. */
export class ReleaseRefusedError extends RangeError {
  constructor(message: string) {
    super(message);
    this.name = 'ReleaseRefusedError';
  }
}

/** One release as the simulator's own table returns it. */
interface StoredRelease {
  disbursement_reference: string;
  account_reference: string;
  amount_centavos: string;
  released_at: Date;
  receiving_account_reference: string | null;
}

/** What the credit is called on the borrower's account. */
export const CREDIT_DESCRIPTION = 'Loan proceeds';

/**
 * A disbursement service that is not one. It records the release of a
 * loan's funds in a table of its own in this repository and moves no money
 * anywhere. Everything it returns says so.
 *
 * It is idempotent on the request's key, exactly as the simulated core is
 * (ADR-004 R3): one row for each key, an insert that does nothing when the
 * key is already there, then a read of the row for the key. A second call
 * with a key releases nothing more and returns the first release, with the
 * time of that release.
 *
 * When a release names a receiving account (edition 2.0), it first credits
 * that account at the simulated customer profile service, under the same
 * key, and only then records the release (ADR-005, design D10). Both steps
 * are idempotent on the key, so whatever is repeated, and wherever an
 * attempt stopped, the account is credited once and the release recorded
 * once. A release that names none, as every release of edition 1.0, calls
 * no other service.
 */
@Injectable()
export class SimulatedDisbursement implements DisbursementPort {
  constructor(
    private readonly dataSource: DataSource,
    private readonly switches: SimulatorSwitches,
    private readonly clock: Clock,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async release(request: ReleaseFundsRequest): Promise<DisbursementReceipt> {
    const behaviour = await this.switches.takeNext('DISBURSEMENT');
    if (behaviour === 'OUTAGE') {
      // An outage: nothing is released.
      throw new ProviderUnavailableError(SIMULATED_DISBURSEMENT, 'OUTAGE');
    }
    const receipt = await this.record(request);
    if (behaviour === 'TIMEOUT') {
      // A timeout: the funds were released, and the answer is lost
      // (ADR-004 R8). Nothing is held while the caller waits.
      return new Promise<DisbursementReceipt>(() => {});
    }
    return receipt;
  }

  private async record(
    request: ReleaseFundsRequest,
  ): Promise<DisbursementReceipt> {
    if (typeof request.idempotencyKey !== 'string' || !request.idempotencyKey) {
      throw new ReleaseRefusedError('A request needs an idempotency key.');
    }
    if (
      !Number.isSafeInteger(request.amountCentavos) ||
      request.amountCentavos <= 0
    ) {
      throw new ReleaseRefusedError(
        'The amount must be a whole number of centavos above zero.',
      );
    }
    if (
      typeof request.accountReference !== 'string' ||
      !request.accountReference
    ) {
      throw new ReleaseRefusedError('A release names the account it is for.');
    }
    const receiving = request.receivingAccountReference ?? null;
    if (receiving !== null && !isReference(receiving)) {
      throw new ReleaseRefusedError(
        'A receiving account is named by 1 to 100 printable ASCII characters.',
      );
    }

    // The credit first, the record of the release second: a release is
    // never on record for funds that did not reach the account.
    if (receiving !== null) await this.credit(request, receiving);

    await this.dataSource.query(
      `INSERT INTO simulated_disbursements (
         idempotency_key, account_reference, amount_centavos, released_at,
         receiving_account_reference
       )
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [
        request.idempotencyKey,
        request.accountReference,
        request.amountCentavos,
        this.clock.now(),
        receiving,
      ],
    );
    const rows = await this.dataSource.query<StoredRelease[]>(
      `SELECT disbursement_reference, account_reference,
              amount_centavos::text, released_at,
              receiving_account_reference
       FROM simulated_disbursements
       WHERE idempotency_key = $1`,
      [request.idempotencyKey],
    );
    const stored = rows[0];
    if (!stored) {
      throw new Error(
        'The simulated disbursement service lost a release it had just made.',
      );
    }

    return {
      provider: {
        provider: SIMULATED_DISBURSEMENT,
        mode: RELEASE_PROVIDER_MODE,
      },
      disbursementReference: stored.disbursement_reference,
      accountReference: stored.account_reference,
      amountCentavos: Number(stored.amount_centavos),
      releasedAt: stored.released_at.toISOString(),
      // Named only when the release named one: a release of edition 1.0
      // is answered as it always was.
      ...(stored.receiving_account_reference === null
        ? {}
        : { receivingAccountReference: stored.receiving_account_reference }),
    };
  }

  /**
   * Credits the receiving account at the simulated customer profile
   * service, once for the release's key. No answer makes this service
   * unavailable too, with nothing recorded; an account that does not exist
   * is a release refused.
   */
  private async credit(
    request: ReleaseFundsRequest,
    receivingAccountReference: string,
  ): Promise<void> {
    const base = baseOf(
      this.config.get('CUSTOMER_PROFILE_URL', { infer: true }),
    );
    if (!base) {
      throw new Error(
        'A release to a receiving account needs the customer profile service, which is not configured.',
      );
    }
    let answer: { status: number; body: unknown };
    try {
      answer = await callOutside(
        'simulated-customer-profile',
        `${base}/accounts/${encodeURIComponent(receivingAccountReference)}/credits`,
        {
          method: 'POST',
          body: {
            idempotencyKey: request.idempotencyKey,
            amountCentavos: request.amountCentavos,
            description: CREDIT_DESCRIPTION,
          },
          waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }),
        },
      );
    } catch (error) {
      if (error instanceof ProviderUnavailableError) {
        // The funds could not be shown to have arrived: this service is
        // unavailable, for the same reason.
        throw new ProviderUnavailableError(
          SIMULATED_DISBURSEMENT,
          error.reason,
        );
      }
      throw error;
    }
    // 201 the first time, 200 for a key already used: credited once.
    if (answer.status === 200 || answer.status === 201) return;
    if (answer.status === 404) {
      throw new ReleaseRefusedError(
        'There is no receiving account with this reference.',
      );
    }
    throw new ReleaseRefusedError(
      'The customer profile service refused the credit.',
    );
  }
}
