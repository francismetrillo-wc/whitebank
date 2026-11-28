import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, In } from 'typeorm';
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
import type { UserEntity } from '../auth/user.entity';
import { CaseHistoryService } from '../case-history/case-history.service';
import { formatCentavos } from '../common/centavos';
import { Clock } from '../common/clock';
import { RequestValidationException } from '../common/problem-details';
import { DecisionRecordEntity } from '../decisioning/decision-record.entity';
import { RecommendationEntity } from './recommendation.entity';
import {
  reviewReason,
  reviewReasons,
  type ReviewReason,
} from './review-reasons';
import {
  amountAtStake,
  awaitsApproval,
  checkRecommendedTerms,
  isCounterOffer,
  isOverride,
  reviewFor,
  type ReviewState,
  type Terms,
  withinAuthority,
} from './review-rules';
import {
  approvedSummary,
  declinedSummary,
  escalatedSummary,
  recommendationSummary,
  returnedSummary,
} from './review-summaries';
import type { DeclineDto, RecommendDto, ReturnDto } from './review.dto';
import {
  aboveAuthority,
  makerChecker,
  overrideReasonRequired,
  termsNotAllowed,
} from './review.problems';
import type {
  ApprovalItemView,
  RecommendationView,
  StaffName,
} from './review.types';

const staffName = (user: UserEntity): StaffName => ({
  id: user.id,
  fullName: user.fullName,
});

export const toRecommendationView = (
  recommendation: RecommendationEntity,
): RecommendationView => ({
  id: recommendation.id,
  sequence: recommendation.sequence,
  outcome: recommendation.outcome,
  amountCentavos: recommendation.amountCentavos,
  tenorMonths: recommendation.tenorMonths,
  counterOffer: recommendation.counterOffer,
  override: recommendation.isOverride,
  reason: recommendation.reasonCode
    ? reviewReason(recommendation.reasonCode)
    : null,
  rationale: recommendation.rationale,
  recommendedBy: staffName(recommendation.recommendedBy),
  recommendedAt: recommendation.recommendedAt.toISOString(),
  escalatedBy: recommendation.escalatedBy
    ? staffName(recommendation.escalatedBy)
    : null,
  escalatedAt: recommendation.escalatedAt?.toISOString() ?? null,
  resolution: recommendation.resolution,
  resolvedBy: recommendation.resolvedBy
    ? staffName(recommendation.resolvedBy)
    : null,
  resolvedAt: recommendation.resolvedAt?.toISOString() ?? null,
  resolutionReason: recommendation.resolutionReasonCode
    ? reviewReason(recommendation.resolutionReasonCode)
    : null,
  resolutionNote: recommendation.resolutionNote,
});

/** What an approver's act starts from, read under the application's row lock. */
interface AwaitingApproval {
  application: ApplicationEntity;
  recommendation: RecommendationEntity;
  /** The amount the actor's authority is compared with. */
  amountCentavos: number;
  /** A limit of zero covers nothing. */
  limitCentavos: number;
}

/**
 * The review of a referral: a loan officer recommends, an approver decides.
 *
 * Every act follows the pattern of every change to an application, inside
 * one database transaction: lock the application's row, check its status
 * and the rules against what was just read, write, add the case-history
 * entry, commit. The rules themselves are the pure functions in
 * review-rules.ts; this class loads what they need and stores the result.
 *
 * Refusals come in a fixed order, so that a caller learns the most basic
 * thing that is wrong: not found, then wrong state, then (for an approver)
 * that they made the recommendation, then the rule of the act itself.
 */
@Injectable()
export class ReviewService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly history: CaseHistoryService,
    private readonly clock: Clock,
  ) {}

  /** The review reasons, for overrides and for declines by a person. */
  reasons(): ReviewReason[] {
    return reviewReasons();
  }

  /** A loan officer recommends on a referred application. */
  async recommend(
    applicationId: string,
    dto: RecommendDto,
    actor: AuthenticatedUser,
  ): Promise<void> {
    // Whether the request is well formed comes first, before anything about
    // the application is read: a caller who sent a decline with an amount
    // is told so whatever the application is, or is not.
    const terms = recommendedTermsOf(dto);

    await this.dataSource.transaction(async (manager) => {
      const application = await this.lock(manager, applicationId);
      if (application.status !== 'REFERRED') {
        throw wrongState('Only a referred application can be recommended on.');
      }
      const decision = await manager.findOne(DecisionRecordEntity, {
        where: { applicationId },
        order: { sequence: 'DESC' },
      });
      if (!decision?.complete) {
        throw wrongState(
          'This referral was made without a service that did not answer. Run the decision again before recommending.',
        );
      }

      const withProduct = await manager.findOneOrFail(ApplicationEntity, {
        where: { id: applicationId },
        relations: { product: true },
      });
      // Present on anything past a draft; the database guarantees it.
      const appliedFor: Terms = {
        amountCentavos: application.requestedAmountCentavos!,
        tenorMonths: application.requestedTenorMonths!,
      };

      // The terms first, then the reason: a caller with both wrong is told
      // about the terms, which no reason could make acceptable.
      if (terms) {
        const notAllowed = checkRecommendedTerms(
          withProduct.product,
          appliedFor.amountCentavos,
          terms,
        );
        if (notAllowed.length > 0) throw termsNotAllowed(notAllowed);
      }

      // Decided here, never taken from the request (ADR-002 R5).
      const system = decision.result.recommendedTerms;
      const override = isOverride(system, terms);
      if (override) {
        const missing = [
          ...(dto.reasonCode
            ? []
            : [
                {
                  field: 'reasonCode',
                  messages: ['A reason code is required.'],
                },
              ]),
          ...(dto.rationale
            ? []
            : [
                {
                  field: 'rationale',
                  messages: [
                    'A rationale of 10 to 500 characters is required.',
                  ],
                },
              ]),
        ];
        if (missing.length > 0) throw overrideReasonRequired(missing);
      }

      const counterOffer = isCounterOffer(appliedFor, terms);
      const earlier = await manager.findOne(RecommendationEntity, {
        where: { applicationId },
        order: { sequence: 'DESC' },
      });
      const now = this.clock.now();
      assertMove(application.status, 'RECOMMENDED');
      await manager.insert(RecommendationEntity, {
        applicationId,
        sequence: (earlier?.sequence ?? 0) + 1,
        decisionRecordId: decision.id,
        outcome: dto.outcome,
        amountCentavos: terms?.amountCentavos ?? null,
        tenorMonths: terms?.tenorMonths ?? null,
        counterOffer,
        isOverride: override,
        reasonCode: dto.reasonCode ?? null,
        rationale: dto.rationale ?? null,
        recommendedByUserId: actor.id,
        recommendedAt: now,
      });
      await manager.update(ApplicationEntity, applicationId, {
        status: 'RECOMMENDED',
        updatedAt: now,
      });
      await this.history.record(manager, {
        applicationId,
        action: 'RECOMMENDATION_MADE',
        actor,
        fromStatus: application.status,
        toStatus: 'RECOMMENDED',
        summary: recommendationSummary({
          terms,
          appliedFor,
          system,
          counterOffer,
          override,
          reasonText: dto.reasonCode ? reviewReason(dto.reasonCode).text : null,
          rationale: dto.rationale ?? null,
        }),
        occurredAt: now,
      });
    });
  }

  /** An approver approves a recommendation to approve, at its terms. */
  async approve(
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const { application, recommendation, amountCentavos, limitCentavos } =
        await this.awaitingApproval(manager, applicationId, actor);
      if (
        recommendation.outcome !== 'APPROVE' ||
        recommendation.amountCentavos === null ||
        recommendation.tenorMonths === null
      ) {
        throw wrongState(
          'The recommendation is to decline, so there are no terms to approve. Decline it, or return it to the loan officer.',
        );
      }
      this.assertWithinAuthority(amountCentavos, limitCentavos);

      // The price is the decision's: the grade it gave, at the rate the
      // product had when it was decided.
      const decision = await manager.findOneOrFail(DecisionRecordEntity, {
        where: { id: recommendation.decisionRecordId },
      });
      const pricing = decision.result.pricing;
      if (!pricing) {
        // A complete referral always carries a grade and a rate.
        throw new Error(`Decision ${decision.id} carries no price.`);
      }

      const terms: Terms = {
        amountCentavos: recommendation.amountCentavos,
        tenorMonths: recommendation.tenorMonths,
      };
      const now = this.clock.now();
      await this.resolve(manager, recommendation, 'APPROVED', actor, now);
      await this.move(manager, application, 'APPROVED', now, {
        approvedAmountCentavos: terms.amountCentavos,
        approvedTenorMonths: terms.tenorMonths,
        approvedMonthlyRateBp: pricing.monthlyRateBp,
        approvedGrade: pricing.grade,
      });
      await this.history.record(manager, {
        applicationId,
        action: 'APPLICATION_APPROVED',
        actor,
        fromStatus: application.status,
        toStatus: 'APPROVED',
        summary: approvedSummary({
          terms,
          monthlyRateBp: pricing.monthlyRateBp,
          grade: pricing.grade,
          authorityLimitCentavos: limitCentavos,
          recommendedBy: recommendation.recommendedBy.fullName,
        }),
        occurredAt: now,
      });
    });
  }

  /** An approver declines, with a reason and a note. */
  async decline(
    applicationId: string,
    dto: DeclineDto,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const { application, recommendation, amountCentavos, limitCentavos } =
        await this.awaitingApproval(manager, applicationId, actor);
      // A case above an approver's authority is not theirs to decide,
      // either way.
      this.assertWithinAuthority(amountCentavos, limitCentavos);

      const now = this.clock.now();
      await this.resolve(manager, recommendation, 'DECLINED', actor, now, {
        resolutionReasonCode: dto.reasonCode,
        resolutionNote: dto.note,
      });
      await this.move(manager, application, 'DECLINED', now);
      await this.history.record(manager, {
        applicationId,
        action: 'APPLICATION_DECLINED',
        actor,
        fromStatus: application.status,
        toStatus: 'DECLINED',
        summary: declinedSummary(reviewReason(dto.reasonCode).text, dto.note),
        occurredAt: now,
      });
    });
  }

  /**
   * An approver sends the case back to the loan officer. Returning is not
   * deciding: it grants and refuses nothing, so it needs no authority.
   */
  async returnToOfficer(
    applicationId: string,
    dto: ReturnDto,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const { application, recommendation } = await this.awaitingApproval(
        manager,
        applicationId,
        actor,
      );
      const now = this.clock.now();
      await this.resolve(manager, recommendation, 'RETURNED', actor, now, {
        resolutionNote: dto.note,
      });
      await this.move(manager, application, 'REFERRED', now);
      await this.history.record(manager, {
        applicationId,
        action: 'APPLICATION_RETURNED',
        actor,
        fromStatus: application.status,
        toStatus: 'REFERRED',
        summary: returnedSummary(dto.note),
        occurredAt: now,
      });
    });
  }

  /** An approver whose authority is below the amount passes the case up. */
  async escalate(
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const { application, recommendation, amountCentavos, limitCentavos } =
        await this.awaitingApproval(manager, applicationId, actor);
      if (application.status !== 'RECOMMENDED') {
        throw wrongState('This application has already been escalated.');
      }
      if (withinAuthority(amountCentavos, limitCentavos)) {
        throw wrongState(
          'This case is within your authority, so there is nothing to escalate. Decide it, or return it to the loan officer.',
        );
      }

      const now = this.clock.now();
      await manager.update(RecommendationEntity, recommendation.id, {
        escalatedByUserId: actor.id,
        escalatedAt: now,
      });
      await this.move(manager, application, 'ESCALATED', now);
      await this.history.record(manager, {
        applicationId,
        action: 'APPLICATION_ESCALATED',
        actor,
        fromStatus: application.status,
        toStatus: 'ESCALATED',
        summary: escalatedSummary(amountCentavos, limitCentavos),
        occurredAt: now,
      });
    });
  }

  /** An application's latest recommendation, with the people it names. */
  async latestFor(
    manager: EntityManager,
    applicationId: string,
  ): Promise<RecommendationEntity | null> {
    return manager.findOne(RecommendationEntity, {
      where: { applicationId },
      order: { sequence: 'DESC' },
      relations: { recommendedBy: true, escalatedBy: true, resolvedBy: true },
    });
  }

  /** What a user may do about an application's review, by the same rules the acts enforce. */
  stateFor(
    viewer: AuthenticatedUser,
    application: ApplicationEntity,
    latestDecisionIsComplete: boolean,
    recommendation: RecommendationEntity | null,
  ): ReviewState {
    return reviewFor(
      viewer,
      application,
      latestDecisionIsComplete,
      recommendation,
    );
  }

  /**
   * The applications awaiting an approver, in the order their latest
   * recommendations were made, each with what the caller may do about it.
   */
  async approvals(viewer: AuthenticatedUser): Promise<ApprovalItemView[]> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const applications = await manager.find(ApplicationEntity, {
        where: { status: In(['RECOMMENDED', 'ESCALATED']) },
        relations: { applicant: true, product: true },
      });
      const items: ApprovalItemView[] = [];
      for (const application of applications) {
        const recommendation = await this.latestFor(manager, application.id);
        // Awaiting approval without a recommendation cannot be stored.
        if (!recommendation) continue;
        const amountAtStakeCentavos = amountAtStake(
          recommendation.amountCentavos,
          application.requestedAmountCentavos!,
        );
        items.push({
          id: application.id,
          reference: application.reference,
          status: application.status,
          applicant: { fullName: application.applicant.fullName },
          product: { name: application.product.name },
          recommendation: {
            sequence: recommendation.sequence,
            outcome: recommendation.outcome,
            amountCentavos: recommendation.amountCentavos,
            tenorMonths: recommendation.tenorMonths,
            counterOffer: recommendation.counterOffer,
            override: recommendation.isOverride,
            recommendedBy: staffName(recommendation.recommendedBy),
            recommendedAt: recommendation.recommendedAt.toISOString(),
          },
          amountAtStakeCentavos,
          withinAuthority: withinAuthority(
            amountAtStakeCentavos,
            viewer.authorityLimitCentavos,
          ),
          ownRecommendation: recommendation.recommendedByUserId === viewer.id,
        });
      }
      return items.sort(
        (a, b) =>
          a.recommendation.recommendedAt.localeCompare(
            b.recommendation.recommendedAt,
          ) || a.reference.localeCompare(b.reference),
      );
    });
  }

  /**
   * Where every approver's act starts. In order: is there such an
   * application, and has it ever been recommended (if not, it is not this
   * role's to see: 404); does it await approval (409); and is the caller
   * someone other than the maker of the recommendation (403).
   */
  private async awaitingApproval(
    manager: EntityManager,
    applicationId: string,
    actor: AuthenticatedUser,
  ): Promise<AwaitingApproval> {
    const application = await this.lock(manager, applicationId);
    const recommendation = await this.latestFor(manager, applicationId);
    if (!recommendation) throw applicationNotFound();
    if (!awaitsApproval(application.status)) {
      throw wrongState('This application is not awaiting approval.');
    }
    // By user id, never by role (ADR-002 R3).
    if (recommendation.recommendedByUserId === actor.id) {
      throw makerChecker(
        'You made this recommendation, so someone else has to act on it.',
      );
    }
    return {
      application,
      recommendation,
      amountCentavos: amountAtStake(
        recommendation.amountCentavos,
        application.requestedAmountCentavos!,
      ),
      limitCentavos: actor.authorityLimitCentavos ?? 0,
    };
  }

  private assertWithinAuthority(
    amountCentavos: number,
    limitCentavos: number,
  ): void {
    if (withinAuthority(amountCentavos, limitCentavos)) return;
    throw aboveAuthority(
      `${formatCentavos(amountCentavos)} is above your authority of ${formatCentavos(limitCentavos)}. Escalate it, or return it to the loan officer.`,
    );
  }

  /** Records on the recommendation who decided it, how and when. */
  private async resolve(
    manager: EntityManager,
    recommendation: RecommendationEntity,
    resolution: 'APPROVED' | 'DECLINED' | 'RETURNED',
    actor: AuthenticatedUser,
    now: Date,
    words: Partial<
      Pick<RecommendationEntity, 'resolutionReasonCode' | 'resolutionNote'>
    > = {},
  ): Promise<void> {
    await manager.update(RecommendationEntity, recommendation.id, {
      resolution,
      resolvedByUserId: actor.id,
      resolvedAt: now,
      ...words,
    });
  }

  private async move(
    manager: EntityManager,
    application: ApplicationEntity,
    to: ApplicationStatus,
    now: Date,
    approvedTerms: Partial<
      Pick<
        ApplicationEntity,
        | 'approvedAmountCentavos'
        | 'approvedTenorMonths'
        | 'approvedMonthlyRateBp'
        | 'approvedGrade'
      >
    > = {},
  ): Promise<void> {
    assertMove(application.status, to);
    await manager.update(ApplicationEntity, application.id, {
      status: to,
      updatedAt: now,
      ...approvedTerms,
    });
  }

  /** The application, with its row locked until the transaction ends. */
  private async lock(
    manager: EntityManager,
    id: string,
  ): Promise<ApplicationEntity> {
    const application = await manager.findOne(ApplicationEntity, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!application) throw applicationNotFound();
    return application;
  }
}

/**
 * The terms of a recommendation, or null for a decline. An approval names
 * both an amount and a tenor; a decline names neither. Anything else is a
 * request that is not well formed (400).
 */
function recommendedTermsOf(dto: RecommendDto): Terms | null {
  const amount = dto.amountCentavos ?? null;
  const tenor = dto.tenorMonths ?? null;

  if (dto.outcome === 'DECLINE') {
    const carried = [
      ...(amount === null ? [] : ['amountCentavos']),
      ...(tenor === null ? [] : ['tenorMonths']),
    ];
    if (carried.length > 0) {
      throw new RequestValidationException(
        carried.map((field) => ({
          field,
          messages: ['A recommendation to decline carries no terms.'],
        })),
      );
    }
    return null;
  }

  const missing = [
    ...(amount === null ? ['amountCentavos'] : []),
    ...(tenor === null ? ['tenorMonths'] : []),
  ];
  if (missing.length > 0 || amount === null || tenor === null) {
    throw new RequestValidationException(
      missing.map((field) => ({
        field,
        messages: ['A recommendation to approve names an amount and a tenor.'],
      })),
    );
  }
  return { amountCentavos: amount, tenorMonths: tenor };
}
