/**
 * Calendar dates as the simulated core counts them: a year, a month and a
 * day, as whole numbers. Nothing here goes through a `Date`, so no time
 * zone and no daylight saving can move a due date.
 */

export interface CalendarDate {
  year: number;
  /** 1 for January. */
  month: number;
  day: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/**
 * The parts of a date written YYYY-MM-DD, or null when it is not written
 * that way or is not a day that exists (30 February, month 13).
 */
export function parseCalendarDate(value: unknown): CalendarDate | null {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function formatCalendarDate(date: CalendarDate): string {
  const pad = (value: number, length: number) =>
    String(value).padStart(length, '0');
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/**
 * The date a number of months after another, on the same day of the month,
 * or on the month's last day when the month is shorter. Always counted
 * from the first date, so 31 January gives 28 February and then 31 March,
 * not 28 March.
 */
export function monthsAfter(from: CalendarDate, months: number): CalendarDate {
  const monthsSinceYearZero = from.year * 12 + (from.month - 1) + months;
  const monthIndex = monthsSinceYearZero % 12;
  const year = (monthsSinceYearZero - monthIndex) / 12;
  const month = monthIndex + 1;
  return { year, month, day: Math.min(from.day, daysInMonth(year, month)) };
}
