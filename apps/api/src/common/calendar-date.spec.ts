import { isCalendarDate } from './calendar-date';

describe('isCalendarDate', () => {
  it.each([
    '2026-12-01',
    '2028-02-29',
    '2000-02-29',
    '2027-12-31',
    '2027-04-30',
  ])('accepts %s', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each<[string, unknown]>([
    ['30 February', '2027-02-30'],
    ['29 February of a year that is not a leap year', '2027-02-29'],
    ['29 February 2100, which is not a leap year', '2100-02-29'],
    ['31 April', '2027-04-31'],
    ['month 13', '2027-13-01'],
    ['the year 0000', '0000-01-01'],
    ['month 0', '2027-00-10'],
    ['day 0', '2027-01-00'],
    ['a date in words', '1 December 2026'],
    ['a date with a time', '2026-12-01T00:00:00Z'],
    ['a short year', '926-12-01'],
    ['a five-digit year', '12026-12-01'],
    ['nothing', ''],
    ['a number', 20261201],
    ['null', null],
    ['undefined', undefined],
  ])('refuses %s', (_label, value) => {
    expect(isCalendarDate(value)).toBe(false);
  });
});
