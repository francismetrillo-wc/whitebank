import { Decimal } from 'decimal.js';
import {
  formatCalendarDate,
  monthsAfter,
  parseCalendarDate,
} from './schedule-dates';

/**
 * The repayment schedule of a loan, as the simulated core banking service
 * calculates it. This is the only place in the repository that holds the
 * formula (ADR-001 R5): lending stores what the core returns and
 * calculates nothing.
 *
 *   interest = principal x rate x tenor, divided by 10000 and rounded half
 *              up to a whole centavo (ADR-001 R3);
 *   each instalment's principal part = the principal divided by the tenor,
 *              rounded down;
 *   each instalment's interest part = the interest divided by the tenor,
 *              rounded down;
 *   the last instalment takes what remains of each (ADR-001 R4).
 *
 * Every division on money is done by decimal.js, with the rounding named in
 * the call. Sums and differences are integer arithmetic on numbers that
 * JavaScript holds exactly. This file contains no division operator and no
 * Math.floor: a number is never divided by a number here.
 */

export interface LoanTerms {
  /** Whole centavos (ADR-001 R1). */
  principalCentavos: number;
  tenorMonths: number;
  /** Whole basis points a month (ADR-001 R2). */
  monthlyRateBp: number;
  /** The day the account is opened, written YYYY-MM-DD. */
  openingDate: string;
}

export interface ScheduledInstalment {
  /** 1 for the first instalment. */
  number: number;
  /** YYYY-MM-DD. */
  dueDate: string;
  principalCentavos: number;
  interestCentavos: number;
  amountCentavos: number;
}

export interface RepaymentSchedule {
  interestCentavos: number;
  /** The principal plus the interest. */
  totalRepayableCentavos: number;
  instalments: ScheduledInstalment[];
}

/** The longest loan the core opens an account for: 50 years. */
export const MAX_TENOR_MONTHS = 600;
/**
 * The days an account may be opened on. With a tenor of at most 50 years,
 * every due date then still has a four-digit year.
 */
export const EARLIEST_OPENING_DATE = '1900-01-01';
export const LATEST_OPENING_DATE = '2199-12-31';

/**
 * A Decimal of this file's own, with its settings fixed here. The library
 * keeps its settings on the constructor, and the exactness below rests on
 * 20 significant digits; nothing else in the process can change these.
 * `defaults` gives every setting not named here the library's own value,
 * and not whatever the shared Decimal held when this file was loaded: a
 * lowered largest exponent there would otherwise turn an amount into
 * Infinity here.
 */
const Money = Decimal.clone({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
  defaults: true,
});
type Money = InstanceType<typeof Money>;

const BASIS_POINTS = 10_000;
/** The largest whole number JavaScript holds exactly: 9007199254740991. */
const LARGEST_EXACT = Number.MAX_SAFE_INTEGER;

/** Terms the core will not open an account for. */
export class TermsRefusedError extends RangeError {
  constructor(message: string) {
    super(message);
    this.name = 'TermsRefusedError';
  }
}

/** A whole number of centavos as a number, or an error: never a rounded one. */
function centavosOf(value: Money, what: string): number {
  const asNumber = value.toNumber();
  if (!value.isInteger() || !Number.isSafeInteger(asNumber)) {
    throw new TermsRefusedError(`${what} cannot be held exactly.`);
  }
  return asNumber;
}

/**
 * principal x rate x tenor, divided by 10000 and rounded half up. The
 * product of three whole numbers is exact in a Decimal as long as it has
 * no more digits than the 20 decimal.js keeps; `assertTerms` limits it to
 * 16. The rounding mode is given here, in the call: the library's global
 * settings are never changed, and never relied on.
 */
function interestOf(terms: LoanTerms): Money {
  return new Money(terms.principalCentavos)
    .times(terms.monthlyRateBp)
    .times(terms.tenorMonths)
    .dividedBy(BASIS_POINTS)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
}

/**
 * Refuses terms the schedule cannot be calculated exactly for. In order:
 *   1. the principal is a whole number above zero that is held exactly;
 *   2. the tenor is a whole number from 1 to 600;
 *   3. the rate is a whole number of zero or more;
 *   4. the opening date is a real calendar date, 1900 to 2199;
 *   5. principal x rate x tenor is at most the largest exact whole number,
 *      so the interest is calculated exactly;
 *   6. the principal plus the interest is at most that number too, so every
 *      amount of the schedule, none being larger, is held exactly.
 */
export function assertTerms(terms: LoanTerms): void {
  const { principalCentavos, tenorMonths, monthlyRateBp, openingDate } = terms;

  if (!Number.isSafeInteger(principalCentavos) || principalCentavos <= 0) {
    throw new TermsRefusedError(
      'The principal must be a whole number of centavos above zero.',
    );
  }
  if (
    !Number.isSafeInteger(tenorMonths) ||
    tenorMonths < 1 ||
    tenorMonths > MAX_TENOR_MONTHS
  ) {
    throw new TermsRefusedError(
      `The tenor must be a whole number of months from 1 to ${MAX_TENOR_MONTHS}.`,
    );
  }
  if (!Number.isSafeInteger(monthlyRateBp) || monthlyRateBp < 0) {
    throw new TermsRefusedError(
      'The rate must be a whole number of basis points, zero or more.',
    );
  }
  if (
    parseCalendarDate(openingDate) === null ||
    openingDate < EARLIEST_OPENING_DATE ||
    openingDate > LATEST_OPENING_DATE
  ) {
    throw new TermsRefusedError(
      `The opening date must be a calendar date from ${EARLIEST_OPENING_DATE} to ${LATEST_OPENING_DATE}, written YYYY-MM-DD.`,
    );
  }
  if (
    BigInt(principalCentavos) * BigInt(monthlyRateBp) * BigInt(tenorMonths) >
    BigInt(LARGEST_EXACT)
  ) {
    throw new TermsRefusedError(
      'These terms are too large for the interest to be calculated exactly.',
    );
  }
  if (
    new Money(principalCentavos)
      .plus(interestOf(terms))
      .greaterThan(LARGEST_EXACT)
  ) {
    throw new TermsRefusedError(
      'These terms are too large for the total to repay to be held exactly.',
    );
  }
}

/** The schedule for terms the core accepts. Refuses any others. */
export function repaymentSchedule(terms: LoanTerms): RepaymentSchedule {
  assertTerms(terms);
  const { principalCentavos, tenorMonths } = terms;

  const interestCentavos = centavosOf(interestOf(terms), 'The interest');
  const totalRepayableCentavos = principalCentavos + interestCentavos;

  // Each part, rounded down. dividedToIntegerBy drops the fraction, which
  // for an amount that is not negative is rounding down.
  const principalPart = centavosOf(
    new Money(principalCentavos).dividedToIntegerBy(tenorMonths),
    'A principal part',
  );
  const interestPart = centavosOf(
    new Money(interestCentavos).dividedToIntegerBy(tenorMonths),
    'An interest part',
  );
  // What the instalments before the last take, and so what is left for it.
  const earlier = tenorMonths - 1;
  const lastPrincipalPart = principalCentavos - principalPart * earlier;
  const lastInterestPart = interestCentavos - interestPart * earlier;

  // Present: assertTerms has just accepted this date.
  const openedOn = parseCalendarDate(terms.openingDate)!;
  const instalments: ScheduledInstalment[] = [];
  for (let number = 1; number <= tenorMonths; number += 1) {
    const isLast = number === tenorMonths;
    const principal = isLast ? lastPrincipalPart : principalPart;
    const interest = isLast ? lastInterestPart : interestPart;
    instalments.push({
      number,
      dueDate: formatCalendarDate(monthsAfter(openedOn, number)),
      principalCentavos: principal,
      interestCentavos: interest,
      amountCentavos: principal + interest,
    });
  }

  return { interestCentavos, totalRepayableCentavos, instalments };
}
