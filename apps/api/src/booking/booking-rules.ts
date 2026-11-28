import type {
  DisbursementReceipt,
  LoanAccount,
  ProviderMode,
  RepaymentInstalment,
} from '@whitebank/contracts';
import type { ApplicationStatus } from '../applications/application.types';
import type { Role } from '../auth/staff';
import { isCalendarDate, isUtcInstant } from '../common/calendar-date';

/**
 * The rules of a booking, as pure functions: values in, an answer out. No
 * database, no clock and no service, so every boundary has a one-line test.
 *
 * The booking service reads the stored application and booking and calls
 * these before it asks a service, and again inside its transaction
 * immediately before it writes (ADR-002 R2). The same functions tell a
 * caller what they may do, so what the console offers and what the API
 * allows cannot drift apart.
 */

export type BookingAct = 'SUBMIT' | 'CHECK' | 'RETRY';
export type BookingAction = BookingAct;
export type BookingBlock = 'OWN_BOOKING';

/** The services a booking asks, in the order it asks them. */
export type FailedService = 'CORE_BANKING' | 'DISBURSEMENT';
/** A service gave no answer, or an answer that did not agree with the booking. */
export type FailureKind = 'NO_ANSWER' | 'DISAGREED';

/** The statuses an application may be submitted for booking from. */
const APPROVED: readonly ApplicationStatus[] = ['AUTO_APPROVED', 'APPROVED'];

/** Approved, or further along towards being booked. */
export const BOOKING_STATUSES: readonly ApplicationStatus[] = [
  ...APPROVED,
  'BOOKING_PENDING_CHECK',
  'BOOKING_FAILED',
  'BOOKED',
];

/** The status each act needs the application to have. */
const NEEDED: Record<BookingAct, readonly ApplicationStatus[]> = {
  SUBMIT: APPROVED,
  CHECK: ['BOOKING_PENDING_CHECK'],
  RETRY: ['BOOKING_FAILED'],
};

/** The acts each role may take at all. The route's guard enforces the same. */
const ACTS_OF: Partial<Record<Role, readonly BookingAct[]>> = {
  LOAN_OPS: ['SUBMIT', 'RETRY'],
  LOAN_OPS_SUPERVISOR: ['CHECK', 'RETRY'],
};

export const isLoanOperations = (role: Role): boolean =>
  role === 'LOAN_OPS' || role === 'LOAN_OPS_SUPERVISOR';

/**
 * Loan operations see an application from its approval onwards. Before
 * that it is answered to them as not found (ADR-002 R6).
 */
export const visibleToLoanOperations = (
  status: ApplicationStatus,
  journey = false,
): boolean =>
  BOOKING_STATUSES.includes(status) ||
  // Edition 2.0: an application whose offer the borrower has signed.
  (journey && status === READY_FOR_BOOKING);

/**
 * Edition 2.0 (ADR-005 R2): the one status an application is submitted for
 * booking from, in place of the approved statuses.
 */
const READY_FOR_BOOKING: ApplicationStatus = 'READY_FOR_BOOKING';

/** The statuses the bookings list shows, in an edition. */
export const listedForBooking = (
  journey: boolean,
): readonly ApplicationStatus[] =>
  journey ? [...BOOKING_STATUSES, READY_FOR_BOOKING] : BOOKING_STATUSES;

export type BookingRefusal =
  | 'NOT_FOUND'
  | 'WRONG_STATE'
  | 'OWN_BOOKING'
  /** Edition 2.0: approved, but the pre-booking checklist is not passed. */
  | 'CHECKLIST_NOT_PASSED';

/**
 * Why an act is refused, or null when it may go ahead. In a fixed order, so
 * that a caller learns the most basic thing that is wrong: there is no such
 * application for booking (404), its status does not allow the act (409),
 * and, for a check, the caller prepared the booking (403). The role comes
 * before all of these and is the route's.
 *
 * The maker is compared by user id, never by role (ADR-002 R3).
 *
 * In edition 2.0 (`journey`) a submission needs an application that is
 * ready for booking. One that is approved and not yet ready is refused for
 * its checklist (422), after the refusals above: the borrower has not
 * accepted and signed. Whether a ready application's checklist is in fact
 * passed is looked at by the service, from the stored offer.
 */
export function refusalFor(
  act: BookingAct,
  actorId: string,
  application: { status: ApplicationStatus } | null,
  booking: { madeByUserId: string } | null,
  journey = false,
): BookingRefusal | null {
  if (!application || !visibleToLoanOperations(application.status, journey)) {
    return 'NOT_FOUND';
  }
  if (journey && act === 'SUBMIT') {
    if (APPROVED.includes(application.status)) return 'CHECKLIST_NOT_PASSED';
    return application.status === READY_FOR_BOOKING ? null : 'WRONG_STATE';
  }
  if (!NEEDED[act].includes(application.status)) return 'WRONG_STATE';
  if (act === 'CHECK' && booking?.madeByUserId === actorId) {
    return 'OWN_BOOKING';
  }
  return null;
}

/** What one user may do about one application's booking, now. */
export interface BookingActions {
  actions: BookingAction[];
  blocked: BookingBlock | null;
}

/**
 * The booking acts a user may take on an application, by the rules above.
 * "Blocked as your own booking" is said only to a user whose role may
 * check, and only while the booking awaits its check: that is the one case
 * in which the check would otherwise be offered.
 */
export function bookingActionsFor(
  viewer: { id: string; role: Role },
  status: ApplicationStatus,
  booking: { madeByUserId: string } | null,
  journey = false,
): BookingActions {
  const actions: BookingAction[] = [];
  let blocked: BookingBlock | null = null;
  for (const act of ACTS_OF[viewer.role] ?? []) {
    const refusal = refusalFor(act, viewer.id, { status }, booking, journey);
    if (refusal === null) actions.push(act);
    else if (refusal === 'OWN_BOOKING') blocked = 'OWN_BOOKING';
  }
  return { actions, blocked };
}

/** What a booking asks the core for. */
export interface BookedTerms {
  amountCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
}

const PROVIDER_MODES: readonly string[] = ['simulated', 'sandbox', 'live'];

/**
 * An answer comes from outside lending, so nothing about its shape is
 * assumed: not that it is an object, not that the entries of its schedule
 * are, and not that a value is of the kind its name promises. Whatever
 * value they are given, the functions below return a sentence and do not
 * throw, so a faulty provider cannot fail the request that asked it. (Only
 * a value that runs code when it is looked at could make them throw: a
 * property that throws when it is read, a proxy. No data does that.)
 */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The longest reference or provider's name lending accepts. The rule is
 * lending's own: the columns that hold them have no limit.
 */
export const MAX_NAME_LENGTH = 100;

/** A space, or anything ASCII prints: letters, digits and punctuation. */
const PRINTABLE_ASCII = /^[\x20-\x7E]+$/;

/**
 * Text lending accepts as a reference or as a provider's name: 1 to 100
 * printable ASCII characters. That leaves out what the database would
 * refuse (the character NUL), what it would store as another character
 * (half of a surrogate pair), and a line break or a character that
 * reverses the direction of the text, either of which could make one
 * reference look like another on a screen. A space is printable, so it is
 * accepted, at either end too. An answer with a character left out here
 * is refused as one that does not agree, and not by the database while the
 * loan is being stored.
 */
const isName = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length <= MAX_NAME_LENGTH &&
  PRINTABLE_ASCII.test(value);

/**
 * The mode an answer states for its provider, when it states one that
 * exists; null otherwise. What is stored about a failure is never taken
 * from an answer unread.
 */
export function statedProviderMode(answer: unknown): ProviderMode | null {
  if (!isRecord(answer) || !isRecord(answer.provider)) return null;
  const { mode } = answer.provider;
  return typeof mode === 'string' && PROVIDER_MODES.includes(mode)
    ? (mode as ProviderMode)
    : null;
}

/**
 * Whether an answer says where it came from. One that does not is not
 * stored: every record of a loan names its provider and its mode.
 */
const isLabelled = (label: unknown): boolean =>
  isRecord(label) &&
  isName(label.provider) &&
  typeof label.mode === 'string' &&
  PROVIDER_MODES.includes(label.mode);

/** A whole number of centavos that JavaScript holds exactly, not negative. */
const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);

/**
 * What is wrong with the core's answer, or null when it agrees with the
 * booking. Lending never calculates a schedule (ADR-001 R5); this compares
 * and adds, and holds no formula. The seven points, in the order they are
 * reported, with two exceptions: the number of instalments is checked
 * before the schedule is read at all; and a place in the schedule that
 * holds no instalment, then an amount that is not a number, are reported
 * before the rest, since nothing else can be checked with them:
 *
 *   1. the same principal, tenor and rate as the booking;
 *   2. a total to repay of the principal plus the interest;
 *   3. as many instalments as months, numbered from 1 in order;
 *   4. each due on a calendar date after the one before, the first after
 *      the opening date;
 *   5. each the sum of its two parts;
 *   6. parts that add up to the principal and to the interest;
 *   7. every amount a whole number of centavos, none negative.
 *
 * It establishes that the answer is consistent with itself and carries the
 * booking's terms. It does not establish that the core applied the rules of
 * ADR-001: the interest figure itself, the monthly spacing of the dates and
 * the way the parts are split are the core's, and its own tests guard them.
 *
 * An answer that is not well formed at all (not an account; a schedule
 * with something in it that is not an instalment, a place left empty
 * included; no account reference lending accepts; no provider and mode)
 * is refused the same way, before the seven points. The function does not
 * throw, whatever value it is given.
 *
 * The sentence returned says which point failed and never an amount, so it
 * can be logged.
 */
export function coreAnswerDisagreement(
  booking: BookedTerms,
  account: LoanAccount,
): string | null {
  if (!isRecord(account)) return 'the answer is not an account';
  const given: readonly unknown[] = Array.isArray(account.schedule)
    ? (account.schedule as readonly unknown[])
    : [];
  // 3, in part, before the schedule is read at all: one of the wrong
  // length is not gone through, however long it says it is.
  if (given.length !== booking.tenorMonths) {
    return 'there are not as many instalments as months';
  }
  // A copy has an entry for every place, so a place left empty in the
  // schedule is seen here and is not skipped.
  const schedule = Array.from(given);
  if (!schedule.every(isRecord)) {
    return 'the schedule holds something that is not an instalment';
  }
  // Each is an object by now; what its fields hold is checked below.
  const instalments = schedule as unknown as readonly RepaymentInstalment[];

  // 7. Before anything is compared or added.
  const amounts: unknown[] = [
    account.principalCentavos,
    account.interestCentavos,
    account.totalRepayableCentavos,
    ...instalments.flatMap((instalment) => [
      instalment.principalCentavos,
      instalment.interestCentavos,
      instalment.amountCentavos,
    ]),
  ];
  if (!amounts.every(isAmount)) {
    return 'an amount is not a whole number of centavos, or is negative';
  }
  if (!isName(account.accountReference)) {
    return 'the account has no reference that lending accepts';
  }
  if (!isLabelled(account.provider)) {
    return 'the answer does not say which provider produced it, or in which mode';
  }

  // 1.
  if (account.principalCentavos !== booking.amountCentavos) {
    return 'the principal is not the one booked';
  }
  if (account.tenorMonths !== booking.tenorMonths) {
    return 'the tenor is not the one booked';
  }
  if (account.monthlyRateBp !== booking.monthlyRateBp) {
    return 'the rate is not the one booked';
  }
  // 2.
  if (
    account.totalRepayableCentavos !==
    account.principalCentavos + account.interestCentavos
  ) {
    return 'the total to repay is not the principal plus the interest';
  }
  // 3. Their number was checked before the schedule was read.
  if (
    instalments.some((instalment, index) => instalment.number !== index + 1)
  ) {
    return 'the instalments are not numbered from 1 in order';
  }
  // 4.
  if (!isCalendarDate(account.openedOn)) {
    return 'the opening date is not a calendar date';
  }
  let before: string = account.openedOn;
  for (const instalment of instalments) {
    if (!isCalendarDate(instalment.dueDate)) {
      return 'a due date is not a calendar date';
    }
    if (instalment.dueDate <= before) {
      return 'a due date is not after the one before it';
    }
    before = instalment.dueDate;
  }
  // 5.
  if (
    instalments.some(
      (instalment) =>
        instalment.amountCentavos !==
        instalment.principalCentavos + instalment.interestCentavos,
    )
  ) {
    return 'an instalment is not the sum of its two parts';
  }
  // 6.
  if (
    sum(instalments.map((instalment) => instalment.principalCentavos)) !==
    account.principalCentavos
  ) {
    return 'the principal parts do not add up to the principal';
  }
  if (
    sum(instalments.map((instalment) => instalment.interestCentavos)) !==
    account.interestCentavos
  ) {
    return 'the interest parts do not add up to the interest';
  }
  return null;
}

/**
 * Edition 2.0 (ADR-004 R10): whether the account the core opened costs
 * what the borrower signed. The total to repay of the account is compared
 * with the total the offer quoted, and nothing is calculated. Asked after
 * `coreAnswerDisagreement` has found the account consistent with itself.
 * The sentence names no amount, so it can be logged.
 */
export function signedCostDisagreement(
  quotedTotalRepayableCentavos: number,
  account: Pick<LoanAccount, 'totalRepayableCentavos'>,
): string | null {
  return account.totalRepayableCentavos === quotedTotalRepayableCentavos
    ? null
    : 'the total to repay is not the one the borrower signed';
}

/**
 * What is wrong with the disbursement service's answer, or null when it
 * agrees: the amount released is the booking's principal, and the account
 * is the one the core returned. An answer that is not well formed (not a
 * release; no reference lending accepts; no time written as an instant in
 * UTC; no provider and mode) is refused the same way. The function does
 * not throw, whatever value it is given.
 *
 * In edition 2.0 the booking names a receiving account, and the release
 * has to name the same one: an answer that names another, or none, says
 * the funds went somewhere the borrower did not sign for. A booking that
 * names none, as every booking of edition 1.0, is answered by a release
 * that names none.
 */
export function disbursementDisagreement(
  booking: BookedTerms,
  accountReference: string,
  receipt: DisbursementReceipt,
  receivingAccountReference: string | null = null,
): string | null {
  if (!isRecord(receipt)) return 'the answer is not a release';
  if (!isAmount(receipt.amountCentavos)) {
    return 'the amount released is not a whole number of centavos';
  }
  if (receipt.amountCentavos !== booking.amountCentavos) {
    return 'the amount released is not the principal booked';
  }
  if (receipt.accountReference !== accountReference) {
    return 'the release names another account';
  }
  if (
    (receipt.receivingAccountReference ?? null) !== receivingAccountReference
  ) {
    return receivingAccountReference === null
      ? 'the release names a receiving account that was not asked for'
      : 'the release names another receiving account, or none';
  }
  if (!isName(receipt.disbursementReference)) {
    return 'the release has no reference that lending accepts';
  }
  // Not Date.parse, which reads much that is not a time as one.
  if (!isUtcInstant(receipt.releasedAt)) {
    return 'the release has no time written as an instant in UTC';
  }
  if (!isLabelled(receipt.provider)) {
    return 'the answer does not say which provider produced it, or in which mode';
  }
  return null;
}
