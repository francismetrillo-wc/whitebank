import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CREDIT_BUREAU_PORT,
  type CreditBureauPort,
  CUSTOMER_PROFILE_PORT,
  type CustomerProfilePort,
  FRAUD_CHECK_PORT,
  type FraudCheckPort,
  SCREENING_PORT,
  type ScreeningPort,
  type SubjectIdentity,
} from '@whitebank/contracts';
import { DataSource, type EntityManager } from 'typeorm';
import { ApplicationEntity } from '../applications/application.entity';
import {
  type ApplicationStatus,
  assertMove,
} from '../applications/application.types';
import {
  applicationNotFound,
  wrongState,
} from '../applications/applications.problems';
import type { AuthenticatedUser } from '../auth/staff';
import {
  CaseHistoryService,
  SYSTEM_ACTOR,
} from '../case-history/case-history.service';
import { askProvider } from '../common/ask-provider';
import { Clock } from '../common/clock';
import { Edition } from '../config/edition';
import { PROBLEM_TYPES, ProblemException } from '../common/problem-details';
import type { EnvironmentVariables } from '../config/env.validation';
import { DecisionRecordEntity } from './decision-record.entity';
import {
  decisionSummary,
  type DecisionView,
  type ReplayView,
  runRequestedSummary,
  toDecisionView,
} from './decision.views';
import { philippineDate } from './policy/calendar';
import { PolicyRegistry } from './policy/policy-registry';
import type {
  Asked,
  DecisionInputs,
  DecisionResult,
  IncomeOnFile,
  Outcome,
} from './policy/policy.types';

/** The status an application takes for each outcome. */
const STATUS_FOR: Record<Outcome, ApplicationStatus> = {
  APPROVE: 'AUTO_APPROVED',
  REFER: 'REFERRED',
  DECLINE: 'DECLINED',
};

const CANNOT_DECIDE =
  'The decision cannot be run for this application as it stands.';

/**
 * Makes decisions, in two phases (ADR-003 R6):
 *
 *   1. Ask the screening service and the credit bureau. No database
 *      transaction is open while a service is being waited for.
 *   2. In one transaction: lock the application, check that it may be
 *      decided now, call the policy, insert the record, set the status and
 *      write the history entry. All of it, or none.
 *
 * The policy does the deciding. This class only assembles what the policy
 * is given and stores what it returns.
 */
@Injectable()
export class DecisionService {
  private readonly logger = new Logger(DecisionService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly history: CaseHistoryService,
    private readonly policies: PolicyRegistry,
    private readonly clock: Clock,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    @Inject(CREDIT_BUREAU_PORT) private readonly bureau: CreditBureauPort,
    @Inject(SCREENING_PORT) private readonly screening: ScreeningPort,
    @Inject(FRAUD_CHECK_PORT) private readonly fraudCheck: FraudCheckPort,
    @Inject(CUSTOMER_PROFILE_PORT)
    private readonly customerProfile: CustomerProfilePort,
    private readonly edition: Edition,
  ) {}

  /**
   * Decides an application. `requestedBy` is the person who asked for the
   * decision to be run again; it is absent when the decision follows a
   * submission.
   */
  async decide(
    applicationId: string,
    requestedBy?: AuthenticatedUser,
  ): Promise<void> {
    // A first look, without a lock, so that a request that plainly cannot
    // proceed is refused before any service is asked. It also notes how
    // many decisions exist, to notice below if another arrives meanwhile.
    const manager = this.dataSource.manager;
    const seen = await manager.findOne(ApplicationEntity, {
      where: { id: applicationId },
      relations: { applicant: true },
    });
    if (!seen) throw applicationNotFound();
    const decisionsSeen = await this.assertMayDecide(manager, seen);

    // Phase 1: ask the services. Each ends as an answer or as "unavailable".
    const subject: SubjectIdentity = {
      reference: seen.applicant.reference,
      fullName: seen.applicant.fullName,
      dateOfBirth: seen.applicant.dateOfBirth,
    };
    const [screening, bureau, outside] = await Promise.all([
      this.ask('screening service', () => this.screening.screen(subject)),
      this.ask('credit bureau', () => this.bureau.getReport(subject)),
      // Edition 2.0 also asks the fraud check and, for the income on file,
      // the customer profile service (ADR-005 R2). Edition 1.0 asks
      // neither, and its snapshot holds neither.
      this.edition.hasBorrowerJourney
        ? this.askOutside(subject, seen.applicant.coreCustomerReference)
        : null,
    ]);

    // Phase 2: decide and store, under the application's row lock.
    await this.dataSource.transaction(async (transaction) => {
      const application = await transaction.findOne(ApplicationEntity, {
        where: { id: applicationId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!application) throw applicationNotFound();

      // Checked again now that nothing else can change it. If a decision
      // was added since the first look, this request's decision has just
      // been made by another one.
      const decisionsNow = await this.assertMayDecide(transaction, application);
      if (decisionsNow !== decisionsSeen) throw wrongState(CANNOT_DECIDE);

      const loaded = await transaction.findOneOrFail(ApplicationEntity, {
        where: { id: applicationId },
        relations: { applicant: true, product: true },
      });
      const now = this.clock.now();
      const inputs: DecisionInputs = {
        decisionDate: philippineDate(now),
        application: {
          // Present on anything past a draft; the database guarantees it.
          requestedAmountCentavos: loaded.requestedAmountCentavos!,
          requestedTenorMonths: loaded.requestedTenorMonths!,
          declaredMonthlyIncomeCentavos: loaded.declaredMonthlyIncomeCentavos!,
          monthlyObligationsCentavos: loaded.monthlyObligationsCentavos!,
        },
        applicant: {
          reference: loaded.applicant.reference,
          dateOfBirth: loaded.applicant.dateOfBirth,
          employedSince: loaded.applicant.employedSince,
        },
        product: {
          code: loaded.product.code,
          autoApprovalLimitCentavos: loaded.product.autoApprovalLimitCentavos,
          monthlyRateBpByGrade: loaded.product.monthlyRateBpByGrade,
        },
        screening,
        bureau,
        ...(outside ?? {}),
      };

      const result = this.policies.current().decide(inputs);
      const status = STATUS_FOR[result.outcome];
      assertMove(application.status, status);

      if (requestedBy) {
        await this.history.record(transaction, {
          applicationId,
          action: 'DECISION_RERUN_REQUESTED',
          actor: requestedBy,
          fromStatus: application.status,
          toStatus: application.status,
          summary: runRequestedSummary(decisionsNow),
          occurredAt: now,
        });
      }
      await transaction.insert(DecisionRecordEntity, {
        applicationId,
        sequence: decisionsNow + 1,
        policyVersion: result.policyVersion,
        outcome: result.outcome,
        score: result.score,
        grade: result.grade,
        complete: result.complete,
        // Every adapter in this release is a simulator.
        simulated: true,
        inputs,
        result,
        decidedAt: now,
      });
      await transaction.update(ApplicationEntity, applicationId, {
        status,
        updatedAt: now,
        // An application the policy approves is approved at the terms and
        // the price the policy recommended. Booking reads them from here.
        ...(result.outcome === 'APPROVE' ? approvedTermsOf(result) : {}),
      });
      await this.history.record(transaction, {
        applicationId,
        action: 'DECISION_MADE',
        actor: SYSTEM_ACTOR,
        fromStatus: application.status,
        toStatus: status,
        summary: decisionSummary(result),
        simulated: true,
        occurredAt: now,
      });
    });
  }

  /** An application's decisions, oldest first. */
  async listFor(
    manager: EntityManager,
    applicationId: string,
  ): Promise<DecisionView[]> {
    const records = await manager.find(DecisionRecordEntity, {
      where: { applicationId },
      order: { sequence: 'ASC' },
    });
    return records.map(toDecisionView);
  }

  /** Whether a decision may be run for this application as it now stands. */
  async mayDecide(
    manager: EntityManager,
    application: Pick<ApplicationEntity, 'id' | 'status'>,
  ): Promise<boolean> {
    return (await this.countIfMayDecide(manager, application)) !== null;
  }

  /**
   * Runs a record's own policy version on the record's own stored inputs
   * and compares the whole result with the stored one (ADR-003 R5). Stores
   * nothing.
   */
  async replay(recordId: string): Promise<ReplayView> {
    const record = await this.dataSource.manager.findOne(DecisionRecordEntity, {
      where: { id: recordId },
    });
    if (!record) {
      throw new ProblemException(
        404,
        PROBLEM_TYPES.notFound,
        'Not found',
        'There is no decision record with this id.',
      );
    }
    const policy = this.policies.byVersion(record.policyVersion);
    if (!policy) {
      // A record names a version that is no longer in the code. That is a
      // fault in the release, not something a caller did.
      throw new Error(
        `Policy ${record.policyVersion} is not available for replay.`,
      );
    }
    const replayed = policy.decide(record.inputs);
    return {
      recordId: record.id,
      policyVersion: record.policyVersion,
      matches: sameResult(record.result, replayed),
      stored: record.result,
      replayed,
    };
  }

  /**
   * How many decisions the application has, if one more may be made now;
   * refuses otherwise. A decision may be made for an application that is
   * SUBMITTED (its decision did not run), or REFERRED when its latest
   * decision was made without a service.
   */
  private async assertMayDecide(
    manager: EntityManager,
    application: Pick<ApplicationEntity, 'id' | 'status'>,
  ): Promise<number> {
    const count = await this.countIfMayDecide(manager, application);
    if (count === null) throw wrongState(CANNOT_DECIDE);
    return count;
  }

  private async countIfMayDecide(
    manager: EntityManager,
    application: Pick<ApplicationEntity, 'id' | 'status'>,
  ): Promise<number | null> {
    const latest = await manager.findOne(DecisionRecordEntity, {
      where: { applicationId: application.id },
      order: { sequence: 'DESC' },
    });
    const count = latest?.sequence ?? 0;
    if (application.status === 'SUBMITTED') return count;
    if (application.status === 'REFERRED' && latest && !latest.complete) {
      return count;
    }
    return null;
  }

  /**
   * What edition 2.0 adds to a decision's snapshot: the fraud check's
   * answer, and the income on file. Of the customer's profile only that
   * one figure is kept: it is what the policy uses, and a snapshot holds
   * nothing it does not need.
   */
  private async askOutside(
    subject: SubjectIdentity,
    customerReference: string | null,
  ): Promise<Pick<DecisionInputs, 'fraud' | 'incomeOnFile'>> {
    const [fraud, incomeOnFile] = await Promise.all([
      this.ask('fraud check', () => this.fraudCheck.check(subject)),
      this.ask('customer profile service', async (): Promise<IncomeOnFile> => {
        if (!customerReference) {
          // An applicant the core does not know has no profile to ask for.
          throw new Error('The applicant has no core customer reference.');
        }
        const profile =
          await this.customerProfile.getProfile(customerReference);
        return {
          provider: profile.provider,
          monthlyIncomeCentavos: profile.monthlyIncomeCentavos,
        };
      }),
    ]);
    return { fraud, incomeOnFile };
  }

  /**
   * Asks a service, and waits only so long: the answer, or "unavailable"
   * with why. A faulty provider can refer an application but can never fail
   * the request.
   */
  private ask<T>(service: string, call: () => Promise<T>): Promise<Asked<T>> {
    return askProvider(service, call, {
      waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }),
      logger: this.logger,
    });
  }
}

/**
 * What an automatic approval is approved at. An approval always carries
 * recommended terms and a price; the database refuses one that does not.
 */
function approvedTermsOf(
  result: DecisionResult,
): Pick<
  ApplicationEntity,
  | 'approvedAmountCentavos'
  | 'approvedTenorMonths'
  | 'approvedMonthlyRateBp'
  | 'approvedGrade'
> {
  if (!result.recommendedTerms || !result.pricing) {
    throw new Error('An approval carries recommended terms and a price.');
  }
  return {
    approvedAmountCentavos: result.recommendedTerms.amountCentavos,
    approvedTenorMonths: result.recommendedTerms.tenorMonths,
    approvedMonthlyRateBp: result.pricing.monthlyRateBp,
    approvedGrade: result.pricing.grade,
  };
}

/**
 * Whether two results are the same in every part. Both are plain data, and
 * a stored result comes back from the database with its keys in a different
 * order, so the comparison is by content, not by text.
 */
export function sameResult(a: DecisionResult, b: DecisionResult): boolean {
  return canonical(a) === canonical(b);
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner !== null && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner as Record<string, unknown>).sort(([x], [y]) =>
            x < y ? -1 : x > y ? 1 : 0,
          ),
        )
      : inner,
  );
}
