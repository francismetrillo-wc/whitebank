import { isCalendarDate, isUtcInstant } from './calendar-date';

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

describe('isUtcInstant', () => {
  it.each([
    ['2026-12-01T02:00:00.000Z', '2026-12-01T02:00:00.000Z'],
    ['2026-12-01T02:00:00Z', '2026-12-01T02:00:00.000Z'],
    ['2026-12-01T02:00:00.5Z', '2026-12-01T02:00:00.500Z'],
    // UTC written the other way.
    ['2026-12-01T02:00:00+00:00', '2026-12-01T02:00:00.000Z'],
    ['2026-12-01T02:00:00.123456+00:00', '2026-12-01T02:00:00.123Z'],
    // Finer than a millisecond: the digits beyond it are dropped, and the
    // last moment of a day is not rounded up into the next.
    ['2026-12-01T02:00:00.123456789Z', '2026-12-01T02:00:00.123Z'],
    ['2026-12-01T23:59:59.999999999Z', '2026-12-01T23:59:59.999Z'],
    ['2028-02-29T23:59:59.999Z', '2028-02-29T23:59:59.999Z'],
    ['0001-01-01T00:00:00.000Z', '0001-01-01T00:00:00.000Z'],
    ['9999-12-31T23:59:59.999999999Z', '9999-12-31T23:59:59.999Z'],
  ])('accepts %s, which is read as the instant %s', (value, instant) => {
    expect(isUtcInstant(value)).toBe(true);
    expect(new Date(value).toISOString()).toBe(instant);
  });

  // Each of these is read as a date by Date.parse, or by new Date.
  it.each<[string, unknown]>([
    ['words with a number in them', 'foo 1'],
    ['a number', 123],
    ['30 February', '2026-02-30T00:00:00.000Z'],
    ['hour 24', '2026-12-01T24:00:00Z'],
    ['a time in another zone', '2026-12-01T02:00:00+08:00'],
    ['a time that names no zone', '2026-12-01T02:00:00'],
    ['a date without a time', '2026-12-01'],
    ['a time without seconds', '2026-12-01T02:00Z'],
    ['a space where the T belongs', '2026-12-01 02:00:00Z'],
    ['a small z', '2026-12-01T02:00:00.000z'],
    ['the year 0000', '0000-01-01T00:00:00Z'],
    ['a fraction of ten digits', '2026-12-01T02:00:00.1234567890Z'],
    ['an offset of minus nothing', '2026-12-01T02:00:00-00:00'],
    ['a year before the year 1', '-100000-01-01T00:00:00Z'],
    ['a six-digit year', '+010000-01-01T00:00:00Z'],
  ])('refuses %s, which JavaScript would read as a date', (_label, value) => {
    expect(Number.isNaN(new Date(value as string).getTime())).toBe(false);
    expect(isUtcInstant(value)).toBe(false);
  });

  it.each<[string, unknown]>([
    ['minute 60', '2026-12-01T02:60:00Z'],
    ['second 60', '2026-12-01T23:59:60Z'],
    ['month 13', '2026-13-01T02:00:00Z'],
    ['a date in words', '1 December 2026, two in the morning'],
    ['a fraction with no digits', '2026-12-01T02:00:00.Z'],
    ['text after the instant', '2026-12-01T02:00:00Z\n'],
    ['nothing', ''],
    ['null', null],
    ['undefined', undefined],
    ['a date object', new Date('2026-12-01T02:00:00Z')],
    ['a symbol', Symbol('2026-12-01T02:00:00Z')],
  ])('refuses %s', (_label, value) => {
    expect(isUtcInstant(value)).toBe(false);
  });
});
