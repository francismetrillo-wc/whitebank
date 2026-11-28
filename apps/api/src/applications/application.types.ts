import type { HistoryEntryView } from '../case-history/case-history.types';

/**
 * The statuses an application can have. This change knows two. Each later
 * change (decision, review, booking) adds its own, here and in the
 * database's CHECK constraint.
 */
export const APPLICATION_STATUSES = ['DRAFT', 'SUBMITTED'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/**
 * The version of the terms and conditions an applicant consents to. Fixed in
 * this release; recorded on the application when it is submitted.
 */
export const TERMS_VERSION = '3.2';

/** A product, as the API returns it. Money is integer centavos (ADR-001 R1). */
export interface ProductView {
  code: string;
  name: string;
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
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
  /** Oldest first. */
  history: HistoryEntryView[];
}
