import type { ApplicationStatus } from '../applications/application.types';
import type { StaffRole } from '../auth/staff';
import { formatCentavos } from '../common/centavos';
import type { FieldError } from '../common/problem-details';

/**
 * The rules of a referral's review, as pure functions: values in, an answer
 * out. No database and no clock, so every boundary has a one-line test.
 *
 * The review service reads the stored application, decision and
 * recommendation inside its transaction and calls these immediately before
 * it writes (ADR-002 R2). The same functions tell a caller what they may
 * do, so what the console offers and what the API allows cannot drift
 * apart.
 */

export type RecommendationOutcome = 'APPROVE' | 'DECLINE';
export const RECOMMENDATION_OUTCOMES = ['APPROVE', 'DECLINE'] as const;

export interface Terms {
  amountCentavos: number;
  tenorMonths: number;
}

export interface ProductLimits {
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
}

/**
 * What is wrong with recommended terms; empty when they are allowed. The
 * amount stays within the product's limits and is never more than was
 * applied for. The tenor stays within the product's limits.
 */
export function checkRecommendedTerms(
  product: ProductLimits,
  appliedForCentavos: number,
  terms: Terms,
): FieldError[] {
  const problems: FieldError[] = [];

  if (
    terms.amountCentavos < product.minAmountCentavos ||
    terms.amountCentavos > product.maxAmountCentavos
  ) {
    problems.push({
      field: 'amountCentavos',
      messages: [
        `The amount must be between ${formatCentavos(product.minAmountCentavos)} and ${formatCentavos(product.maxAmountCentavos)}.`,
      ],
    });
  } else if (terms.amountCentavos > appliedForCentavos) {
    problems.push({
      field: 'amountCentavos',
      messages: [
        `The amount cannot be more than the ${formatCentavos(appliedForCentavos)} applied for.`,
      ],
    });
  }

  if (
    terms.tenorMonths < product.minTenorMonths ||
    terms.tenorMonths > product.maxTenorMonths
  ) {
    problems.push({
      field: 'tenorMonths',
      messages: [
        `The tenor must be between ${product.minTenorMonths} and ${product.maxTenorMonths} months.`,
      ],
    });
  }

  return problems;
}

const sameTerms = (a: Terms, b: Terms): boolean =>
  a.amountCentavos === b.amountCentavos && a.tenorMonths === b.tenorMonths;

/** Terms other than the ones applied for. A decline has no terms and is not one. */
export function isCounterOffer(
  appliedFor: Terms,
  recommended: Terms | null,
): boolean {
  return recommended !== null && !sameTerms(appliedFor, recommended);
}

/**
 * Whether a recommendation differs from the system's. The system's
 * recommendation on a referral is its recommended terms, so a decline
 * always differs, and so do terms with another amount or another tenor.
 * With nothing from the system to agree with, everything differs.
 */
export function isOverride(
  system: Terms | null,
  recommended: Terms | null,
): boolean {
  return (
    recommended === null || system === null || !sameTerms(system, recommended)
  );
}

/**
 * The amount an approver's authority is compared with: what would be lent,
 * or, when the recommendation is to decline, what was applied for.
 */
export function amountAtStake(
  recommendedAmountCentavos: number | null,
  appliedForCentavos: number,
): number {
  return recommendedAmountCentavos ?? appliedForCentavos;
}

/**
 * At the limit is within it; one centavo above is not. No limit, or a
 * limit of zero, covers nothing.
 */
export function withinAuthority(
  amountCentavos: number,
  limitCentavos: number | null,
): boolean {
  return limitCentavos !== null && amountCentavos <= limitCentavos;
}

export type ReviewAction =
  'RECOMMEND' | 'APPROVE' | 'DECLINE' | 'RETURN' | 'ESCALATE';

export type ReviewBlock = 'OWN_RECOMMENDATION' | 'ABOVE_AUTHORITY';

/** What one user may do about one application's review, now. */
export interface ReviewState {
  actions: ReviewAction[];
  /** Why an approver is not offered a decision, when they are not. */
  blocked: ReviewBlock | null;
  /** For an approver on a case awaiting approval: the amount and their limit. */
  authority: { amountCentavos: number; limitCentavos: number } | null;
}

const NOTHING: ReviewState = { actions: [], blocked: null, authority: null };

export const awaitsApproval = (status: ApplicationStatus): boolean =>
  status === 'RECOMMENDED' || status === 'ESCALATED';

/**
 * What a user may do about an application's review.
 *
 * A loan officer may recommend on a referral whose decision is complete.
 * An approver may act on a case awaiting approval, unless they made the
 * recommendation: within their authority they decide it (approve only when
 * the recommendation is to approve) or return it; above it they escalate
 * it, once, or return it. Nobody else may do anything.
 */
export function reviewFor(
  viewer: {
    id: string;
    role: StaffRole;
    authorityLimitCentavos: number | null;
  },
  application: {
    status: ApplicationStatus;
    requestedAmountCentavos: number | null;
  },
  latestDecisionIsComplete: boolean,
  recommendation: {
    outcome: RecommendationOutcome;
    amountCentavos: number | null;
    recommendedByUserId: string;
  } | null,
): ReviewState {
  if (viewer.role === 'LOAN_OFFICER') {
    const mayRecommend =
      application.status === 'REFERRED' && latestDecisionIsComplete;
    return mayRecommend ? { ...NOTHING, actions: ['RECOMMEND'] } : NOTHING;
  }

  if (
    viewer.role !== 'APPROVER' ||
    !awaitsApproval(application.status) ||
    recommendation === null ||
    application.requestedAmountCentavos === null
  ) {
    return NOTHING;
  }

  const amountCentavos = amountAtStake(
    recommendation.amountCentavos,
    application.requestedAmountCentavos,
  );
  const authority = {
    amountCentavos,
    limitCentavos: viewer.authorityLimitCentavos ?? 0,
  };

  if (recommendation.recommendedByUserId === viewer.id) {
    return { actions: [], blocked: 'OWN_RECOMMENDATION', authority };
  }
  if (!withinAuthority(amountCentavos, viewer.authorityLimitCentavos)) {
    return {
      actions:
        application.status === 'RECOMMENDED'
          ? ['ESCALATE', 'RETURN']
          : ['RETURN'],
      blocked: 'ABOVE_AUTHORITY',
      authority,
    };
  }
  return {
    actions:
      recommendation.outcome === 'APPROVE'
        ? ['APPROVE', 'DECLINE', 'RETURN']
        : ['DECLINE', 'RETURN'],
    blocked: null,
    authority,
  };
}
