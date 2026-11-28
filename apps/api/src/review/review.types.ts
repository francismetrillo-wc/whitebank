import type { ReviewReason } from './review-reasons';
import type {
  RecommendationOutcome,
  ReviewAction,
  ReviewBlock,
} from './review-rules';

/** A staff member named on a record. */
export interface StaffName {
  id: string;
  fullName: string;
}

export type Resolution = 'APPROVED' | 'DECLINED' | 'RETURNED';
export const RESOLUTIONS = ['APPROVED', 'DECLINED', 'RETURNED'] as const;

/** A loan officer's recommendation on a referral, and how it ended. */
export interface RecommendationView {
  id: string;
  /** 1 for the application's first recommendation. */
  sequence: number;
  outcome: RecommendationOutcome;
  /** Integer centavos. Null for a recommendation to decline. */
  amountCentavos: number | null;
  tenorMonths: number | null;
  /** Terms other than the ones applied for. */
  counterOffer: boolean;
  /** Differs from what the system recommended. Decided by the API. */
  override: boolean;
  reason: ReviewReason | null;
  rationale: string | null;
  recommendedBy: StaffName;
  /** ISO 8601, UTC. */
  recommendedAt: string;
  escalatedBy: StaffName | null;
  escalatedAt: string | null;
  /** Null while it awaits an approver. */
  resolution: Resolution | null;
  resolvedBy: StaffName | null;
  resolvedAt: string | null;
  /** The approver's reason, for a decline. */
  resolutionReason: ReviewReason | null;
  /** The approver's note, for a decline or a return. */
  resolutionNote: string | null;
}

/** What an application was approved at. Booking reads these and nothing else. */
export interface ApprovedTermsView {
  amountCentavos: number;
  tenorMonths: number;
  /** Basis points a month (ADR-001 R2). */
  monthlyRateBp: number;
  grade: string;
}

/**
 * What the signed-in user may do about this application's review, now. The
 * API works this out with the same rules it enforces, so a console never
 * has to (ADR-002 R4).
 */
export interface ReviewView {
  actions: ReviewAction[];
  blocked: ReviewBlock | null;
  authority: { amountCentavos: number; limitCentavos: number } | null;
}

/** One line of the approvals list. */
export interface ApprovalItemView {
  id: string;
  reference: string;
  status: string;
  applicant: { fullName: string };
  product: { name: string };
  recommendation: {
    sequence: number;
    outcome: RecommendationOutcome;
    amountCentavos: number | null;
    tenorMonths: number | null;
    counterOffer: boolean;
    override: boolean;
    recommendedBy: StaffName;
    recommendedAt: string;
  };
  /** The amount the caller's authority is compared with. */
  amountAtStakeCentavos: number;
  withinAuthority: boolean;
  ownRecommendation: boolean;
}
