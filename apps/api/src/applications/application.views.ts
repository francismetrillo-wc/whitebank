import type { UserEntity } from '../auth/user.entity';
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
import type { OfferParts } from '../offers/offer.views';
import type { StatementParts } from '../statements/statement.views';
import type { ApplicantEntity } from './applicant.entity';
import type { ApplicationEntity } from './application.entity';
import type {
  ApplicantView,
  ApplicationSummaryView,
  ApplicationView,
  ProductView,
  StaffReference,
} from './application.types';
import type { ProductEntity } from './product.entity';

/**
 * Stored records to what the API returns. Each function lists its fields
 * one by one, so a new column never reaches a response by accident.
 */

export const toProductView = (product: ProductEntity): ProductView => ({
  code: product.code,
  name: product.name,
  minAmountCentavos: product.minAmountCentavos,
  maxAmountCentavos: product.maxAmountCentavos,
  minTenorMonths: product.minTenorMonths,
  maxTenorMonths: product.maxTenorMonths,
  autoApprovalLimitCentavos: product.autoApprovalLimitCentavos,
  monthlyRateBpByGrade: product.monthlyRateBpByGrade,
});

/**
 * An applicant. In edition 2.0 (`journey`) it also carries the core's own
 * reference for the customer; in edition 1.0 the answer is as it always
 * was (ADR-005 R4).
 */
export const toApplicantView = (
  applicant: ApplicantEntity,
  journey = false,
): ApplicantView => ({
  id: applicant.id,
  reference: applicant.reference,
  ...(journey
    ? { coreCustomerReference: applicant.coreCustomerReference }
    : {}),
  fullName: applicant.fullName,
  dateOfBirth: applicant.dateOfBirth,
  employerName: applicant.employerName,
  employedSince: applicant.employedSince,
  monthlyIncomeCentavos: applicant.monthlyIncomeCentavos,
  monthlyObligationsCentavos: applicant.monthlyObligationsCentavos,
});

const toStaffReference = (user: UserEntity): StaffReference => ({
  id: user.id,
  fullName: user.fullName,
});

/** In edition 2.0 (`journey`) the summary also says which channel it came through. */
export const toApplicationSummary = (
  application: ApplicationEntity,
  journey = false,
): ApplicationSummaryView => ({
  id: application.id,
  reference: application.reference,
  status: application.status,
  ...(journey ? { channel: application.channel } : {}),
  applicant: {
    id: application.applicant.id,
    reference: application.applicant.reference,
    fullName: application.applicant.fullName,
  },
  product: {
    code: application.product.code,
    name: application.product.name,
  },
  requestedAmountCentavos: application.requestedAmountCentavos,
  requestedTenorMonths: application.requestedTenorMonths,
  createdAt: application.createdAt.toISOString(),
  updatedAt: application.updatedAt.toISOString(),
});

/** The approved terms, or null while any of them is missing. */
export const toApprovedTerms = (
  application: ApplicationEntity,
): ApprovedTermsView | null =>
  application.approvedAmountCentavos === null ||
  application.approvedTenorMonths === null ||
  application.approvedMonthlyRateBp === null ||
  application.approvedGrade === null
    ? null
    : {
        amountCentavos: application.approvedAmountCentavos,
        tenorMonths: application.approvedTenorMonths,
        monthlyRateBp: application.approvedMonthlyRateBp,
        grade: application.approvedGrade,
      };

/** What goes into an application beside its own row. */
export interface ApplicationParts {
  history: HistoryEntryView[];
  decisions: DecisionView[];
  canRunDecision: boolean;
  recommendation: RecommendationView | null;
  recommendationCount: number;
  review: ReviewView;
  booking: BookingView | null;
  loanAccount: LoanAccountView | null;
  disbursement: DisbursementView | null;
  bookingActions: BookingActionsView;
  /**
   * True in edition 2.0. The answer then also carries what the borrower's
   * journey adds; in edition 1.0 it is as it always was (ADR-005 R4).
   */
  journey?: boolean;
  /** Edition 2.0: the offer, the documents and the pre-booking checklist. */
  offerParts?: OfferParts;
  /** Edition 2.0: the request for bank statements and what may be done. */
  statementParts?: StatementParts;
}

export const toApplicationView = (
  application: ApplicationEntity,
  {
    history,
    decisions,
    canRunDecision,
    recommendation,
    recommendationCount,
    review,
    booking,
    loanAccount,
    disbursement,
    bookingActions,
    journey = false,
    offerParts,
    statementParts,
  }: ApplicationParts,
): ApplicationView => ({
  id: application.id,
  reference: application.reference,
  status: application.status,
  ...(journey ? { channel: application.channel } : {}),
  ...(journey && statementParts ? statementParts : {}),
  ...(journey && offerParts ? offerParts : {}),
  applicant: toApplicantView(application.applicant, journey),
  product: toProductView(application.product),
  requestedAmountCentavos: application.requestedAmountCentavos,
  requestedTenorMonths: application.requestedTenorMonths,
  declaredMonthlyIncomeCentavos: application.declaredMonthlyIncomeCentavos,
  monthlyObligationsCentavos: application.monthlyObligationsCentavos,
  consentCreditBureau: application.consentCreditBureau,
  consentDataProcessing: application.consentDataProcessing,
  consentTerms: application.consentTerms,
  termsVersion: application.termsVersion,
  createdBy: toStaffReference(application.createdBy),
  createdAt: application.createdAt.toISOString(),
  updatedAt: application.updatedAt.toISOString(),
  submittedBy: application.submittedBy
    ? toStaffReference(application.submittedBy)
    : null,
  submittedAt: application.submittedAt?.toISOString() ?? null,
  decision: decisions.at(-1) ?? null,
  decisionCount: decisions.length,
  canRunDecision,
  approvedTerms: toApprovedTerms(application),
  recommendation,
  recommendationCount,
  review,
  booking,
  loanAccount,
  disbursement,
  bookingActions,
  history,
});
