/**
 * Dates as the policy counts them: calendar dates in the Philippines, and
 * whole years completed between two of them. No time zone arithmetic is
 * done by hand, and a date is only ever compared as year, month and day.
 */

const MANILA_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * The calendar date in the Philippines at a given moment, as an ISO date.
 * 16:30 UTC on 30 November is already 1 December there.
 */
export function philippineDate(moment: Date): string {
  // The "en-CA" locale writes a date as YYYY-MM-DD.
  return MANILA_DATE.format(moment);
}

function parts(isoDate: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new RangeError(`Not an ISO date: ${isoDate}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Whole years completed from one date to another: an age on a birthday, or
 * years with an employer on an anniversary. The year counts from the day
 * itself, so someone born on 1 December 2005 is 21 on 1 December 2026 and
 * 20 the day before. Never negative.
 */
export function wholeYearsBetween(from: string, to: string): number {
  const [fromYear, fromMonth, fromDay] = parts(from);
  const [toYear, toMonth, toDay] = parts(to);
  const anniversaryReached =
    toMonth > fromMonth || (toMonth === fromMonth && toDay >= fromDay);
  return Math.max(0, toYear - fromYear - (anniversaryReached ? 0 : 1));
}
