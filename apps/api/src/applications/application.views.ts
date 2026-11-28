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

export const toApplicantView = (applicant: ApplicantEntity): ApplicantView => ({
  id: applicant.id,
  reference: applicant.reference,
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

export const toApplicationSummary = (
  application: ApplicationEntity,
): ApplicationSummaryView => ({
  id: application.id,
  reference: application.reference,
  status: application.status,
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
  }: ApplicationParts,
): ApplicationView => ({
  id: application.id,
  reference: application.reference,
  status: application.status,
  applicant: toApplicantView(application.applicant),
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
