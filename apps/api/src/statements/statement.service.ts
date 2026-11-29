import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CUSTOMER_PROFILE_PORT,
  type CustomerProfilePort,
  type StatementAnalysis,
} from '@whitebank/contracts';
import { DataSource, type EntityManager, In } from 'typeorm';
import { ApplicationEntity } from '../applications/application.entity';
import { assertMoveInEditionTwo } from '../applications/application.types';
import {
  applicationNotFound,
  wrongState,
} from '../applications/applications.problems';
import type { AuthenticatedUser } from '../auth/staff';
import { UserEntity } from '../auth/user.entity';
import {
  CaseHistoryService,
  SYSTEM_ACTOR,
} from '../case-history/case-history.service';
import { askProvider, type ProviderAnswer } from '../common/ask-provider';
import { formatCentavos } from '../common/centavos';
import { Clock } from '../common/clock';
import type { EnvironmentVariables } from '../config/env.validation';
import { DecisionRecordEntity } from '../decisioning/decision-record.entity';
import { serviceUnavailable } from '../offers/offers.problems';
import { StatementRequestEntity } from './statement-request.entity';
import {
  canRequestStatements,
  canRunAnalysis,
  INCOME_TOLERANCE,
  receiptStep,
  resultOf,
  STATEMENT_MONTHS,
} from './statement-rules';
import { type StatementParts, toStatementRequestView } from './statement.views';

const SERVICE = 'customer profile service';

/**
 * Edition 2.0. A loan officer asks a referred applicant for bank
 * statements; the borrower's app hands them over; the customer profile
 * service's analysis of them is recorded, and the application is back in
 * review with it. The rules are the pure functions in `statement-rules.ts`.
 *
 * The service is asked with no transaction open, and what it says, or
 * that it said nothing, is then written with the state change and its
 * history entries in one transaction (ADR-003 R7). The automated decision
 * is not made again: the analysis is evidence for a person's
 * recommendation.
 */
@Injectable()
export class StatementService {
  private readonly logger = new Logger(StatementService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly history: CaseHistoryService,
    private readonly clock: Clock,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    @Inject(CUSTOMER_PROFILE_PORT)
    private readonly customerProfile: CustomerProfilePort,
  ) {}

  // -------------------------------------------------------------- asking

  /** A loan officer asks for the applicant's last three months of statements. */
  async request(
    applicationId: string,
    officer: AuthenticatedUser,
  ): Promise<void> {
    await this.dataSource.transaction(async (transaction) => {
      const application = await transaction.findOne(ApplicationEntity, {
        where: { id: applicationId },
        relations: { applicant: true },
        lock: { mode: 'pessimistic_write', tables: ['applications'] },
      });
      if (!application) throw applicationNotFound();
      const existing = await this.requestOf(transaction, applicationId);
      if (
        !canRequestStatements(
          officer.role,
          application.status,
          await this.latestDecisionIsComplete(transaction, applicationId),
          existing,
        )
      ) {
        throw wrongState(
          existing
            ? 'Bank statements were already asked for on this application.'
            : 'Bank statements can be asked for only on an application that is referred for review with a complete decision.',
        );
      }

      const now = this.clock.now();
      await transaction.insert(StatementRequestEntity, {
        applicationId,
        months: STATEMENT_MONTHS,
        requestedById: officer.id,
        requestedAt: now,
      });
      assertMoveInEditionTwo(application.status, 'STATEMENTS_REQUESTED');
      await transaction.update(ApplicationEntity, applicationId, {
        status: 'STATEMENTS_REQUESTED',
        updatedAt: now,
      });
      await this.history.record(transaction, {
        applicationId,
        action: 'STATEMENTS_REQUESTED',
        actor: officer,
        fromStatus: application.status,
        toStatus: 'STATEMENTS_REQUESTED',
        summary: `Asked ${application.applicant.fullName} for the last ${STATEMENT_MONTHS} months of bank statements, through the WhiteBank app (simulated).`,
        occurredAt: now,
      });
    });
  }

  // ----------------------------------------------------------- receiving

  /**
   * The borrower's app reports that a customer's statements are given.
   * Lending asks the customer profile service about its own applicant,
   * not about whoever the app names (ADR-005 R9), and records the receipt
   * whether or not the service answers. A report after the statements
   * were received changes nothing, so a repeat is safe.
   */
  async receive(
    applicationId: string,
    customerReference: string,
    channel: AuthenticatedUser,
  ): Promise<void> {
    const manager = this.dataSource.manager;
    const seen = await this.applicationWithCustomer(manager, applicationId);
    const step = receiptStep(
      seen,
      customerReference,
      seen ? await this.requestOf(manager, applicationId) : null,
    );
    if (step === 'ALREADY_RECEIVED') return;
    this.refuseReceipt(step);
    const months = (await this.requestOf(manager, applicationId))!.months;

    // The customer profile service, with no transaction open.
    const asked = await this.ask(seen!.customerReference!, months);

    await this.dataSource.transaction(async (transaction) => {
      const application = await this.applicationWithCustomer(
        transaction,
        applicationId,
        true,
      );
      const request = application
        ? await this.requestOf(transaction, applicationId)
        : null;
      const stepNow = receiptStep(application, customerReference, request);
      // Another report recorded the receipt meanwhile: this one asked for
      // the statements to be received, and they are.
      if (stepNow === 'ALREADY_RECEIVED') return;
      this.refuseReceipt(stepNow);

      const now = this.clock.now();
      const declared = application!.declaredMonthlyIncomeCentavos!;
      await transaction.update(StatementRequestEntity, request!.id, {
        receivedAt: now,
        ...this.analysisColumns(asked, declared, now),
      });
      assertMoveInEditionTwo(application!.status, 'REFERRED');
      await transaction.update(ApplicationEntity, applicationId, {
        status: 'REFERRED',
        updatedAt: now,
      });
      await this.history.record(transaction, {
        applicationId,
        action: 'STATEMENTS_RECEIVED',
        actor: channel,
        fromStatus: application!.status,
        toStatus: 'REFERRED',
        summary: `${application!.applicantName} gave the last ${request!.months} months of bank statements in the ${channel.fullName}. No file is uploaded or kept: the statements are the bank's own records of the customer's account.`,
        simulated: true,
        occurredAt: now,
      });
      await this.recordAnalysis(
        transaction,
        applicationId,
        asked,
        declared,
        now,
      );
    });
  }

  private refuseReceipt(step: 'NOT_FOUND' | 'WRONG_STATE' | 'PROCEED'): void {
    if (step === 'NOT_FOUND') throw applicationNotFound();
    if (step === 'WRONG_STATE') {
      throw wrongState('No bank statements are asked for on this application.');
    }
  }

  // ------------------------------------------------------- running again

  /**
   * A loan officer runs again an analysis that was not available, on an
   * application still in review. An answer replaces "not available"; no
   * answer records nothing and is refused with 503, safe to repeat
   * (ADR-005 R11).
   */
  async runAnalysis(
    applicationId: string,
    officer: AuthenticatedUser,
  ): Promise<void> {
    const manager = this.dataSource.manager;
    const seen = await this.applicationWithCustomer(manager, applicationId);
    if (!seen) throw applicationNotFound();
    const seenRequest = await this.requestOf(manager, applicationId);
    if (!canRunAnalysis(officer.role, seen.status, seenRequest)) {
      throw this.nothingToRun();
    }

    const asked = await this.ask(seen.customerReference!, seenRequest!.months);
    if (asked.status === 'UNAVAILABLE') throw serviceUnavailable(SERVICE);

    await this.dataSource.transaction(async (transaction) => {
      const application = await this.applicationWithCustomer(
        transaction,
        applicationId,
        true,
      );
      if (!application) throw applicationNotFound();
      const request = await this.requestOf(transaction, applicationId);
      // Another request made the analysis meanwhile, or the application
      // has left review: there is nothing left to run, and what is
      // recorded stands.
      if (!canRunAnalysis(officer.role, application.status, request)) {
        throw this.nothingToRun();
      }

      const now = this.clock.now();
      const declared = request!.declaredMonthlyIncomeCentavos!;
      await transaction.update(
        StatementRequestEntity,
        request!.id,
        this.analysisColumns(asked, declared, now),
      );
      await transaction.update(ApplicationEntity, applicationId, {
        updatedAt: now,
      });
      await this.recordAnalysis(
        transaction,
        applicationId,
        asked,
        declared,
        now,
      );
    });
  }

  private nothingToRun() {
    return wrongState(
      'There is no statement analysis to run again on this application.',
    );
  }

  // -------------------------------------------------------------- reading

  /** An application's request, or null. */
  requestOf(
    manager: EntityManager,
    applicationId: string,
  ): Promise<StatementRequestEntity | null> {
    return manager.findOne(StatementRequestEntity, {
      where: { applicationId },
    });
  }

  /** The requests of several applications, by application id. */
  async requestsOf(
    manager: EntityManager,
    applicationIds: string[],
  ): Promise<Map<string, StatementRequestEntity>> {
    if (applicationIds.length === 0) return new Map();
    const requests = await manager.find(StatementRequestEntity, {
      where: { applicationId: In(applicationIds) },
    });
    return new Map(requests.map((one) => [one.applicationId, one]));
  }

  /** What edition 2.0 adds to an application returned to staff. */
  async partsFor(
    manager: EntityManager,
    viewer: AuthenticatedUser,
    application: Pick<ApplicationEntity, 'id' | 'status'>,
    latestDecisionIsComplete: boolean,
  ): Promise<StatementParts> {
    const request = await this.requestOf(manager, application.id);
    const requestedBy = request
      ? await manager.findOne(UserEntity, {
          where: { id: request.requestedById },
        })
      : null;
    return {
      statements: request
        ? toStatementRequestView(request, requestedBy?.fullName ?? '')
        : null,
      statementActions: {
        canRequest: canRequestStatements(
          viewer.role,
          application.status,
          latestDecisionIsComplete,
          request,
        ),
        canRunAnalysis: canRunAnalysis(
          viewer.role,
          application.status,
          request,
        ),
      },
    };
  }

  // -------------------------------------------------------------- helpers

  /** The columns of an analysis, as made or as not available. */
  private analysisColumns(
    asked: ProviderAnswer<StatementAnalysis>,
    declaredMonthlyIncomeCentavos: number,
    analysedAt: Date,
  ) {
    const common = {
      declaredMonthlyIncomeCentavos,
      tolerancePercent: INCOME_TOLERANCE.percent,
      policyVersion: INCOME_TOLERANCE.policyVersion,
      analysedAt,
    };
    if (asked.status === 'UNAVAILABLE') {
      return { ...common, analysisResult: 'UNAVAILABLE' as const };
    }
    const { answer } = asked;
    return {
      ...common,
      analysisResult: resultOf(answer, declaredMonthlyIncomeCentavos),
      monthsCovered: answer.monthsCovered,
      averageMonthlyIncomeCentavos: answer.averageMonthlyIncomeCentavos,
      accountReference: answer.accountReference,
      analysisProvider: answer.provider.provider,
      analysisMode: answer.provider.mode,
    };
  }

  /**
   * The system's history entry for an analysis, made or not available. It
   * is only ever written for an application in review: as the statements
   * are received, which returns it there, or when the analysis is run
   * again, which is refused in any other status.
   */
  private async recordAnalysis(
    transaction: EntityManager,
    applicationId: string,
    asked: ProviderAnswer<StatementAnalysis>,
    declaredMonthlyIncomeCentavos: number,
    now: Date,
  ): Promise<void> {
    if (asked.status === 'UNAVAILABLE') {
      await this.history.record(transaction, {
        applicationId,
        action: 'STATEMENT_ANALYSIS_UNAVAILABLE',
        actor: SYSTEM_ACTOR,
        fromStatus: 'REFERRED',
        toStatus: 'REFERRED',
        summary: `The ${SERVICE} gave no answer that could be used, so the bank statements were not analysed. The analysis can be run again.`,
        simulated: true,
        occurredAt: now,
      });
      return;
    }
    const { answer } = asked;
    const result = resultOf(answer, declaredMonthlyIncomeCentavos);
    const months = `${answer.monthsCovered} of ${answer.monthsAsked} months covered`;
    await this.history.record(transaction, {
      applicationId,
      action: 'STATEMENT_ANALYSIS_RECORDED',
      actor: SYSTEM_ACTOR,
      fromStatus: 'REFERRED',
      toStatus: 'REFERRED',
      summary: `Statement analysis by ${answer.provider.provider}: ${months}, an average monthly income of ${formatCentavos(answer.averageMonthlyIncomeCentavos)} against ${formatCentavos(declaredMonthlyIncomeCentavos)} declared. ${result === 'CONFIRMED' ? 'Income confirmed' : 'Income not confirmed'}: a declared income may be at most ${INCOME_TOLERANCE.percent}% above the average (policy ${INCOME_TOLERANCE.policyVersion}).`,
      simulated: true,
      occurredAt: now,
    });
  }

  /** The application with what the rules need of its applicant. */
  private async applicationWithCustomer(
    manager: EntityManager,
    applicationId: string,
    lock = false,
  ) {
    const application = await manager.findOne(ApplicationEntity, {
      where: { id: applicationId },
      relations: { applicant: true },
      ...(lock
        ? { lock: { mode: 'pessimistic_write', tables: ['applications'] } }
        : {}),
    });
    if (!application) return null;
    return {
      status: application.status,
      customerReference: application.applicant.coreCustomerReference,
      applicantName: application.applicant.fullName,
      declaredMonthlyIncomeCentavos: application.declaredMonthlyIncomeCentavos,
    };
  }

  private async latestDecisionIsComplete(
    manager: EntityManager,
    applicationId: string,
  ): Promise<boolean> {
    const latest = await manager.findOne(DecisionRecordEntity, {
      where: { applicationId },
      order: { sequence: 'DESC' },
    });
    return latest?.complete === true;
  }

  private ask(
    customerReference: string,
    months: number,
  ): Promise<ProviderAnswer<StatementAnalysis>> {
    return askProvider(
      SERVICE,
      () => this.customerProfile.analyseStatements(customerReference, months),
      {
        waitMs: this.config.get('PROVIDER_TIMEOUT_MS', { infer: true }),
        logger: this.logger,
      },
    );
  }
}
