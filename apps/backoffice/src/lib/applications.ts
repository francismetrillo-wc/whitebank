import type {
  Booking,
  BookingActions,
  Disbursement,
  LoanAccount,
} from "./bookings";
import type { Decision } from "./decisions";
import type { CaseDocument, ChecklistLine, Offer } from "./offers";
import type { ApprovedTerms, Recommendation, Review } from "./review";
import type { StatementActions, StatementRequest } from "./statements";
import { formatCentavos, formatDateTime } from "./format";
import { roleLabel, type StaffRole } from "./staff";

/**
 * Applications as the console sees them. These shapes are the console's
 * copy of what the API returns (kept in step with
 * apps/api/src/applications/application.types.ts). No server-only code
 * here: the form uses some of this in the browser.
 */

export const APPLICATION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "AUTO_APPROVED",
  "REFERRED",
  "DECLINED",
  "RECOMMENDED",
  "ESCALATED",
  "APPROVED",
  "BOOKING_PENDING_CHECK",
  "BOOKING_FAILED",
  "BOOKED",
  // Edition 2.0 only: the borrower has accepted and signed the offer.
  "READY_FOR_BOOKING",
  // Edition 2.0 only: the application waits for its borrower's statements.
  "STATEMENTS_REQUESTED",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/**
 * How an application reached lending. The API returns it in edition 2.0
 * only; in edition 1.0 an application carries none and the console shows
 * none.
 */
export const CHANNELS = ["STAFF_ASSISTED", "WHITEBANK_APP"] as const;
export type Channel = (typeof CHANNELS)[number];

/**
 * The role of whoever made a history entry, in words. The borrower's app
 * is named as what it is, so that nobody reads it as a member of staff.
 */
export function actorRoleLabel(role: StaffRole | "CHANNEL_APP"): string {
  return role === "CHANNEL_APP" ? "Borrower's app, not staff" : roleLabel(role);
}

const CHANNEL_LABELS: Record<Channel, string> = {
  STAFF_ASSISTED: "Staff-assisted",
  // The borrower's app in this build is a web page that stands for it.
  WHITEBANK_APP: "WhiteBank app (simulated)",
};

/** A channel the console does not know yet is shown as it is, not hidden. */
export function channelLabel(channel: string): string {
  return CHANNEL_LABELS[channel as Channel] ?? channel;
}

/**
 * Who brought the application to lending, and when. One the borrower's app
 * sent was never created by a staff member, and says so.
 */
export function arrivalSentence(application: {
  channel?: string;
  applicant: { fullName: string };
  createdBy: { fullName: string };
  createdAt: string;
}): string {
  const when = formatDateTime(application.createdAt);
  return application.channel === "WHITEBANK_APP"
    ? `Sent by the ${channelLabel(application.channel)} on ${application.applicant.fullName}'s behalf on ${when}.`
    : `Created by ${application.createdBy.fullName} on ${when}.`;
}

export interface Product {
  code: string;
  name: string;
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
  /** The largest amount that may be approved without a person. */
  autoApprovalLimitCentavos: number;
  /** Basis points a month, for each grade a loan can be priced at. */
  monthlyRateBpByGrade: Record<string, number>;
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
  /**
   * Who acted. The role is a staff role or, in edition 2.0, that of the
   * borrower's app, which is not staff.
   */
  actor: {
    id: string | null;
    name: string;
    role: StaffRole | "CHANNEL_APP" | null;
  };
  fromStatus: string | null;
  toStatus: string;
  summary: string;
  changes: { field: string; before: unknown; after: unknown }[];
  /** True when the entry rests on a simulated service. */
  simulated: boolean;
  occurredAt: string;
}

export interface ApplicationSummary {
  id: string;
  reference: string;
  status: ApplicationStatus;
  /** Edition 2.0 only. */
  channel?: Channel;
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
  /** Edition 2.0 only. */
  channel?: Channel;
  /**
   * Edition 2.0 only: the bank statements a loan officer asked for, when
   * they were received, and their analysis. Null when none was asked for.
   */
  statements?: StatementRequest | null;
  /** Edition 2.0 only: what the signed-in user may do about statements. */
  statementActions?: StatementActions;
  /** Edition 2.0 only: the offer made to the borrower, once prepared. */
  offer?: Offer | null;
  /** Edition 2.0 only: the documents of the case. */
  documents?: CaseDocument[];
  /** Edition 2.0 only: the pre-booking checklist, from approval onwards. */
  checklist?: ChecklistLine[] | null;
  /** Edition 2.0 only: whether the signed-in user may ask for the offer. */
  canPrepareOffer?: boolean;
  /** Edition 2.0 only: why there is no offer, when one was tried. */
  offerNotPrepared?: string | null;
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
  /** The latest decision. Null for a draft, or when the decision did not run. */
  decision: Decision | null;
  decisionCount: number;
  /** Whether the API will run the decision now. The console never works this out. */
  canRunDecision: boolean;
  /** What it was approved at, by the policy or by an approver. */
  approvedTerms: ApprovedTerms | null;
  /** The latest recommendation, with how it ended. */
  recommendation: Recommendation | null;
  recommendationCount: number;
  /** What the signed-in user may do about the review, as the API states it. */
  review: Review;
  /** The booking of an approved application. */
  booking: Booking | null;
  /** The loan account and its schedule, as the core returned them. */
  loanAccount: LoanAccount | null;
  /** The one release of the funds. */
  disbursement: Disbursement | null;
  /** What the signed-in user may do about the booking, as the API states it. */
  bookingActions: BookingActions;
  history: HistoryEntry[];
}

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  DRAFT: "Draft",
  // An application is decided as it is submitted. One still in this status
  // is one whose decision did not run.
  SUBMITTED: "Submitted, not yet decided",
  AUTO_APPROVED: "Approved automatically",
  REFERRED: "Referred for review",
  DECLINED: "Declined",
  RECOMMENDED: "Recommended, awaiting approval",
  ESCALATED: "Escalated to a higher authority",
  APPROVED: "Approved",
  BOOKING_PENDING_CHECK: "Awaiting booking check",
  BOOKING_FAILED: "Booking failed",
  BOOKED: "Booked",
  READY_FOR_BOOKING: "Ready for booking",
  STATEMENTS_REQUESTED: "Bank statements requested",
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

/**
 * One history entry as the page shows it: who, in what role, what, when,
 * and whether it rests on a simulated service.
 */
export function describeHistoryEntry(entry: HistoryEntry): {
  who: string;
  /** Null when the system acted, not a person: it has a name and no role. */
  role: string | null;
  summary: string;
  when: string;
  simulated: boolean;
} {
  return {
    who: entry.actor.name,
    role: entry.actor.role ? actorRoleLabel(entry.actor.role) : null,
    summary: entry.summary,
    when: formatDateTime(entry.occurredAt),
    simulated: entry.simulated === true,
  };
}
