import { Global, Injectable, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EditionName, EnvironmentVariables } from './env.validation';

/**
 * Which edition this instance is, and so what it does beyond edition 1.0.
 *
 * This is the one place that reads the variable (ADR-005 R2). Everything
 * that differs between the editions asks here, by name, so that the whole
 * difference can be read in this file: in edition 2.0 the current policy is
 * v2, a decision also asks the fraud check and the customer profile
 * service, the channel and offer routes exist, the channel identity is
 * seeded and its credential accepted, an approval is followed by an offer,
 * an application carries its offer, documents and checklist, a booking
 * starts from READY_FOR_BOOKING and carries a receiving account, and a
 * committed change is announced, with a stream of changes for staff. The
 * staff console, which is told the edition by the health answer, frames
 * and dresses its pages after the project's prototype in edition 2.0. A
 * loan officer may ask a referred applicant for bank statements, which the
 * borrower gives in the app and the customer profile service analyses.
 */
@Injectable()
export class Edition {
  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  get name(): EditionName {
    return this.config.get('EDITION', { infer: true });
  }

  /** True in edition 2.0: the borrower's journey is switched on. */
  get hasBorrowerJourney(): boolean {
    return this.name === '2.0';
  }
}

/** Global, so that asking for the edition does not require importing this. */
@Global()
@Module({ providers: [Edition], exports: [Edition] })
export class EditionModule {}
