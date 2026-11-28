/**
 * Whether a value is a calendar date written YYYY-MM-DD: a day that
 * exists, not only text of the right shape. Dates written this way sort as
 * text in the order of the days they name, so two of them can be compared
 * with `<` and `>`.
 */
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // There is no year 0000 in the calendar, and PostgreSQL refuses one.
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days =
    month === 2
      ? leap
        ? 29
        : 28
      : month === 4 || month === 6 || month === 9 || month === 11
        ? 30
        : 31;
  return day <= days;
}

/**
 * Whether a value is an instant written as ISO 8601 in UTC: a day, a T, a
 * time of day to the second or finer, and Z or +00:00, as in
 * 2026-12-01T02:00:00Z and 2026-12-01T02:00:00.000+00:00. A day and a time
 * of day that exist, not only text of the right shape.
 *
 * `Date.parse` does not decide this. It reads "foo 1" as a date, 30
 * February as 2 March, and text that names no zone as local time. Text
 * accepted here is read by `new Date` as the instant it states, to the
 * millisecond (finer digits are dropped, and nothing is rounded up), in a
 * year from 0001 to 9999, which PostgreSQL stores.
 */
const ISO_UTC_INSTANT =
  /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|\+00:00)$/;

export function isUtcInstant(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = ISO_UTC_INSTANT.exec(value);
  if (!match) return false;
  return (
    isCalendarDate(match[1]) &&
    Number(match[2]) <= 23 &&
    Number(match[3]) <= 59 &&
    Number(match[4]) <= 59
  );
}
