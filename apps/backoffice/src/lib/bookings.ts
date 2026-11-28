import { monthlyRateText } from "./decisions";
import { formatCentavos, formatDate, formatDateTime } from "./format";
import type { ApprovedTerms } from "./review";

/**
 * Booking as the console sees it. These shapes are the console's copy of
 * what the API returns (kept in step with
 * apps/api/src/booking/booking.types.ts). No server-only code here.
 *
 * The console shows what the API holds and offers what the API allows. It
 * decides nothing and calculates nothing: who may act, what is booked, and
 * every amount of a loan are the API's (ADR-001 R5, ADR-002 R4).
 */

export type BookingAction = "SUBMIT" | "CHECK" | "RETRY";
export type FailedService = "CORE_BANKING" | "DISBURSEMENT";
export type FailureKind = "NO_ANSWER" | "DISAGREED";

interface StaffName {
  id: string;
  fullName: string;
}

/** Which provider produced a record, and in which mode. */
export interface ProviderLabel {
  provider: string;
  mode: string;
}

/** The latest attempt that failed. It stays after a later one has succeeded. */
export interface BookingFailure {
  service: FailedService;
  kind: FailureKind;
  mode: string;
  at: string;
}

export interface Booking {
  amountCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
  idempotencyKey: string;
  madeBy: StaffName;
  madeAt: string;
  checkedBy: StaffName | null;
  checkedAt: string | null;
  attempts: number;
  lastFailure: BookingFailure | null;
}

export interface Instalment {
  number: number;
  /** ISO date. */
  dueDate: string;
  principalCentavos: number;
  interestCentavos: number;
  amountCentavos: number;
}

export interface LoanAccount {
  accountReference: string;
  provider: ProviderLabel;
  principalCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
  interestCentavos: number;
  totalRepayableCentavos: number;
  /** ISO date. */
  openedOn: string;
  bookedAt: string;
  schedule: Instalment[];
}

export interface Disbursement {
  disbursementReference: string;
  provider: ProviderLabel;
  amountCentavos: number;
  releasedAt: string;
  /**
   * Edition 2.0 only: the borrower's deposit account the funds were
   * released to. A release of edition 1.0 names none.
   */
  receivingAccountReference?: string;
}

/** What the signed-in user may do about the booking, as the API states it. */
export interface BookingActions {
  actions: BookingAction[];
  blocked: "OWN_BOOKING" | null;
}

/** One line of the bookings list. */
export interface BookingItem {
  id: string;
  reference: string;
  status: string;
  applicant: { fullName: string };
  product: { name: string };
  approvedTerms: ApprovedTerms | null;
  booking: Booking | null;
  updatedAt: string;
}

// ------------------------------------------------------------------ the acts

/** The booking acts, as they appear in an address. */
export const BOOKING_ACTS = ["submit", "check", "retry"] as const;
export type BookingAct = (typeof BOOKING_ACTS)[number];

export function isBookingAct(value: string): value is BookingAct {
  return (BOOKING_ACTS as readonly string[]).includes(value);
}

const ACTION_OF: Record<BookingAct, BookingAction> = {
  submit: "SUBMIT",
  check: "CHECK",
  retry: "RETRY",
};
const ACT_OF: Record<BookingAction, BookingAct> = {
  SUBMIT: "submit",
  CHECK: "check",
  RETRY: "retry",
};

export const bookingActionOf = (act: BookingAct): BookingAction =>
  ACTION_OF[act];

/** The API's route for each act, after the application's own path. */
export const BOOKING_ROUTES: Record<BookingAct, string> = {
  submit: "booking",
  check: "booking/check",
  retry: "booking/retry",
};

export interface BookingActWords {
  /** On the button that opens the act's page. */
  label: string;
  /** The heading of the act's page, ending in a question mark. */
  question: (reference: string) => string;
  /** What will happen, said before it does. */
  consequence: string;
  /** On the one button that does it. */
  confirm: string;
  pending: string;
}

export const BOOKING_ACT_WORDS: Record<BookingAct, BookingActWords> = {
  submit: {
    label: "Submit for booking",
    question: (reference) => `Submit ${reference} for booking?`,
    consequence:
      "The application goes to a loan operations supervisor, who checks the booking. Nothing is opened and no funds are released until then. A booking is submitted once, at the approved terms.",
    confirm: "Confirm and submit for booking",
    pending: "Submitting…",
  },
  check: {
    label: "Check and book",
    question: (reference) => `Check and book ${reference}?`,
    consequence:
      "Confirming opens the loan account in core banking and releases the funds. This cannot be undone.",
    confirm: "Confirm, check and book",
    pending: "Booking…",
  },
  retry: {
    label: "Retry",
    question: (reference) => `Try the booking of ${reference} again?`,
    consequence:
      "The same request is sent again, with the same key. An account already opened is returned and not opened again, and funds already released are not released again.",
    confirm: "Confirm and retry",
    pending: "Retrying…",
  },
};

/** The links the application page offers for a booking, from what the API allows. */
export function bookingLinks(
  applicationId: string,
  bookingActions: BookingActions,
): { href: string; label: string }[] {
  return bookingActions.actions.map((action) => ({
    href: `/applications/${applicationId}/booking/${ACT_OF[action]}`,
    label: BOOKING_ACT_WORDS[ACT_OF[action]].label,
  }));
}

/** Why a user who may check is not offered the check, in a sentence. */
export function bookingBlockedText(
  bookingActions: BookingActions,
): string | null {
  return bookingActions.blocked === "OWN_BOOKING"
    ? "You submitted this booking, so someone else has to check it."
    : null;
}

/**
 * What a booking is waiting for, for a user who is not offered the next
 * step. Wording only: what is offered is what the API stated.
 */
export function bookingWaitingText(
  status: string,
  bookingActions: BookingActions,
  /**
   * Edition 2.0: true when the application carries an offer part, where an
   * approved application waits for its borrower, not for booking, and the
   * offer says so. Absent in edition 1.0.
   */
  borrowerJourney = false,
): string | null {
  const offered = (action: BookingAction) =>
    bookingActions.actions.includes(action);
  switch (status) {
    case "AUTO_APPROVED":
    case "APPROVED":
      if (borrowerJourney) return null;
      return offered("SUBMIT")
        ? null
        : "This application is approved. It is waiting for a loan operations user to submit it for booking.";
    case "READY_FOR_BOOKING":
      return offered("SUBMIT")
        ? null
        : "The borrower has accepted and signed. This application is waiting for a loan operations user to submit it for booking.";
    case "BOOKING_PENDING_CHECK":
      return offered("CHECK") || bookingActions.blocked
        ? null
        : "This booking is waiting for a loan operations supervisor to check it.";
    case "BOOKING_FAILED":
      return offered("RETRY")
        ? null
        : "This booking failed. A loan operations user or supervisor can retry it.";
    default:
      return null;
  }
}

// ------------------------------------------------------------- the booking

const count = (number: number, one: string, many: string): string =>
  `${number} ${number === 1 ? one : many}`;

/** "₱150,000.00 over 24 months at 1.20% a month". */
export function bookedTermsText(terms: {
  amountCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
}): string {
  return `${formatCentavos(terms.amountCentavos)} over ${terms.tenorMonths} months at ${monthlyRateText(terms.monthlyRateBp)}`;
}

/** A booking as the page shows it: every part already in words. */
export function describeBooking(booking: Booking): {
  terms: string;
  made: string;
  checked: string;
  attempts: string;
  key: string;
} {
  return {
    terms: bookedTermsText(booking),
    made: `Submitted by ${booking.madeBy.fullName} on ${formatDateTime(booking.madeAt)}.`,
    checked:
      booking.checkedBy && booking.checkedAt
        ? `Checked by ${booking.checkedBy.fullName} on ${formatDateTime(booking.checkedAt)}.`
        : "Not yet checked.",
    attempts:
      booking.attempts === 0
        ? "No attempt yet"
        : count(booking.attempts, "attempt", "attempts"),
    key: booking.idempotencyKey,
  };
}

/** A service, as the subject of a sentence. */
const SERVICE: Record<FailedService, string> = {
  CORE_BANKING: "Core banking",
  DISBURSEMENT: "The disbursement service",
};
/** Whose answer it was. */
const SERVICE_ANSWER: Record<FailedService, string> = {
  CORE_BANKING: "core banking's answer",
  DISBURSEMENT: "the disbursement service's answer",
};

const capitalised = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** What went wrong, as the start of a sentence with no full stop. */
function failureCause(failure: BookingFailure): string {
  return failure.kind === "NO_ANSWER"
    ? `${SERVICE[failure.service]} did not answer`
    : `${capitalised(SERVICE_ANSWER[failure.service])} did not agree with the booking`;
}

/**
 * A failed booking in words: what went wrong, and what a retry will do.
 *
 * A service that did not answer can simply be asked again. A service whose
 * answer did not agree will give the same answer to the same request, so
 * the page does not promise that a retry helps.
 */
export function describeFailure(failure: BookingFailure): {
  what: string;
  retry: string;
  when: string;
  simulated: boolean;
} {
  const when = `Failed on ${formatDateTime(failure.at)}.`;
  const simulated = failure.mode === "simulated";
  if (failure.kind === "NO_ANSWER") {
    return {
      what: `${failureCause(failure)}. Lending has recorded no loan.`,
      retry:
        "Retrying is safe: the same request is sent again with the same key, so nothing can be opened or released twice.",
      when,
      simulated,
    };
  }
  // The core is asked before the funds are, so when its answer does not
  // agree the disbursement service has not been asked.
  const noFunds =
    failure.service === "CORE_BANKING" ? ", so no funds were requested" : "";
  return {
    what: `${failureCause(failure)}${noFunds}. Lending has recorded no loan.`,
    retry: `Retrying is safe, but it cannot succeed until ${SERVICE_ANSWER[failure.service]} is corrected: the same request gets the same answer.`,
    when,
    simulated,
  };
}

/** On a booked loan: the failure there was, as an earlier attempt. */
export function earlierAttemptText(failure: BookingFailure): string {
  const cause = failureCause(failure);
  return `An earlier attempt failed because ${cause.charAt(0).toLowerCase()}${cause.slice(1)}.`;
}

// ---------------------------------------------------------------- the loan

/** A loan account as the page shows it. Every figure is the core's own. */
export function describeLoan(account: LoanAccount): {
  reference: string;
  provider: string;
  simulated: boolean;
  terms: string;
  interest: string;
  total: string;
  openedOn: string;
  bookedAt: string;
  instalments: string;
  rows: {
    number: number;
    dueDate: string;
    principal: string;
    interest: string;
    amount: string;
    /** The last instalment, when it is not the same as the others. */
    differs: boolean;
  }[];
  /** Said when the last instalment is not the same as the others. */
  lastInstalmentNote: string | null;
} {
  const first = account.schedule[0];
  const last = account.schedule[account.schedule.length - 1];
  const lastDiffers =
    account.schedule.length > 1 &&
    (last.principalCentavos !== first.principalCentavos ||
      last.interestCentavos !== first.interestCentavos);

  return {
    reference: account.accountReference,
    provider: account.provider.provider,
    simulated: account.provider.mode === "simulated",
    terms: bookedTermsText({
      amountCentavos: account.principalCentavos,
      tenorMonths: account.tenorMonths,
      monthlyRateBp: account.monthlyRateBp,
    }),
    interest: formatCentavos(account.interestCentavos),
    total: formatCentavos(account.totalRepayableCentavos),
    openedOn: formatDate(account.openedOn),
    bookedAt: formatDateTime(account.bookedAt),
    instalments: count(account.schedule.length, "instalment", "instalments"),
    rows: account.schedule.map((instalment, index) => ({
      number: instalment.number,
      dueDate: formatDate(instalment.dueDate),
      principal: formatCentavos(instalment.principalCentavos),
      interest: formatCentavos(instalment.interestCentavos),
      amount: formatCentavos(instalment.amountCentavos),
      differs: lastDiffers && index === account.schedule.length - 1,
    })),
    lastInstalmentNote: lastDiffers
      ? "The last instalment takes what is left after rounding: each part of the others is rounded down to the centavo, so that the schedule adds up exactly."
      : null,
  };
}

export function describeDisbursement(disbursement: Disbursement): {
  reference: string;
  provider: string;
  simulated: boolean;
  amount: string;
  releasedAt: string;
  /** Edition 2.0: where the funds went, by the account's last four characters. */
  releasedTo?: string;
} {
  return {
    reference: disbursement.disbursementReference,
    provider: disbursement.provider.provider,
    simulated: disbursement.provider.mode === "simulated",
    amount: formatCentavos(disbursement.amountCentavos),
    releasedAt: formatDateTime(disbursement.releasedAt),
    // A release of edition 1.0 names no account, and is described as it
    // always was.
    ...(disbursement.receivingAccountReference
      ? {
          releasedTo: `Released to the savings account ending ${disbursement.receivingAccountReference.slice(-4)}`,
        }
      : {}),
  };
}

// ------------------------------------------------------------- the notice

/**
 * That a booking act did not go through, as the page's address carries it.
 * The address says only that much, in one of four ways: the API refused
 * it, the API was asked too often, the API failed, or the API did not
 * answer. Why an act was refused is read from the application itself, as
 * the API has just described it, so an address cannot make the page state
 * a reason about the application that is not true. And there is no "it
 * worked": after an act the page shows the application, read again.
 */
export const BOOKING_PROBLEMS = [
  "refused",
  "busy",
  "failed",
  "unreachable",
] as const;
export type BookingProblem = (typeof BOOKING_PROBLEMS)[number];

export function bookingNotice(
  problem: string | undefined,
  bookingActions: BookingActions,
): { tone: "bad"; text: string } | null {
  switch (problem) {
    case "refused": {
      // What stands in the way now, in the API's own terms.
      const blocked = bookingBlockedText(bookingActions);
      return {
        tone: "bad",
        text: blocked
          ? `The action was not taken. ${blocked}`
          : "The action could not be taken because the application has changed, or no longer allows it. This page shows it as it is now.",
      };
    }
    case "busy":
      return {
        tone: "bad",
        text: "The action was not taken: too many requests were made in a short time. Wait a minute and try again.",
      };
    case "failed":
      return {
        tone: "bad",
        text: "The lending service failed while taking the action, so it is not known how far it got. This page shows the application as it is now. A booking can be checked or retried again safely: the same request is sent with the same key.",
      };
    case "unreachable":
      return {
        tone: "bad",
        text: "The lending service did not answer, so it is not known whether the action was taken. This page shows the application as it is now.",
      };
    default:
      return null;
  }
}

/** Whether the API refused, was asked too often, or failed. */
export function bookingProblemOf(problem: { status: number }): BookingProblem {
  if (problem.status >= 500) return "failed";
  return problem.status === 429 ? "busy" : "refused";
}

// ---------------------------------------------------------------- the list

/** One line of the bookings list, in words. */
export function describeBookingItem(item: BookingItem): {
  terms: string;
  /** Where its booking stands, at a glance. */
  standing: string;
  changed: string;
} {
  const booking = item.booking;
  let standing: string;
  if (!booking) {
    standing = "Not yet submitted for booking";
  } else if (item.status === "BOOKING_FAILED" && booking.lastFailure) {
    standing = `${failureCause(booking.lastFailure)}; can be retried`;
  } else if (booking.checkedBy) {
    standing = `Submitted by ${booking.madeBy.fullName}, checked by ${booking.checkedBy.fullName}`;
  } else {
    standing = `Submitted by ${booking.madeBy.fullName}, awaiting its check`;
  }
  return {
    terms: item.approvedTerms ? bookedTermsText(item.approvedTerms) : "—",
    standing,
    changed: formatDateTime(item.updatedAt),
  };
}
