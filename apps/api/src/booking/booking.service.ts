import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CORE_BANKING_PORT,
  type CoreBankingPort,
  DISBURSEMENT_PORT,
  type DisbursementPort,
  type DisbursementReceipt,
  type LoanAccount,
  type ProviderMode,
  RELEASE_PROVIDER_MODE,
} from '@whitebank/contracts';
import { DataSource, type EntityManager, In } from 'typeorm';
import { ApplicationEntity } from '../applications/application.entity';
import {
  type ApplicationStatus,
  assertMove,
  assertMoveInEditionTwo,
} from '../applications/application.types';
import { toApprovedTerms } from '../applications/application.views';
import {
  applicationNotFound,
  wrongState,
} from '../applications/applications.problems';
import type { AuthenticatedUser } from '../auth/staff';
import type { UserEntity } from '../auth/user.entity';
import {
  CaseHistoryService,
  SYSTEM_ACTOR,
} from '../case-history/case-history.service';
import { askProvider } from '../common/ask-provider';
import { Clock } from '../common/clock';
import { Edition } from '../config/edition';
import type { EnvironmentVariables } from '../config/env.validation';
import { philippineDate } from '../decisioning/policy/calendar';
import { OfferService } from '../offers/offer.service';
import { allMet } from '../offers/offer-rules';
import { checklistNotPassed } from '../offers/offers.problems';
import { makerChecker } from '../review/review.problems';
import {
  type BookedTerms,
  type BookingAct,
  bookingActionsFor,
  listedForBooking,
  type BookingRefusal,
  coreAnswerDisagreement,
  disbursementDisagreement,
  type FailedService,
  type FailureKind,
  refusalFor,
  signedCostDisagreement,
  statedProviderMode,
} from './booking-rules';
import {
  bookedSummary,
  checkedSummary,
  failedSummary,
  RETRIED_SUMMARY,
  submittedSummary,
} from './booking-summaries';
import { BookingEntity } from './booking.entity';
import type {
  BookingActionsView,
  BookingItemView,
  BookingStaff,
  BookingView,
  DisbursementView,
  LoanAccountView,
} from './booking.types';
import { DisbursementEntity } from './disbursement.entity';
import { LoanAccountEntity } from './loan-account.entity';
import { RepaymentInstalmentEntity } from './repayment-instalment.entity';

/** The bookings list is not paged in this release. It returns the first of these. */
const LIST_LIMIT = 200;

/** What the booking of an application adds to the application, for one viewer. */
export interface BookingParts {
  booking: BookingView | null;
  loanAccount: LoanAccountView | null;
  disbursement: DisbursementView | null;
  bookingActions: BookingActionsView;
}

/** How an attempt ended once the services had been asked. */
type AttemptOutcome =
  | { booked: true; account: LoanAccount; receipt: DisbursementReceipt }
  | {
      booked: false;
      service: FailedService;
      kind: FailureKind;
      mode: ProviderMode;
    };

const staff = (user: UserEntity): BookingStaff => ({
  id: user.id,
  fullName: user.fullName,
});

const termsOf = (booking: BookingEntity): BookedTerms => ({
  amountCentavos: booking.amountCentavos,
  tenorMonths: booking.tenorMonths,
  monthlyRateBp: booking.monthlyRateBp,
});

export const toBookingView = (booking: BookingEntity): BookingView => ({
  amountCentavos: booking.amountCentavos,
  tenorMonths: booking.tenorMonths,
  monthlyRateBp: booking.monthlyRateBp,
  idempotencyKey: booking.idempotencyKey,
  madeBy: staff(booking.madeBy),
  madeAt: booking.madeAt.toISOString(),
  checkedBy: booking.checkedBy ? staff(booking.checkedBy) : null,
  checkedAt: booking.checkedAt?.toISOString() ?? null,
  attempts: booking.attempts,
  lastFailure:
    booking.lastFailureService &&
    booking.lastFailureKind &&
    booking.lastFailureMode &&
    booking.lastFailedAt
      ? {
          service: booking.lastFailureService,
          kind: booking.lastFailureKind,
          mode: booking.lastFailureMode,
          at: booking.lastFailedAt.toISOString(),
        }
      : null,
  // Edition 2.0 only: a booking of edition 1.0 names no receiving account,
  // and its answer has no such field (ADR-005 R4).
  ...(booking.receivingAccountReference
    ? { receivingAccountReference: booking.receivingAccountReference }
    : {}),
});

/**
 * A loan as its borrower's app is told of it: the account, what is to be
 * repaid and when the first instalment is due, and the release of the
 * funds. Each part names the provider that produced it.
 */
export interface BorrowerLoanView {
  /** The core's own reference for the loan account, for example LN-000123. */
  accountReference: string;
  provider: { provider: string; mode: ProviderMode };
  principalCentavos: number;
  instalments: number;
  /** ISO date. */
  firstDueDate: string;
  regularInstalmentCentavos: number;
  lastInstalmentCentavos: number;
  totalRepayableCentavos: number;
  release: {
    amountCentavos: number;
    /** The borrower's deposit account the funds went to. */
    receivingAccountReference: string | null;
    /** ISO 8601, UTC. */
    releasedAt: string;
    provider: { provider: string; mode: ProviderMode };
  };
}

/**
 * Books an approved application: a booking prepared by one person and
 * checked by another, a loan account and its schedule from core banking,
 * one disbursement.
 *
 * Submitting is one transaction, like every change to an application: lock
 * the row, check, write, add the history entry.
 *
 * A check and a retry are the same attempt, in six steps (ADR-004 R4, R10):
 *
 *   1. A first look, without a lock. Anything refused here has asked no
 *      service and changed nothing.
 *   2. Core banking is asked for the account, outside any transaction.
 *   3. Its answer is checked against the booking, at once.
 *   4. Only then is the disbursement service asked.
 *   5. Its answer is checked too.
 *   6. One transaction: lock the application, make the checks of step 1
 *      again, and store the result: the whole loan, or the failure.
 *
 * No lock is held while a service is waited for. Every call carries the
 * booking's one idempotency key, so whatever is repeated, by a second press,
 * a second person or a retry after a lost answer, opens one account and
 * releases the funds once (ADR-004 R1 to R3).
 */
@Injectable()
export class BookingService {
  private readonly logger = new Logger(BookingService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly history: CaseHistoryService,
    private readonly clock: Clock,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    @Inject(CORE_BANKING_PORT) private readonly coreBanking: CoreBankingPort,
    @Inject(DISBURSEMENT_PORT) private readonly disbursement: DisbursementPort,
    private readonly edition: Edition,
    private readonly offers: OfferService,
  ) {}

  /** True in edition 2.0, where a booking starts from a signed offer. */
  private get journey(): boolean {
    return this.edition.hasBorrowerJourney;
  }

  /** A loan operations user submits an approved application for booking. */
  async submit(applicationId: string, actor: AuthenticatedUser): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const application = await manager.findOne(ApplicationEntity, {
        where: { id: applicationId },
        lock: { mode: 'pessimistic_write' },
      });
      const existing = await this.bookingOf(manager, applicationId);
      const refusal = refusalFor(
        'SUBMIT',
        actor.id,
        application,
        existing,
        this.journey,
      );
      if (this.journey && application) {
        // Edition 2.0: a booking needs a passed pre-booking checklist. It
        // is worked out here, from the stored offer, under the
        // application's lock (ADR-002 R2): for an application that is
        // approved and not yet signed, and again for one that is ready,
        // whose stored offer must still bear that out.
        if (refusal === 'CHECKLIST_NOT_PASSED' || refusal === null) {
          const lines =
            (await this.offers.checklistFor(manager, application)) ?? [];
          if (!allMet(lines)) throw checklistNotPassed(lines);
        }
      }
      this.refuse(refusal);
      // Not null: refusalFor has just accepted it.
      const approved = application!;

      // An approved application always carries its approved terms; the
      // database refuses one that does not.
      if (
        approved.approvedAmountCentavos === null ||
        approved.approvedTenorMonths === null ||
        approved.approvedMonthlyRateBp === null
      ) {
        throw new Error(`Application ${approved.id} has no approved terms.`);
      }
      const terms: BookedTerms = {
        amountCentavos: approved.approvedAmountCentavos,
        tenorMonths: approved.approvedTenorMonths,
        monthlyRateBp: approved.approvedMonthlyRateBp,
      };
      // Edition 2.0: the funds go to the account of the offer the borrower
      // signed. The checklist has just found that offer and its account.
      const receivingAccountReference = this.journey
        ? ((await this.offers.offerOf(manager, applicationId))
            ?.receivingAccountReference ?? null)
        : null;
      if (this.journey && receivingAccountReference === null) {
        throw new Error(`Application ${approved.id} has no receiving account.`);
      }

      const now = this.clock.now();
      if (this.journey) {
        assertMoveInEditionTwo(approved.status, 'BOOKING_PENDING_CHECK');
      } else {
        assertMove(approved.status, 'BOOKING_PENDING_CHECK');
      }
      await manager.insert(BookingEntity, {
        applicationId,
        // One key for the booking's whole life (ADR-004 R1).
        idempotencyKey: randomUUID(),
        ...terms,
        receivingAccountReference,
        madeByUserId: actor.id,
        madeAt: now,
      });
      await manager.update(ApplicationEntity, applicationId, {
        status: 'BOOKING_PENDING_CHECK',
        updatedAt: now,
      });
      await this.history.record(manager, {
        applicationId,
        action: 'BOOKING_SUBMITTED',
        actor,
        fromStatus: approved.status,
        toStatus: 'BOOKING_PENDING_CHECK',
        summary: submittedSummary(terms),
        occurredAt: now,
      });
    });
  }

  /** A loan operations supervisor checks a pending booking, which books it. */
  check(applicationId: string, actor: AuthenticatedUser): Promise<void> {
    return this.attempt('CHECK', applicationId, actor);
  }

  /** Either loan operations role tries a failed booking again, with the same key. */
  retry(applicationId: string, actor: AuthenticatedUser): Promise<void> {
    return this.attempt('RETRY', applicationId, actor);
  }

  /**
   * The booking, the loan and what the viewer may do about them, for the
   * application as it is read.
   */
  async partsFor(
    manager: EntityManager,
    application: Pick<ApplicationEntity, 'id' | 'status'>,
    viewer: AuthenticatedUser,
  ): Promise<BookingParts> {
    const booking = await this.bookingOf(manager, application.id);
    const account = await manager.findOne(LoanAccountEntity, {
      where: { applicationId: application.id },
    });
    const instalments = account
      ? await manager.find(RepaymentInstalmentEntity, {
          where: { loanAccountId: account.id },
          order: { number: 'ASC' },
        })
      : [];
    const disbursement = await manager.findOne(DisbursementEntity, {
      where: { applicationId: application.id },
    });

    return {
      booking: booking ? toBookingView(booking) : null,
      loanAccount: account
        ? {
            accountReference: account.accountReference,
            provider: { provider: account.provider, mode: account.mode },
            principalCentavos: account.principalCentavos,
            tenorMonths: account.tenorMonths,
            monthlyRateBp: account.monthlyRateBp,
            interestCentavos: account.interestCentavos,
            totalRepayableCentavos: account.totalRepayableCentavos,
            openedOn: account.openedOn,
            bookedAt: account.bookedAt.toISOString(),
            schedule: instalments.map((instalment) => ({
              number: instalment.number,
              dueDate: instalment.dueDate,
              principalCentavos: instalment.principalCentavos,
              interestCentavos: instalment.interestCentavos,
              amountCentavos: instalment.amountCentavos,
            })),
          }
        : null,
      disbursement: disbursement
        ? {
            disbursementReference: disbursement.disbursementReference,
            provider: {
              provider: disbursement.provider,
              mode: disbursement.mode,
            },
            amountCentavos: disbursement.amountCentavos,
            releasedAt: disbursement.releasedAt.toISOString(),
            ...(disbursement.receivingAccountReference
              ? {
                  receivingAccountReference:
                    disbursement.receivingAccountReference,
                }
              : {}),
          }
        : null,
      bookingActions: bookingActionsFor(
        viewer,
        application.status,
        booking,
        this.journey,
      ),
    };
  }

  /**
   * Every application that is approved or further along towards being
   * booked: the one changed most recently first, and of two changed at the
   * same moment the one with the higher reference. Every booking act moves
   * an application's time of last change.
   */
  async list(): Promise<BookingItemView[]> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const applications = await manager.find(ApplicationEntity, {
        where: { status: In([...listedForBooking(this.journey)]) },
        relations: { applicant: true, product: true },
        order: { updatedAt: 'DESC', reference: 'DESC' },
        take: LIST_LIMIT,
      });
      const bookings =
        applications.length === 0
          ? []
          : await manager.find(BookingEntity, {
              where: { applicationId: In(applications.map((each) => each.id)) },
              relations: { madeBy: true, checkedBy: true },
            });
      const bookingOf = new Map(
        bookings.map((booking) => [booking.applicationId, booking]),
      );

      return applications.map((application) => {
        const booking = bookingOf.get(application.id);
        return {
          id: application.id,
          reference: application.reference,
          status: application.status,
          applicant: { fullName: application.applicant.fullName },
          product: { name: application.product.name },
          approvedTerms: toApprovedTerms(application),
          booking: booking ? toBookingView(booking) : null,
          updatedAt: application.updatedAt.toISOString(),
        };
      });
    });
  }

  // ------------------------------------------------------------- an attempt

  private async attempt(
    act: Exclude<BookingAct, 'SUBMIT'>,
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    // Step 1: a first look, without a lock, so that a request that plainly
    // cannot proceed is refused before any service is asked.
    const manager = this.dataSource.manager;
    const seen = await manager.findOne(ApplicationEntity, {
      where: { id: applicationId },
      relations: { applicant: true },
    });
    const seenBooking = await this.bookingOf(manager, applicationId);
    this.refuse(refusalFor(act, actor.id, seen, seenBooking, this.journey));
    if (!seen || !seenBooking) {
      // An application awaiting a check or a retry always has its booking.
      throw new Error(`Application ${applicationId} has no booking to ${act}.`);
    }
    if (this.journey && !seenBooking.receivingAccountReference) {
      // Edition 2.0 submits every booking with its offer's account, so
      // this is a booking made some other way. Without an account there
      // would be a loan and no funds sent: nothing is asked or stored.
      throw new Error(
        `The booking of application ${applicationId} names no receiving account.`,
      );
    }

    // Steps 2 to 5: the services, outside any transaction.
    const outcome = await this.askServices(seen, seenBooking);

    // Step 6: store the result, under the application's row lock.
    await this.dataSource.transaction(async (transaction) => {
      const application = await transaction.findOne(ApplicationEntity, {
        where: { id: applicationId },
        lock: { mode: 'pessimistic_write' },
      });
      const booking = await this.bookingOf(transaction, applicationId);
      // Checked again now that nothing else can change it, the maker's rule
      // included (ADR-002 R2). If another request has moved the application
      // on in the meantime, this one stores nothing: it is refused with 409
      // although it has asked the services, which the key made safe.
      this.refuse(
        refusalFor(act, actor.id, application, booking, this.journey),
      );
      if (!application || !booking) {
        throw new Error(`Application ${applicationId} lost its booking.`);
      }

      const now = this.clock.now();
      const from = application.status;
      // A check records who checked, once. A retry leaves the check alone.
      const checked =
        act === 'CHECK' ? { checkedByUserId: actor.id, checkedAt: now } : {};

      await this.history.record(transaction, {
        applicationId,
        action: act === 'CHECK' ? 'BOOKING_CHECKED' : 'BOOKING_RETRIED',
        actor,
        fromStatus: from,
        toStatus: from,
        summary:
          act === 'CHECK'
            ? checkedSummary(booking.madeBy.fullName)
            : RETRIED_SUMMARY,
        occurredAt: now,
      });

      if (outcome.booked) {
        await this.storeLoan(transaction, application, booking, outcome, now);
        await transaction.update(BookingEntity, booking.id, {
          ...checked,
          attempts: booking.attempts + 1,
        });
        await this.move(transaction, application, 'BOOKED', now);
        await this.history.record(transaction, {
          applicationId,
          action: 'LOAN_BOOKED',
          actor: SYSTEM_ACTOR,
          fromStatus: from,
          toStatus: 'BOOKED',
          summary: bookedSummary({
            accountReference: outcome.account.accountReference,
            instalments: outcome.account.schedule.length,
            totalRepayableCentavos: outcome.account.totalRepayableCentavos,
            disbursedCentavos: outcome.receipt.amountCentavos,
            receivingAccountReference: booking.receivingAccountReference,
          }),
          simulated:
            outcome.account.provider.mode === 'simulated' ||
            outcome.receipt.provider.mode === 'simulated',
          occurredAt: now,
        });
        return;
      }

      await transaction.update(BookingEntity, booking.id, {
        ...checked,
        attempts: booking.attempts + 1,
        lastFailureService: outcome.service,
        lastFailureKind: outcome.kind,
        lastFailureMode: outcome.mode,
        lastFailedAt: now,
      });
      await this.move(transaction, application, 'BOOKING_FAILED', now);
      await this.history.record(transaction, {
        applicationId,
        action: 'BOOKING_FAILED',
        actor: SYSTEM_ACTOR,
        fromStatus: from,
        toStatus: 'BOOKING_FAILED',
        summary: failedSummary(outcome.service, outcome.kind),
        simulated: outcome.mode === 'simulated',
        occurredAt: now,
      });
    });
  }

  /**
   * Steps 2 to 5. Core banking first; the disbursement service only once
   * the core has answered and its answer agrees with the booking, so that
   * no funds are ever requested for an account lending would refuse
   * (ADR-004 R10). The attempt stops at the first service that fails.
   */
  private async askServices(
    application: ApplicationEntity,
    booking: BookingEntity,
  ): Promise<AttemptOutcome> {
    const terms = termsOf(booking);
    const asked = {
      waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }),
      logger: this.logger,
    };

    const core = await askProvider(
      'core banking service',
      () =>
        this.coreBanking.openLoanAccount({
          idempotencyKey: booking.idempotencyKey,
          applicationReference: application.reference,
          borrower: {
            reference: application.applicant.reference,
            fullName: application.applicant.fullName,
            dateOfBirth: application.applicant.dateOfBirth,
          },
          principalCentavos: terms.amountCentavos,
          tenorMonths: terms.tenorMonths,
          monthlyRateBp: terms.monthlyRateBp,
          // The date of this call. A key already used returns the account
          // as first opened, with the dates of that day (ADR-004 R9).
          openingDate: philippineDate(this.clock.now()),
        }),
      asked,
    );
    if (core.status !== 'ANSWERED') {
      return this.failed('CORE_BANKING', 'NO_ANSWER', RELEASE_PROVIDER_MODE);
    }
    const account = core.answer;
    const coreDisagrees = coreAnswerDisagreement(terms, account);
    if (coreDisagrees) {
      this.logger.error(
        `Core banking's answer did not agree with the booking: ${coreDisagrees}. Nothing is stored and no funds are requested.`,
      );
      return this.failed('CORE_BANKING', 'DISAGREED', modeOf(account));
    }
    if (this.journey) {
      // Edition 2.0, before any funds are asked for: the account the core
      // opened has to cost what the borrower signed (ADR-004 R10).
      const offer = await this.offers.offerOf(
        this.dataSource.manager,
        application.id,
      );
      const costDisagrees = offer
        ? signedCostDisagreement(offer.totalRepayableCentavos, account)
        : 'there is no signed offer to compare the account with';
      if (costDisagrees) {
        this.logger.error(
          `Core banking's answer did not agree with the offer the borrower signed: ${costDisagrees}. Nothing is stored and no funds are requested.`,
        );
        return this.failed('CORE_BANKING', 'DISAGREED', modeOf(account));
      }
    }

    const released = await askProvider(
      'disbursement service',
      () =>
        this.disbursement.release({
          idempotencyKey: booking.idempotencyKey,
          accountReference: account.accountReference,
          amountCentavos: terms.amountCentavos,
          // Edition 2.0 names the borrower's account; edition 1.0 names
          // none, and its request is as it always was.
          ...(booking.receivingAccountReference
            ? { receivingAccountReference: booking.receivingAccountReference }
            : {}),
        }),
      asked,
    );
    if (released.status !== 'ANSWERED') {
      return this.failed('DISBURSEMENT', 'NO_ANSWER', RELEASE_PROVIDER_MODE);
    }
    const receipt = released.answer;
    const receiptDisagrees = disbursementDisagreement(
      terms,
      account.accountReference,
      receipt,
      booking.receivingAccountReference,
    );
    if (receiptDisagrees) {
      this.logger.error(
        `The disbursement service's answer did not agree with the booking: ${receiptDisagrees}. Nothing is stored.`,
      );
      return this.failed('DISBURSEMENT', 'DISAGREED', modeOf(receipt));
    }

    return { booked: true, account, receipt };
  }

  private failed(
    service: FailedService,
    kind: FailureKind,
    mode: ProviderMode,
  ): AttemptOutcome {
    return { booked: false, service, kind, mode };
  }

  /**
   * Lending's copy of the loan: the account, every instalment and the
   * disbursement, exactly as the two services returned them, in the
   * transaction that sets the status. All of it, or none (ADR-004 R5).
   */
  private async storeLoan(
    manager: EntityManager,
    application: ApplicationEntity,
    booking: BookingEntity,
    loan: { account: LoanAccount; receipt: DisbursementReceipt },
    now: Date,
  ): Promise<void> {
    const { account, receipt } = loan;
    const inserted = await manager.insert(LoanAccountEntity, {
      applicationId: application.id,
      bookingId: booking.id,
      accountReference: account.accountReference,
      provider: account.provider.provider,
      mode: account.provider.mode,
      principalCentavos: account.principalCentavos,
      tenorMonths: account.tenorMonths,
      monthlyRateBp: account.monthlyRateBp,
      interestCentavos: account.interestCentavos,
      totalRepayableCentavos: account.totalRepayableCentavos,
      openedOn: account.openedOn,
      bookedAt: now,
    });
    const loanAccountId = (inserted.identifiers[0] as { id: string }).id;
    await manager.insert(
      RepaymentInstalmentEntity,
      account.schedule.map((instalment) => ({
        loanAccountId,
        number: instalment.number,
        dueDate: instalment.dueDate,
        principalCentavos: instalment.principalCentavos,
        interestCentavos: instalment.interestCentavos,
        amountCentavos: instalment.amountCentavos,
      })),
    );
    await manager.insert(DisbursementEntity, {
      applicationId: application.id,
      loanAccountId,
      idempotencyKey: booking.idempotencyKey,
      disbursementReference: receipt.disbursementReference,
      provider: receipt.provider.provider,
      mode: receipt.provider.mode,
      amountCentavos: receipt.amountCentavos,
      // The check of the answer has found it equal to the booking's.
      receivingAccountReference: receipt.receivingAccountReference ?? null,
      releasedAt: new Date(receipt.releasedAt),
    });
  }

  /**
   * Edition 2.0: the loans of several applications as their borrower is
   * told of them, by application id. An application with no loan has no
   * entry.
   */
  async borrowerLoansOf(
    manager: EntityManager,
    applicationIds: string[],
  ): Promise<Map<string, BorrowerLoanView>> {
    if (applicationIds.length === 0) return new Map();
    const accounts = await manager.find(LoanAccountEntity, {
      where: { applicationId: In(applicationIds) },
    });
    if (accounts.length === 0) return new Map();
    const instalments = await manager.find(RepaymentInstalmentEntity, {
      where: { loanAccountId: In(accounts.map((account) => account.id)) },
      order: { number: 'ASC' },
    });
    const releases = await manager.find(DisbursementEntity, {
      where: { applicationId: In(applicationIds) },
    });

    const loans = new Map<string, BorrowerLoanView>();
    for (const account of accounts) {
      const schedule = instalments.filter(
        (instalment) => instalment.loanAccountId === account.id,
      );
      const release = releases.find(
        (one) => one.applicationId === account.applicationId,
      );
      // A loan is stored whole, with its schedule and its release
      // (ADR-004 R5), so neither is ever missing.
      if (schedule.length === 0 || !release) continue;
      loans.set(account.applicationId, {
        accountReference: account.accountReference,
        provider: { provider: account.provider, mode: account.mode },
        principalCentavos: account.principalCentavos,
        instalments: schedule.length,
        firstDueDate: schedule[0].dueDate,
        regularInstalmentCentavos: schedule[0].amountCentavos,
        lastInstalmentCentavos: schedule[schedule.length - 1].amountCentavos,
        totalRepayableCentavos: account.totalRepayableCentavos,
        release: {
          amountCentavos: release.amountCentavos,
          receivingAccountReference: release.receivingAccountReference,
          releasedAt: release.releasedAt.toISOString(),
          provider: { provider: release.provider, mode: release.mode },
        },
      });
    }
    return loans;
  }

  private async move(
    manager: EntityManager,
    application: ApplicationEntity,
    to: ApplicationStatus,
    now: Date,
  ): Promise<void> {
    assertMove(application.status, to);
    await manager.update(ApplicationEntity, application.id, {
      status: to,
      updatedAt: now,
    });
  }

  /** An application's booking, with the people it names. */
  private bookingOf(
    manager: EntityManager,
    applicationId: string,
  ): Promise<BookingEntity | null> {
    return manager.findOne(BookingEntity, {
      where: { applicationId },
      relations: { madeBy: true, checkedBy: true },
    });
  }

  /** Turns a refusal into its answer (ADR-002 R6). */
  private refuse(refusal: BookingRefusal | null): void {
    switch (refusal) {
      case null:
        return;
      case 'NOT_FOUND':
        throw applicationNotFound();
      case 'WRONG_STATE':
        throw wrongState(
          'The status of this application does not allow this booking action.',
        );
      case 'CHECKLIST_NOT_PASSED':
        // Reached only if the checklist was not looked at first, which
        // the submission always does. Refused all the same.
        throw checklistNotPassed([]);
      case 'OWN_BOOKING':
        // By user id, never by role (ADR-002 R3).
        throw makerChecker(
          'You submitted this booking, so someone else has to check it.',
        );
    }
  }
}

/**
 * The mode of the provider that gave an answer: the one the answer states,
 * when it states one that exists; this release's own otherwise. An answer
 * that is refused may be refused for exactly that, so its word is not taken
 * unread: what is stored about a failure has to be storable.
 */
function modeOf(answer: unknown): ProviderMode {
  return statedProviderMode(answer) ?? RELEASE_PROVIDER_MODE;
}
