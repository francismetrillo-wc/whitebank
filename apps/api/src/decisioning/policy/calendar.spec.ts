import { philippineDate, wholeYearsBetween } from './calendar';

describe('philippineDate', () => {
  it('is the date in the Philippines, which is eight hours ahead of UTC', () => {
    // Spec: "A decision just after midnight in the Philippines".
    expect(philippineDate(new Date('2026-11-30T16:30:00.000Z'))).toBe(
      '2026-12-01',
    );
  });

  it.each([
    ['2026-11-30T15:59:59.999Z', '2026-11-30'],
    ['2026-11-30T16:00:00.000Z', '2026-12-01'],
    ['2026-12-01T02:00:00.000Z', '2026-12-01'],
    ['2026-12-31T16:00:00.000Z', '2027-01-01'],
  ])('%s is %s in the Philippines', (moment, date) => {
    expect(philippineDate(new Date(moment))).toBe(date);
  });
});

describe('wholeYearsBetween', () => {
  it.each([
    // Ages on a decision date of 1 December 2026.
    ['2005-12-02', '2026-12-01', 20],
    ['2005-12-01', '2026-12-01', 21],
    ['1961-12-01', '2026-12-01', 65],
    ['1960-12-01', '2026-12-01', 66],
    ['1960-12-02', '2026-12-01', 65],
    // Years with an employer.
    ['2026-12-01', '2026-12-01', 0],
    ['2025-12-02', '2026-12-01', 0],
    ['2025-12-01', '2026-12-01', 1],
    ['2016-12-01', '2026-12-01', 10],
    ['2006-01-01', '2026-12-01', 20],
    // The seeded applicants on 1 December 2026.
    ['1995-03-14', '2026-12-01', 31],
    ['2019-06-01', '2026-12-01', 7],
    ['2023-09-01', '2026-12-01', 3],
    ['2018-04-01', '2026-12-01', 8],
    ['2012-03-01', '2026-12-01', 14],
  ])('from %s to %s is %d whole years', (from, to, years) => {
    expect(wholeYearsBetween(from, to)).toBe(years);
  });

  it('counts a 29 February birthday from 1 March in a year without one', () => {
    expect(wholeYearsBetween('2004-02-29', '2026-02-28')).toBe(21);
    expect(wholeYearsBetween('2004-02-29', '2026-03-01')).toBe(22);
    expect(wholeYearsBetween('2004-02-29', '2028-02-29')).toBe(24);
  });

  it('is never negative, even for a date in the future', () => {
    expect(wholeYearsBetween('2030-01-01', '2026-12-01')).toBe(0);
  });

  it('refuses anything that is not an ISO date', () => {
    expect(() => wholeYearsBetween('1 December 2005', '2026-12-01')).toThrow(
      RangeError,
    );
  });
});
