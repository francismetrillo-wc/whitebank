import { Decimal as Shared } from 'decimal.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertTerms,
  type LoanTerms,
  repaymentSchedule,
  type RepaymentSchedule,
  TermsRefusedError,
} from './repayment-schedule';

/**
 * The simulated core's schedule, at every boundary.
 *
 * Specs: openspec/changes/add-booking/specs/booking/spec.md ("Interest and
 * instalments are exact", "Instalments fall due monthly from the day the
 * account was opened") and
 * openspec/changes/add-booking/specs/simulated-services/spec.md ("The
 * simulated core refuses what it cannot calculate exactly"). ADR-001 R3,
 * R4 and R5.
 */

/** The library and this file's subject, as a test loads them afresh. */
type DecimalLibrary = typeof import('decimal.js');
type ScheduleFile = typeof import('./repayment-schedule');

const terms = (
  principalCentavos: number,
  tenorMonths: number,
  monthlyRateBp: number,
  openingDate = '2026-12-01',
): LoanTerms => ({
  principalCentavos,
  tenorMonths,
  monthlyRateBp,
  openingDate,
});

const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);

/** The parts and the amount of each instalment, as [principal, interest, amount]. */
const amounts = (schedule: RepaymentSchedule): [number, number, number][] =>
  schedule.instalments.map((instalment) => [
    instalment.principalCentavos,
    instalment.interestCentavos,
    instalment.amountCentavos,
  ]);

const dueDates = (schedule: RepaymentSchedule): string[] =>
  schedule.instalments.map((instalment) => instalment.dueDate);

describe('repayment schedule (simulated core banking)', () => {
  describe('interest and instalments are exact', () => {
    it('₱150,000.00 over 24 months at 1.20% a month: every instalment is ₱8,050.00', () => {
      const schedule = repaymentSchedule(terms(15_000_000, 24, 120));

      expect(schedule.interestCentavos).toBe(4_320_000);
      expect(schedule.totalRepayableCentavos).toBe(19_320_000);
      expect(schedule.instalments).toHaveLength(24);
      expect(new Set(amounts(schedule).map(String))).toEqual(
        new Set([String([625_000, 180_000, 805_000])]),
      );
      expect(schedule.instalments.map((each) => each.number)).toEqual(
        Array.from({ length: 24 }, (_, index) => index + 1),
      );
    });

    it('₱120,000.00 over 36 months at 1.60% a month: the last instalment takes the 12 centavos left over', () => {
      const schedule = repaymentSchedule(terms(12_000_000, 36, 160));

      expect(schedule.interestCentavos).toBe(6_912_000);
      expect(schedule.totalRepayableCentavos).toBe(18_912_000);
      expect(amounts(schedule).slice(0, 35)).toEqual(
        Array.from({ length: 35 }, () => [333_333, 192_000, 525_333]),
      );
      expect(amounts(schedule)[35]).toEqual([333_345, 192_000, 525_345]);
    });

    it('an amount that divides into neither part evenly: 168016.8 rounds up, and both remainders go to the last instalment', () => {
      const schedule = repaymentSchedule(terms(2_000_200, 7, 120));

      expect(schedule.interestCentavos).toBe(168_017);
      expect(amounts(schedule).slice(0, 6)).toEqual(
        Array.from({ length: 6 }, () => [285_742, 24_002, 309_744]),
      );
      expect(amounts(schedule)[6]).toEqual([285_748, 24_005, 309_753]);
    });

    it('exactly half a centavo rounds up: 1.5 to 2, and 0.5 to 1', () => {
      expect(repaymentSchedule(terms(25, 5, 120)).interestCentavos).toBe(2);
      expect(repaymentSchedule(terms(5, 10, 100)).interestCentavos).toBe(1);
    });

    it('just under half a centavo rounds down, and just over rounds up', () => {
      // 4999 x 1 x 1 = 0.4999 of a centavo; 5001 x 1 x 1 = 0.5001.
      expect(repaymentSchedule(terms(4_999, 1, 1)).interestCentavos).toBe(0);
      expect(repaymentSchedule(terms(5_000, 1, 1)).interestCentavos).toBe(1);
      expect(repaymentSchedule(terms(5_001, 1, 1)).interestCentavos).toBe(1);
      expect(repaymentSchedule(terms(14_999, 1, 1)).interestCentavos).toBe(1);
      expect(repaymentSchedule(terms(15_000, 1, 1)).interestCentavos).toBe(2);
    });

    it('a rate of zero gives no interest: 12 instalments of ₱1,000.00, all principal', () => {
      const schedule = repaymentSchedule(terms(1_200_000, 12, 0));

      expect(schedule.interestCentavos).toBe(0);
      expect(schedule.totalRepayableCentavos).toBe(1_200_000);
      expect(amounts(schedule)).toEqual(
        Array.from({ length: 12 }, () => [100_000, 0, 100_000]),
      );
    });

    it('a principal smaller than the tenor puts all of it in the last instalment', () => {
      const schedule = repaymentSchedule(terms(5, 10, 100));

      expect(amounts(schedule).slice(0, 9)).toEqual(
        Array.from({ length: 9 }, () => [0, 0, 0]),
      );
      expect(amounts(schedule)[9]).toEqual([5, 1, 6]);
    });

    it('a single instalment is the whole loan', () => {
      const schedule = repaymentSchedule(terms(15_000_000, 1, 120));

      expect(amounts(schedule)).toEqual([[15_000_000, 180_000, 15_180_000]]);
    });

    const AMOUNTS = [
      2_000_000, 2_000_200, 9_999_999, 12_000_000, 15_000_000, 33_333_333,
      50_000_000,
    ];
    const TENORS = [6, 7, 12, 24, 35, 36];
    const RATES = [120, 140, 160];
    const grid = AMOUNTS.flatMap((amount) =>
      TENORS.flatMap((tenor) =>
        RATES.map((rate): [number, number, number] => [amount, tenor, rate]),
      ),
    );

    it('every schedule reconciles, to the centavo, across 126 combinations', () => {
      expect(grid).toHaveLength(126);
      for (const [amount, tenor, rate] of grid) {
        const schedule = repaymentSchedule(terms(amount, tenor, rate));
        const each = schedule.instalments;
        const label = `${amount} over ${tenor} at ${rate}`;

        expect([label, each.length]).toEqual([label, tenor]);
        expect([label, sum(each.map((one) => one.principalCentavos))]).toEqual([
          label,
          amount,
        ]);
        expect([label, sum(each.map((one) => one.interestCentavos))]).toEqual([
          label,
          schedule.interestCentavos,
        ]);
        expect([label, sum(each.map((one) => one.amountCentavos))]).toEqual([
          label,
          amount + schedule.interestCentavos,
        ]);
        expect([label, schedule.totalRepayableCentavos]).toEqual([
          label,
          amount + schedule.interestCentavos,
        ]);
        for (const one of each) {
          expect(one.amountCentavos).toBe(
            one.principalCentavos + one.interestCentavos,
          );
          for (const value of [
            one.principalCentavos,
            one.interestCentavos,
            one.amountCentavos,
          ]) {
            expect(Number.isSafeInteger(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
          }
        }
        // The last instalment differs from the others by less than the
        // tenor on each part (ADR-001 R4).
        const last = each[each.length - 1];
        expect(last.principalCentavos - each[0].principalCentavos).toBeLessThan(
          tenor,
        );
        expect(last.interestCentavos - each[0].interestCentavos).toBeLessThan(
          tenor,
        );
      }
    });

    it('gives the interest the formula gives, checked with whole-number arithmetic that shares nothing with it', () => {
      for (const [amount, tenor, rate] of grid) {
        // Half up, in BigInt: add half the divisor, then divide and drop
        // the rest.
        const expected = Number(
          (BigInt(amount) * BigInt(rate) * BigInt(tenor) + 5_000n) / 10_000n,
        );
        expect([
          amount,
          tenor,
          rate,
          repaymentSchedule(terms(amount, tenor, rate)).interestCentavos,
        ]).toEqual([amount, tenor, rate, expected]);
      }
    });
  });

  describe('instalments fall due monthly from the day the account was opened', () => {
    it('a loan booked on the first of a month: the first on 2027-01-01, the last on 2028-12-01', () => {
      const dates = dueDates(
        repaymentSchedule(terms(15_000_000, 24, 120, '2026-12-01')),
      );

      expect(dates[0]).toBe('2027-01-01');
      expect(dates[23]).toBe('2028-12-01');
      expect(dates).toHaveLength(24);
    });

    it('a loan booked on the 31st: a shorter month uses its last day, and the 31st comes back', () => {
      expect(
        dueDates(repaymentSchedule(terms(15_000_000, 6, 120, '2027-01-31'))),
      ).toEqual([
        '2027-02-28',
        '2027-03-31',
        '2027-04-30',
        '2027-05-31',
        '2027-06-30',
        '2027-07-31',
      ]);
    });

    it('a schedule that crosses a leap February', () => {
      const fromThe30th = dueDates(
        repaymentSchedule(terms(15_000_000, 14, 120, '2026-12-30')),
      );
      const fromLeapDay = dueDates(
        repaymentSchedule(terms(15_000_000, 12, 120, '2028-02-29')),
      );

      expect(fromThe30th[1]).toBe('2027-02-28');
      expect(fromThe30th[2]).toBe('2027-03-30');
      expect(fromThe30th[13]).toBe('2028-02-29');
      expect(fromLeapDay[0]).toBe('2028-03-29');
      expect(fromLeapDay[11]).toBe('2029-02-28');
    });

    it('the thirteenth instalment of a loan opened on 31 January 2027 falls on 29 February 2028', () => {
      expect(
        dueDates(
          repaymentSchedule(terms(15_000_000, 13, 120, '2027-01-31')),
        )[12],
      ).toBe('2028-02-29');
    });

    it('a year that divides by 100 and not by 400 has no 29 February', () => {
      expect(
        dueDates(repaymentSchedule(terms(15_000_000, 1, 120, '2100-01-31'))),
      ).toEqual(['2100-02-28']);
    });

    it('due dates always rise, and the first is after the opening date', () => {
      for (const openingDate of ['2026-12-01', '2027-01-31', '2028-02-29']) {
        const dates = dueDates(
          repaymentSchedule(terms(15_000_000, 36, 120, openingDate)),
        );
        expect(dates[0] > openingDate).toBe(true);
        expect([...dates].sort()).toEqual(dates);
        expect(new Set(dates).size).toBe(36);
      }
    });

    it('the longest loan from the latest opening date still has four-digit years', () => {
      const dates = dueDates(
        repaymentSchedule(terms(15_000_000, 600, 120, '2199-12-31')),
      );

      expect(dates[599]).toBe('2249-12-31');
    });
  });

  describe('the core refuses terms it cannot open an account for', () => {
    /** The largest whole number JavaScript holds exactly. */
    const LARGEST = 9_007_199_254_740_991;

    it.each<[string, LoanTerms]>([
      ['a tenor of zero', terms(15_000_000, 0, 120)],
      ['a tenor of 601 months', terms(15_000_000, 601, 120)],
      ['a tenor that is not whole', terms(15_000_000, 24.5, 120)],
      ['a principal of zero', terms(0, 24, 120)],
      ['a principal below zero', terms(-1, 24, 120)],
      ['a principal of 1000.5 centavos', terms(1000.5, 24, 120)],
      ['a rate of -1', terms(15_000_000, 24, -1)],
      ['a rate of 1.5', terms(15_000_000, 24, 1.5)],
      ['the opening date 2027-02-30', terms(15_000_000, 24, 120, '2027-02-30')],
      [
        'the opening date 2027-02-29, in a year that is not a leap year',
        terms(15_000_000, 24, 120, '2027-02-29'),
      ],
      [
        'the opening date 1 December 2026',
        terms(15_000_000, 24, 120, '1 December 2026'),
      ],
      ['the opening date 2200-01-01', terms(15_000_000, 24, 120, '2200-01-01')],
      ['the opening date 1899-12-31', terms(15_000_000, 24, 120, '1899-12-31')],
      ['the opening date 2026-13-01', terms(15_000_000, 24, 120, '2026-13-01')],
      [
        'terms whose interest cannot be calculated exactly',
        terms(LARGEST, 2, 120),
      ],
      [
        'terms whose total to repay cannot be held exactly',
        terms(LARGEST, 1, 1),
      ],
      [
        // 4503599627370496 x 2 x 1 is 9007199254740992: one more than the limit.
        'terms whose product is one more than the largest exact number',
        terms(4_503_599_627_370_496, 1, 2),
      ],
      [
        // The product fits; the interest of 900719925474 on top of the
        // principal does not, by far.
        'terms whose product fits and whose total is far over the largest exact number',
        terms(LARGEST - 1, 1, 1),
      ],
      [
        // 9006298624878504 at 1 basis point for a month: the product fits,
        // the interest is 900629862488 (900629862487.8504 rounded up), and
        // the total is 9007199254740992: one more than the limit.
        'terms whose total is one more than the largest exact number',
        terms(9_006_298_624_878_504, 1, 1),
      ],
      [
        'a principal that is not a number held exactly, at a rate of zero',
        terms(100_000_000_000_000_000_000, 12, 0),
      ],
      ['a principal that is not a number', terms(Number.NaN, 24, 120)],
    ])('refuses %s', (_label, refused) => {
      expect(() => assertTerms(refused)).toThrow(TermsRefusedError);
      expect(() => repaymentSchedule(refused)).toThrow(TermsRefusedError);
    });

    it.each<[string, LoanTerms]>([
      ['a tenor of 1', terms(15_000_000, 1, 120)],
      ['a tenor of 600', terms(15_000_000, 600, 120)],
      ['a principal of one centavo', terms(1, 24, 120)],
      ['a rate of zero', terms(15_000_000, 24, 0)],
      ['the opening date 2027-02-28', terms(15_000_000, 24, 120, '2027-02-28')],
      ['the opening date 2028-02-29', terms(15_000_000, 24, 120, '2028-02-29')],
      ['the opening date 2199-12-31', terms(15_000_000, 24, 120, '2199-12-31')],
      ['the opening date 1900-01-01', terms(15_000_000, 24, 120, '1900-01-01')],
      [
        // 1416003655831 x 6361 x 1 is 9007199254740991 exactly.
        'terms whose product is exactly the largest exact number',
        terms(1_416_003_655_831, 1, 6_361),
      ],
      [
        // One centavo less of principal than the terms refused above: the
        // same interest, and a total of 9007199254740991 exactly.
        'terms whose total is exactly the largest exact number',
        terms(9_006_298_624_878_503, 1, 1),
      ],
      [
        'the largest principal there is, at a rate of zero',
        terms(LARGEST, 1, 0),
      ],
    ])('accepts %s, just inside the limit', (_label, accepted) => {
      const schedule = repaymentSchedule(accepted);

      expect(schedule.instalments).toHaveLength(accepted.tenorMonths);
      expect(Number.isSafeInteger(schedule.totalRepayableCentavos)).toBe(true);
      expect(sum(schedule.instalments.map((each) => each.amountCentavos))).toBe(
        schedule.totalRepayableCentavos,
      );
    });

    it('calculates the largest product exactly: 900719925474.0991 rounds down', () => {
      const schedule = repaymentSchedule(terms(1_416_003_655_831, 1, 6_361));

      expect(schedule.interestCentavos).toBe(900_719_925_474);
      expect(schedule.totalRepayableCentavos).toBe(2_316_723_581_305);
    });

    it('calculates the largest total exactly: 900629862487.8503 rounds up, and the total is the largest exact number', () => {
      const schedule = repaymentSchedule(terms(9_006_298_624_878_503, 1, 1));

      expect(schedule.interestCentavos).toBe(900_629_862_488);
      expect(schedule.totalRepayableCentavos).toBe(LARGEST);
      expect(schedule.instalments).toEqual([
        {
          number: 1,
          dueDate: expect.any(String) as string,
          principalCentavos: 9_006_298_624_878_503,
          interestCentavos: 900_629_862_488,
          amountCentavos: LARGEST,
        },
      ]);
    });
  });

  it('is the only code that holds the formula, and divides no number by a number', () => {
    const source = readFileSync(
      join(__dirname, 'repayment-schedule.ts'),
      'utf8',
    )
      // Comments describe the formula in words, and the path of an import
      // has a stroke in it; only code is checked.
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')
      .replace(/'[^'\n]*'/g, "''")
      .replace(/`[^`]*`/g, '``');

    expect(source).not.toMatch(/\//);
    expect(source).not.toMatch(/Math\.(floor|round|ceil|trunc)/);
    expect(source).toContain('Decimal.ROUND_HALF_UP');
    expect(source).not.toMatch(/Decimal\.(set|config)\(/);
    // Its Decimal is its own, with its settings fixed in this file, and
    // every setting not named there is the library's own.
    expect(source).toMatch(/Decimal\.clone\(\{\s*precision: 20,/);
    expect(source).toMatch(/Decimal\.clone\(\{[^}]*\bdefaults: true,/);
    expect(source).not.toMatch(/new Decimal\(/);
  });

  it('is not changed by what the rest of the process does to decimal.js', () => {
    // Another module lowering the library's own precision must not touch
    // this calculation, which keeps a Decimal of its own.
    const before = { precision: Shared.precision, rounding: Shared.rounding };
    Shared.set({ precision: 5, rounding: Shared.ROUND_DOWN });
    try {
      expect(
        repaymentSchedule(terms(1_416_003_655_831, 1, 6_361)).interestCentavos,
      ).toBe(900_719_925_474);
      expect(repaymentSchedule(terms(25, 5, 120)).interestCentavos).toBe(2);
      expect(
        repaymentSchedule(terms(12_000_000, 36, 160)).instalments[0]
          .principalCentavos,
      ).toBe(333_333);
    } finally {
      Shared.set(before);
    }
  });

  it('takes no setting from the shared decimal.js, not even one changed before this file was loaded', () => {
    jest.isolateModules(() => {
      // A copy of the library for this test alone, changed before the
      // schedule's file is loaded against it. With a largest exponent of 3,
      // an amount of 15000000 is Infinity.
      const library = jest.requireActual<DecimalLibrary>('decimal.js');
      library.Decimal.set({
        precision: 5,
        rounding: library.Decimal.ROUND_DOWN,
        maxE: 3,
        minE: -3,
      });
      expect(new library.Decimal(15_000_000).isFinite()).toBe(false);

      const loadedAfter = jest.requireActual<ScheduleFile>(
        './repayment-schedule',
      );

      expect(
        loadedAfter.repaymentSchedule(terms(15_000_000, 24, 120)),
      ).toMatchObject({
        interestCentavos: 4_320_000,
        totalRepayableCentavos: 19_320_000,
      });
      expect(
        loadedAfter.repaymentSchedule(terms(1_416_003_655_831, 1, 6_361))
          .interestCentavos,
      ).toBe(900_719_925_474);
    });
  });
});
