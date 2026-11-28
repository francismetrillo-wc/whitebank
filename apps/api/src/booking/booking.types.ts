import type { ProviderMode } from '@whitebank/contracts';
import type { ApprovedTermsView } from '../review/review.types';
import type {
  BookingAction,
  BookingBlock,
  FailedService,
  FailureKind,
} from './booking-rules';

/** A staff member named on a booking. */
export interface BookingStaff {
  id: string;
  fullName: string;
}

/** Which provider produced a record, and in which mode. */
export interface ProviderLabel {
  /** For example "simulated-core-banking". */
  provider: string;
  mode: ProviderMode;
}

/**
 * The latest attempt that failed: which service, how, and when. It stays on
 * the booking after a later attempt has succeeded; the application's status
 * says whether the booking is failed now.
 */
export interface BookingFailureView {
  service: FailedService;
  /** It gave no answer, or its answer did not agree with the booking. */
  kind: FailureKind;
  /** The mode of the service that failed: "simulated" in this release. */
  mode: ProviderMode;
  /** ISO 8601, UTC. */
  at: string;
}

/** A booking: what is to be booked, who prepared it and who checked it. */
export interface BookingView {
  /** Integer centavos (ADR-001 R1). */
  amountCentavos: number;
  tenorMonths: number;
  /** Basis points a month (ADR-001 R2). */
  monthlyRateBp: number;
  /**
   * The one key every attempt of this booking is sent with (ADR-004 R1).
   * It is not a secret.
   */
  idempotencyKey: string;
  madeBy: BookingStaff;
  /** ISO 8601, UTC. */
  madeAt: string;
  checkedBy: BookingStaff | null;
  checkedAt: string | null;
  /** How many checks and retries have had their result stored. */
  attempts: number;
  /** Null only when no attempt has failed. */
  lastFailure: BookingFailureView | null;
  /**
   * Edition 2.0 only: the borrower's deposit account the funds go to. A
   * booking of edition 1.0 has no such field.
   */
  receivingAccountReference?: string;
}

/** One instalment, exactly as the core returned it. */
export interface InstalmentView {
  number: number;
  /** ISO date. */
  dueDate: string;
  principalCentavos: number;
  interestCentavos: number;
  amountCentavos: number;
}

/**
 * The loan account: lending's copy of what the core opened and calculated.
 * Lending calculates none of it (ADR-001 R5).
 */
export interface LoanAccountView {
  /** The core's own reference for the account. */
  accountReference: string;
  provider: ProviderLabel;
  principalCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
  interestCentavos: number;
  totalRepayableCentavos: number;
  /** ISO date: the day the core opened the account. */
  openedOn: string;
  /** ISO 8601, UTC: when lending recorded the loan. */
  bookedAt: string;
  schedule: InstalmentView[];
}

/** The one release of a loan's funds. */
export interface DisbursementView {
  /** The disbursement service's own reference for the release. */
  disbursementReference: string;
  provider: ProviderLabel;
  amountCentavos: number;
  /** ISO 8601, UTC: when the service released the funds. */
  releasedAt: string;
  /**
   * Edition 2.0 only: the borrower's deposit account the funds were
   * released to. A release of edition 1.0 has no such field.
   */
  receivingAccountReference?: string;
}

/**
 * What the signed-in user may do about this application's booking, now. The
 * API works this out with the same rules it enforces, so a console never
 * has to (ADR-002 R4).
 */
export interface BookingActionsView {
  actions: BookingAction[];
  /** Why a user whose role may check is not offered the check. */
  blocked: BookingBlock | null;
}

/** One line of the bookings list. */
export interface BookingItemView {
  id: string;
  reference: string;
  status: string;
  applicant: { fullName: string };
  product: { name: string };
  approvedTerms: ApprovedTermsView | null;
  /** Null until the application is submitted for booking. */
  booking: BookingView | null;
  /** ISO 8601, UTC: the application's last change. */
  updatedAt: string;
}
