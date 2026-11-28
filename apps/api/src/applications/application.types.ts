import type {
  BookingActionsView,
  BookingView,
  DisbursementView,
  LoanAccountView,
} from '../booking/booking.types';
import type { HistoryEntryView } from '../case-history/case-history.types';
import type { DecisionView } from '../decisioning/decision.views';
import type {
  ApprovedTermsView,
  RecommendationView,
  ReviewView,
} from '../review/review.types';

/**
 * The statuses an application can have. Each change that adds a step
 * (review, booking) adds its statuses here, in ALLOWED_MOVES below, and in
 * the database's CHECK constraint.
 *
 * SUBMITTED is brief: an application is decided as part of being submitted.
 * One that stays SUBMITTED is one whose decision did not run.
 */
export const APPLICATION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'AUTO_APPROVED',
  'REFERRED',
  'DECLINED',
  // The review of a referral.
  'RECOMMENDED',
  'ESCALATED',
  'APPROVED',
  // Booking an approved application.
  'BOOKING_PENDING_CHECK',
  'BOOKING_FAILED',
  'BOOKED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/**
 * Every move between statuses that exists. Anything not listed here cannot
 * happen: each write of a status goes through assertMove.
 *
 * REFERRED can move again because a referral made without a service is
 * decided again once the service is back, and that decision may be any of
 * the three outcomes. A complete referral is recommended on by a loan
 * officer; an approver then approves it, declines it, returns it to the
 * officer (REFERRED again) or, above their authority, escalates it.
 *
 * An approved application, however it was approved, is submitted for
 * booking. The check of that booking books the loan or fails; a failed
 * booking is retried, and a retry that fails leaves it failed, which is
 * why BOOKING_FAILED may move to itself. A booked loan moves nowhere.
 */
export const ALLOWED_MOVES: Record<
  ApplicationStatus,
  readonly ApplicationStatus[]
> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['AUTO_APPROVED', 'REFERRED', 'DECLINED'],
  REFERRED: ['AUTO_APPROVED', 'REFERRED', 'DECLINED', 'RECOMMENDED'],
  RECOMMENDED: ['APPROVED', 'DECLINED', 'REFERRED', 'ESCALATED'],
  ESCALATED: ['APPROVED', 'DECLINED', 'REFERRED'],
  AUTO_APPROVED: ['BOOKING_PENDING_CHECK'],
  APPROVED: ['BOOKING_PENDING_CHECK'],
  DECLINED: [],
  BOOKING_PENDING_CHECK: ['BOOKED', 'BOOKING_FAILED'],
  BOOKING_FAILED: ['BOOKED', 'BOOKING_FAILED'],
  BOOKED: [],
};

export function isAllowedMove(
  from: ApplicationStatus,
  to: ApplicationStatus,
): boolean {
  return ALLOWED_MOVES[from].includes(to);
}

/**
 * Stops a move that is not in the table. Reaching this is a programming
 * error, not a caller's mistake: a service checks that an action is allowed
 * and refuses it with a 409 long before it gets here.
 */
export function assertMove(
  from: ApplicationStatus,
  to: ApplicationStatus,
): void {
  if (!isAllowedMove(from, to)) {
    throw new Error(`An application cannot move from ${from} to ${to}.`);
  }
}

/**
 * The version of the terms and conditions an applicant consents to. Fixed in
 * this release; recorded on the application when it is submitted.
 */
export const TERMS_VERSION = '3.2';

/** The grades a loan can be priced at. D and E are always declined. */
export type RatedGrade = 'A' | 'B' | 'C';

/**
 * A product, as the API returns it. Money is integer centavos and rates are
 * integer basis points a month (ADR-001 R1, R2).
 */
export interface ProductView {
  code: string;
  name: string;
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
  /** The largest amount that may be approved without a person. */
  autoApprovalLimitCentavos: number;
  monthlyRateBpByGrade: Record<RatedGrade, number>;
}

/** A seeded applicant and what is on file for them. */
export interface ApplicantView {
  id: string;
  reference: string;
  fullName: string;
  /** ISO date, for example 1995-03-14. */
  dateOfBirth: string;
  employerName: string;
  /** ISO date. */
  employedSince: string;
  monthlyIncomeCentavos: number;
  monthlyObligationsCentavos: number;
}

export interface StaffReference {
  id: string;
  fullName: string;
}

/** What the applications list shows for each application. */
export interface ApplicationSummaryView {
  id: string;
  reference: string;
  status: ApplicationStatus;
  applicant: { id: string; reference: string; fullName: string };
  product: { code: string; name: string };
  requestedAmountCentavos: number | null;
  requestedTenorMonths: number | null;
  /** ISO 8601, UTC. */
  createdAt: string;
  updatedAt: string;
}

/** One application in full, with its history. */
export interface ApplicationView {
  id: string;
  reference: string;
  status: ApplicationStatus;
  applicant: ApplicantView;
  product: ProductView;
  requestedAmountCentavos: number | null;
  requestedTenorMonths: number | null;
  declaredMonthlyIncomeCentavos: number | null;
  monthlyObligationsCentavos: number | null;
  consentCreditBureau: boolean;
  consentDataProcessing: boolean;
  consentTerms: boolean;
  /** Set at submission. A draft has none. */
  termsVersion: string | null;
  createdBy: StaffReference;
  createdAt: string;
  updatedAt: string;
  submittedBy: StaffReference | null;
  submittedAt: string | null;
  /** The latest decision. Null for a draft, or when the decision did not run. */
  decision: DecisionView | null;
  /** How many decisions have been made. More than one after a decision is run again. */
  decisionCount: number;
  /**
   * Whether the decision may be run now: it did not run at submission, or
   * the latest one was a referral made without a service. Decided here, so
   * that the console never has to work it out.
   */
  canRunDecision: boolean;
  /**
   * What the application was approved at, by the policy or by an approver.
   * Null until it is approved.
   */
  approvedTerms: ApprovedTermsView | null;
  /** The latest recommendation, with how it ended. Null when there is none. */
  recommendation: RecommendationView | null;
  /** More than one after an approver has returned the case. */
  recommendationCount: number;
  /** What the signed-in user may do about the review, now. */
  review: ReviewView;
  /** The booking of an approved application. Null until it is submitted for booking. */
  booking: BookingView | null;
  /** The loan account and its schedule, as the core returned them. Null until booked. */
  loanAccount: LoanAccountView | null;
  /** The one release of the funds. Null until booked. */
  disbursement: DisbursementView | null;
  /** What the signed-in user may do about the booking, now. */
  bookingActions: BookingActionsView;
  /** Oldest first. */
  history: HistoryEntryView[];
}
