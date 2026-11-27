import { formatCentavos, formatDateTime } from "./format";
import { roleLabel, type StaffRole } from "./staff";

/**
 * Applications as the console sees them. These shapes are the console's
 * copy of what the API returns (kept in step with
 * apps/api/src/applications/application.types.ts). No server-only code
 * here: the form uses some of this in the browser.
 */

export const APPLICATION_STATUSES = ["DRAFT", "SUBMITTED"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface Product {
  code: string;
  name: string;
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
}

export interface Applicant {
  id: string;
  reference: string;
  fullName: string;
  dateOfBirth: string;
  employerName: string;
  employedSince: string;
  monthlyIncomeCentavos: number;
  monthlyObligationsCentavos: number;
}

export interface HistoryEntry {
  sequence: number;
  action: string;
  actor: { id: string | null; name: string; role: StaffRole | null };
  fromStatus: string | null;
  toStatus: string;
  summary: string;
  changes: { field: string; before: unknown; after: unknown }[];
  occurredAt: string;
}

export interface ApplicationSummary {
  id: string;
  reference: string;
  status: ApplicationStatus;
  applicant: { id: string; reference: string; fullName: string };
  product: { code: string; name: string };
  requestedAmountCentavos: number | null;
  requestedTenorMonths: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Application {
  id: string;
  reference: string;
  status: ApplicationStatus;
  applicant: Applicant;
  product: Product;
  requestedAmountCentavos: number | null;
  requestedTenorMonths: number | null;
  declaredMonthlyIncomeCentavos: number | null;
  monthlyObligationsCentavos: number | null;
  consentCreditBureau: boolean;
  consentDataProcessing: boolean;
  consentTerms: boolean;
  termsVersion: string | null;
  createdBy: { id: string; fullName: string };
  createdAt: string;
  updatedAt: string;
  submittedBy: { id: string; fullName: string } | null;
  submittedAt: string | null;
  history: HistoryEntry[];
}

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
};

/** A status the console does not know yet is shown as it is, not hidden. */
export function statusLabel(status: string): string {
  return STATUS_LABELS[status as ApplicationStatus] ?? status;
}

/**
 * What the application page offers for a status. The page shows a form and
 * a submit button only for a draft. This hides what cannot be done; it does
 * not prevent it. The API refuses a change to anything that is not a draft
 * whatever the console shows (ADR-002 R4).
 */
export function applicationActions(status: string): {
  canEdit: boolean;
  canSubmit: boolean;
} {
  const isDraft = status === "DRAFT";
  return { canEdit: isDraft, canSubmit: isDraft };
}

/** "₱150,000.00", or a dash when not entered yet. */
export function moneyOrDash(centavos: number | null): string {
  return centavos === null ? "—" : formatCentavos(centavos);
}

/** "24 months", or a dash when not entered yet. */
export function tenorOrDash(months: number | null): string {
  if (months === null) return "—";
  return `${months} ${months === 1 ? "month" : "months"}`;
}

/** One history entry as the page shows it: who, in what role, what, when. */
export function describeHistoryEntry(entry: HistoryEntry): {
  who: string;
  role: string;
  summary: string;
  when: string;
} {
  return {
    who: entry.actor.name,
    // No role means the system acted, not a person.
    role: entry.actor.role ? roleLabel(entry.actor.role) : "System",
    summary: entry.summary,
    when: formatDateTime(entry.occurredAt),
  };
}
