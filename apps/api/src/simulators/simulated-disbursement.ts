import { Injectable } from '@nestjs/common';
import {
  type DisbursementPort,
  type DisbursementReceipt,
  ProviderUnavailableError,
  RELEASE_PROVIDER_MODE,
  type ReleaseFundsRequest,
} from '@whitebank/contracts';
import { DataSource } from 'typeorm';
import { Clock } from '../common/clock';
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
}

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
 */
@Injectable()
export class SimulatedDisbursement implements DisbursementPort {
  constructor(
    private readonly dataSource: DataSource,
    private readonly switches: SimulatorSwitches,
    private readonly clock: Clock,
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

    await this.dataSource.query(
      `INSERT INTO simulated_disbursements (
         idempotency_key, account_reference, amount_centavos, released_at
       )
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [
        request.idempotencyKey,
        request.accountReference,
        request.amountCentavos,
        this.clock.now(),
      ],
    );
    const rows = await this.dataSource.query<StoredRelease[]>(
      `SELECT disbursement_reference, account_reference,
              amount_centavos::text, released_at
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
    };
  }
}
