import type {
  BureauReport,
  FraudCheckResult,
  ScreeningResult,
} from '@whitebank/contracts';
import { decideV1, V1 } from './policy-v1';
import {
  decideV2,
  incomeIsAbove,
  REASON_CODES_V2,
  REASONS_V2,
  V2,
} from './policy-v2';
import type {
  DecisionInputs,
  DecisionResult,
  IncomeOnFile,
  RuleId,
} from './policy.types';
import { REASONS } from './reason-codes';

/**
 * Policy v2: v1 with a fraud flag and an income mismatch as referral
 * triggers.
 *
 * Spec: openspec/changes/add-borrower-journey/specs/credit-decision.
 */

const provider = (name: string) => ({
  provider: name,
  mode: 'simulated' as const,
});
const fullFile = (overrides: Partial<BureauReport> = {}): BureauReport => ({
  provider: provider('test-bureau'),
  fileDepth: 'FULL',
  bureauScore: 748,
  tradeLines: 6,
  missedPaymentLast12Months: false,
  existingDefault: false,
  ...overrides,
});
const thinFile = (): BureauReport =>
  fullFile({ fileDepth: 'THIN', bureauScore: null, tradeLines: 1 });
const cleared = (
  overrides: Partial<ScreeningResult> = {},
): ScreeningResult => ({
  provider: provider('test-screening'),
  identityVerified: true,
  sanctionsMatch: false,
  ...overrides,
});
const fraudAnswer = (flagged: boolean): FraudCheckResult => ({
  provider: provider('test-fraud-check'),
  flagged,
});
const onFile = (monthlyIncomeCentavos: number): IncomeOnFile => ({
  provider: provider('test-customer-profile'),
  monthlyIncomeCentavos,
});

interface Changes {
  decisionDate?: string;
  dateOfBirth?: string;
  employedSince?: string;
  amount?: number;
  tenor?: number;
  income?: number;
  obligations?: number;
  limit?: number;
  bureau?: BureauReport | 'UNAVAILABLE';
  screening?: ScreeningResult | 'UNAVAILABLE';
  /** True for a flag. Clear when not given. */
  fraud?: boolean | 'UNAVAILABLE';
  /** The income on file. The declared income when not given. */
  incomeOnFile?: number | 'UNAVAILABLE';
}

const ask = <T>(value: T | 'UNAVAILABLE') =>
  value === 'UNAVAILABLE'
    ? ({ status: 'UNAVAILABLE', reason: 'OUTAGE' } as const)
    : ({ status: 'ANSWERED', answer: value } as const);

/**
 * Maria Santos on 1 December 2026: aged 31, seven years with the employer,
 * debt at 15% of income, a full file with a bureau score of 748: 742, grade
 * A. The fraud check is clear and the income on file is the declared one,
 * unless a test says otherwise. Each test changes only what it is about.
 */
function inputs(changes: Changes = {}): DecisionInputs {
  const income = changes.income ?? 7_800_000;
  return {
    decisionDate: changes.decisionDate ?? '2026-12-01',
    application: {
      requestedAmountCentavos: changes.amount ?? 15_000_000,
      requestedTenorMonths: changes.tenor ?? 24,
      declaredMonthlyIncomeCentavos: income,
      monthlyObligationsCentavos: changes.obligations ?? 1_200_000,
    },
    applicant: {
      reference: 'APL-0001',
      dateOfBirth: changes.dateOfBirth ?? '1995-03-14',
      employedSince: changes.employedSince ?? '2019-06-01',
    },
    product: {
      code: 'PL',
      autoApprovalLimitCentavos: changes.limit ?? 30_000_000,
      monthlyRateBpByGrade: { A: 120, B: 140, C: 160 },
    },
    screening: ask(changes.screening ?? cleared()),
    bureau: ask(changes.bureau ?? fullFile()),
    fraud:
      changes.fraud === 'UNAVAILABLE'
        ? ask<FraudCheckResult>('UNAVAILABLE')
        : ask(fraudAnswer(changes.fraud ?? false)),
    incomeOnFile:
      changes.incomeOnFile === 'UNAVAILABLE'
        ? ask<IncomeOnFile>('UNAVAILABLE')
        : ask(onFile(changes.incomeOnFile ?? income)),
  };
}

/** The same inputs without one, or both, of what only v2 is given. */
function without(
  given: DecisionInputs,
  ...names: ('fraud' | 'incomeOnFile')[]
): DecisionInputs {
  const copy = { ...given };
  for (const name of names) delete copy[name];
  return copy;
}

const codes = (result: DecisionResult) =>
  result.reasons.map((reason) => reason.code);
const rule = (result: DecisionResult, id: RuleId) =>
  result.rules.find((one) => one.id === id);

describe('policy v2', () => {
  it('approves Maria Santos as v1 does, and lists the two new rules as not triggered', () => {
    const result = decideV2(inputs());

    expect(result).toMatchObject({
      policyVersion: 'v2',
      outcome: 'APPROVE',
      complete: true,
      score: 742,
      grade: 'A',
      reasons: [],
      recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
      pricing: { grade: 'A', monthlyRateBp: 120 },
    });
    expect(rule(result, 'FRAUD_FLAG')).toEqual({
      id: 'FRAUD_FLAG',
      kind: 'TRIGGER',
      name: 'No flag from the fraud check',
      result: 'NOT_TRIGGERED',
      value: 'Clear',
    });
    expect(rule(result, 'INCOME_MISMATCH')).toEqual({
      id: 'INCOME_MISMATCH',
      kind: 'TRIGGER',
      name: 'Declared income at most 10% above the income on file',
      result: 'NOT_TRIGGERED',
      value: '₱78,000.00 declared against ₱78,000.00 on file',
    });
  });

  it('lists its rules in order: the four knockouts, then the six triggers', () => {
    expect(decideV2(inputs()).rules.map((one) => one.id)).toEqual([
      'AGE',
      'SANCTIONS',
      'EXISTING_DEFAULT',
      'DEBT_CAP',
      'IDENTITY',
      'FRAUD_FLAG',
      'THIN_FILE',
      'DEBT_REFERRAL',
      'INCOME_MISMATCH',
      'AMOUNT_LIMIT',
    ]);
  });

  it('is pure: the same inputs give the same result, and the inputs are not changed', () => {
    const given = inputs({ fraud: true });
    const before = JSON.stringify(given);

    expect(decideV2(given)).toEqual(decideV2(given));
    expect(JSON.stringify(given)).toBe(before);
  });

  it('refuses to decide without the fraud check and the income on file among its inputs', () => {
    expect(() => decideV2(without(inputs(), 'fraud'))).toThrow(
      /Policy v2 needs/,
    );
    expect(() => decideV2(without(inputs(), 'incomeOnFile'))).toThrow(
      /Policy v2 needs/,
    );
  });
});

describe('a fraud flag refers', () => {
  it('a flagged applicant who would be approved is referred, with the score, the terms and one code', () => {
    const result = decideV2(inputs({ fraud: true }));

    expect(result).toMatchObject({
      outcome: 'REFER',
      complete: true,
      score: 742,
      grade: 'A',
      recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
    });
    expect(codes(result)).toEqual(['R-FRAUD-FLAG']);
    expect(rule(result, 'FRAUD_FLAG')).toMatchObject({
      result: 'TRIGGERED',
      value: 'Flagged',
    });
  });

  it('a flag never declines, and puts no cap on the recommended amount', () => {
    const result = decideV2(inputs({ fraud: true, amount: 29_000_000 }));

    expect(result.outcome).toBe('REFER');
    expect(result.recommendedTerms?.amountCentavos).toBe(29_000_000);
  });

  it('a flag neither softens nor hardens a knockout: Ramon Cruz is declined for sanctions alone', () => {
    const result = decideV2(
      inputs({ fraud: true, screening: cleared({ sanctionsMatch: true }) }),
    );

    expect(result.outcome).toBe('DECLINE');
    expect(codes(result)).toEqual(['K-SANCTIONS']);
    expect(rule(result, 'FRAUD_FLAG')?.result).toBe('NOT_EVALUATED');
  });

  it('a flag does not change a decline on score', () => {
    // 350 + 80 + 15 + 0 - 70 = 375.
    const weak = {
      bureau: fullFile({ bureauScore: 500, missedPaymentLast12Months: true }),
      obligations: 3_500_000,
      employedSince: '2026-06-01',
    };
    const result = decideV2(inputs({ ...weak, fraud: true }));

    expect(result.outcome).toBe('DECLINE');
    expect(codes(result)).toEqual(['D-SCORE']);
  });
});

describe('a declared income well above the income on file refers', () => {
  it.each([
    ['equal to the income on file', 7_800_000, false],
    ['lower than the income on file', 7_000_000, false],
    ['one centavo above it', 7_800_001, false],
    ['exactly 10% above it', 8_580_000, false],
    ['one centavo more than 10% above it', 8_580_001, true],
    ['twice the income on file', 15_600_000, true],
  ])('a declared income %s: mismatch %s', (_name, declared, mismatch) => {
    const result = decideV2(
      inputs({ income: declared, incomeOnFile: 7_800_000 }),
    );

    expect(rule(result, 'INCOME_MISMATCH')?.result).toBe(
      mismatch ? 'TRIGGERED' : 'NOT_TRIGGERED',
    );
    expect(result.outcome).toBe(mismatch ? 'REFER' : 'APPROVE');
    expect(codes(result)).toEqual(mismatch ? ['R-INCOME-MISMATCH'] : []);
  });

  it('states both incomes on the rule, and keeps the score and the terms', () => {
    const result = decideV2(
      inputs({ income: 8_580_001, incomeOnFile: 7_800_000 }),
    );

    expect(result).toMatchObject({
      outcome: 'REFER',
      score: 742,
      grade: 'A',
      recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
    });
    expect(rule(result, 'INCOME_MISMATCH')?.value).toBe(
      '₱85,800.01 declared against ₱78,000.00 on file',
    );
  });

  it('is decided on whole centavos, with no rounding at the line', () => {
    expect(incomeIsAbove(110, 100, 10)).toBe(false);
    expect(incomeIsAbove(111, 100, 10)).toBe(true);
    // 10% above 33 centavos is 36.3: 36 is not above it, 37 is.
    expect(incomeIsAbove(36, 33, 10)).toBe(false);
    expect(incomeIsAbove(37, 33, 10)).toBe(true);
    // Amounts far beyond what a number multiplies exactly.
    expect(incomeIsAbove(110_000_000_000_000, 100_000_000_000_000, 10)).toBe(
      false,
    );
    expect(incomeIsAbove(110_000_000_000_001, 100_000_000_000_000, 10)).toBe(
      true,
    );
  });

  it('a mismatch does not change a decline on score', () => {
    const result = decideV2(
      inputs({
        bureau: fullFile({ bureauScore: 500, missedPaymentLast12Months: true }),
        obligations: 3_500_000,
        employedSince: '2026-06-01',
        incomeOnFile: 3_900_000,
      }),
    );

    expect(result.outcome).toBe('DECLINE');
    expect(codes(result)).toEqual(['D-SCORE']);
  });
});

describe('a fraud check or a profile service that does not answer refers', () => {
  it('no fraud answer: referred without a score, with that code alone, and the record is incomplete', () => {
    const result = decideV2(inputs({ fraud: 'UNAVAILABLE' }));

    expect(result).toMatchObject({
      outcome: 'REFER',
      complete: false,
      score: null,
      grade: null,
      scoreParts: [],
      recommendedTerms: null,
      pricing: null,
    });
    expect(codes(result)).toEqual(['R-FRAUD-UNAVAILABLE']);
  });

  it('no income on file: referred the same way, with its own code', () => {
    const result = decideV2(inputs({ incomeOnFile: 'UNAVAILABLE' }));

    expect(result).toMatchObject({
      outcome: 'REFER',
      complete: false,
      score: null,
    });
    expect(codes(result)).toEqual(['R-PROFILE-UNAVAILABLE']);
  });

  it('claims nothing else: every trigger is not evaluated', () => {
    const result = decideV2(
      inputs({ fraud: 'UNAVAILABLE', amount: 40_000_000 }),
    );

    for (const one of result.rules.filter((each) => each.kind === 'TRIGGER')) {
      expect([one.id, one.result, one.value]).toEqual([
        one.id,
        'NOT_EVALUATED',
        null,
      ]);
    }
    expect(codes(result)).toEqual(['R-FRAUD-UNAVAILABLE']);
  });

  it('a knockout still declines while a service is silent, with its own code alone', () => {
    const result = decideV2(
      inputs({
        fraud: 'UNAVAILABLE',
        incomeOnFile: 'UNAVAILABLE',
        screening: cleared({ sanctionsMatch: true }),
      }),
    );

    expect(result.outcome).toBe('DECLINE');
    expect(result.complete).toBe(false);
    expect(codes(result)).toEqual(['K-SANCTIONS']);
  });

  it('every service down at once: four codes, in order, and no score', () => {
    const result = decideV2(
      inputs({
        bureau: 'UNAVAILABLE',
        screening: 'UNAVAILABLE',
        fraud: 'UNAVAILABLE',
        incomeOnFile: 'UNAVAILABLE',
      }),
    );

    expect(result).toMatchObject({
      outcome: 'REFER',
      complete: false,
      score: null,
    });
    expect(codes(result)).toEqual([
      'R-BUREAU-UNAVAILABLE',
      'R-SCREENING-UNAVAILABLE',
      'R-FRAUD-UNAVAILABLE',
      'R-PROFILE-UNAVAILABLE',
    ]);
  });

  it('never approves and never declines for a missing answer alone, whatever else is true', () => {
    const silent: Changes[] = [
      { fraud: 'UNAVAILABLE' },
      { incomeOnFile: 'UNAVAILABLE' },
      { fraud: 'UNAVAILABLE', incomeOnFile: 'UNAVAILABLE' },
    ];
    const others: Changes[] = [
      {},
      { amount: 50_000_000 },
      { bureau: thinFile() },
      {
        bureau: fullFile({ bureauScore: 500, missedPaymentLast12Months: true }),
      },
      { obligations: 3_500_000 },
    ];
    for (const missing of silent) {
      for (const other of others) {
        const result = decideV2(inputs({ ...other, ...missing }));
        expect([missing, other, result.outcome]).toEqual([
          missing,
          other,
          'REFER',
        ]);
      }
    }
  });
});

describe('reason codes of version 2', () => {
  it('adds four codes, each with its sentence', () => {
    expect(REASONS_V2['R-FRAUD-UNAVAILABLE']).toBe(
      'The fraud check did not answer.',
    );
    expect(REASONS_V2['R-PROFILE-UNAVAILABLE']).toBe(
      'The customer profile service did not answer.',
    );
    expect(REASONS_V2['R-FRAUD-FLAG']).toBe('The fraud check raised a flag.');
    expect(REASONS_V2['R-INCOME-MISMATCH']).toBe(
      'Declared income is more than 10% above the income on file.',
    );
    expect(REASON_CODES_V2).toHaveLength(16);
  });

  it('keeps every code and sentence of version 1, which is itself unchanged', () => {
    for (const [code, sentence] of Object.entries(REASONS)) {
      expect([code, REASONS_V2[code as keyof typeof REASONS]]).toEqual([
        code,
        sentence,
      ]);
    }
    expect(Object.keys(REASONS)).toHaveLength(12);
  });

  it('lists them in order: knockouts, the score, services that did not answer, triggers, the band', () => {
    expect(REASON_CODES_V2).toEqual([
      'K-AGE',
      'K-SANCTIONS',
      'K-DEFAULT',
      'K-DTI',
      'D-SCORE',
      'R-BUREAU-UNAVAILABLE',
      'R-SCREENING-UNAVAILABLE',
      'R-FRAUD-UNAVAILABLE',
      'R-PROFILE-UNAVAILABLE',
      'R-IDENTITY-UNVERIFIED',
      'R-FRAUD-FLAG',
      'R-THIN-FILE',
      'R-DTI',
      'R-INCOME-MISMATCH',
      'R-AMOUNT',
      'R-SCORE-BAND',
    ]);
  });

  it('every trigger at once: six codes in that order', () => {
    const result = decideV2(
      inputs({
        screening: cleared({ identityVerified: false }),
        fraud: true,
        bureau: thinFile(),
        // 45% of the declared income; with a thin file the score is 652.
        obligations: 3_510_000,
        incomeOnFile: 3_900_000,
        amount: 40_000_000,
        employedSince: '2010-06-01',
      }),
    );

    expect(result.outcome).toBe('REFER');
    expect(codes(result).filter((code) => code !== 'R-SCORE-BAND')).toEqual([
      'R-IDENTITY-UNVERIFIED',
      'R-FRAUD-FLAG',
      'R-THIN-FILE',
      'R-DTI',
      'R-INCOME-MISMATCH',
      'R-AMOUNT',
    ]);
    // Whatever a decision lists is in the order of the table.
    const places = codes(result).map((code) =>
      REASON_CODES_V2.indexOf(code as never),
    );
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });
});

/**
 * What "v2 decides exactly as v1 does" means, tested in two ways, because
 * v1 is not edited and v2 does not import it: nothing but these tests
 * holds the two files together.
 *
 * First, the numbers. Every number of v1 is in v2, equal, and v2 has one
 * number of its own.
 *
 * Second, the logic. Over every combination below, with a clear fraud
 * answer and an income on file equal to the declared one, v2's result is
 * v1's but for the version and the two extra rules, which are never
 * triggered. The values sit on v1's lines and one step to each side of
 * them: the ages 21 and 65; debt at 20%, 30%, 40% and 50% of income; the
 * bureau scores 620, 660, 700 and 740; the automatic approval limit; the
 * ten-year cap on years with the employer.
 */
describe('with nothing for its two rules to find, v2 decides exactly as v1 does', () => {
  it('has every number of v1, equal, and one number of its own', () => {
    const { version: v2, incomeMismatchPercent, ...sharedByV2 } = V2;
    const { version: v1, ...allOfV1 } = V1;

    expect(sharedByV2).toEqual(allOfV1);
    expect([v1, v2, incomeMismatchPercent]).toEqual(['v1', 'v2', 10]);
  });

  // On 1 December 2026: aged 31; 20 and exactly 21; exactly 65 and 66.
  const dates = [
    '1995-03-14',
    '2005-12-02',
    '2005-12-01',
    '1961-12-01',
    '1960-12-01',
  ];
  // With the employer for seven years, none, one, nine, exactly ten, more.
  const employed = [
    '2019-06-01',
    '2026-06-01',
    '2025-12-01',
    '2017-12-01',
    '2016-12-01',
    '2010-01-01',
  ];
  // Below the automatic limit, on it, one centavo over it, and well over.
  const amounts = [15_000_000, 30_000_000, 30_000_001, 50_000_000];
  // Of an income of ₱78,000.00: none; 15%; then each line of the scorecard
  // and of the rules, with one centavo below and on it, or on it and one
  // centavo above: 20%, 30%, 40%, 50%.
  const obligations = [
    0, 1_200_000, 1_559_999, 1_560_000, 2_339_999, 2_340_000, 3_119_999,
    3_120_000, 3_120_001, 3_900_000, 3_900_001,
  ];
  const bureaus: (BureauReport | 'UNAVAILABLE')[] = [
    ...[748, 740, 739, 700, 699, 660, 659, 620, 619, 500].map((bureauScore) =>
      fullFile({ bureauScore }),
    ),
    fullFile({ bureauScore: 640, missedPaymentLast12Months: true }),
    fullFile({ existingDefault: true }),
    thinFile(),
    'UNAVAILABLE',
  ];
  const screenings: (ScreeningResult | 'UNAVAILABLE')[] = [
    cleared(),
    cleared({ identityVerified: false }),
    cleared({ sanctionsMatch: true }),
    'UNAVAILABLE',
  ];
  const cases: Changes[] = [];
  for (const dateOfBirth of dates)
    for (const employedSince of employed)
      for (const amount of amounts)
        for (const obligation of obligations)
          for (const bureau of bureaus)
            for (const screening of screenings)
              cases.push({
                dateOfBirth,
                employedSince,
                amount,
                obligations: obligation,
                bureau,
                screening,
              });

  const NEW_RULES: RuleId[] = ['FRAUD_FLAG', 'INCOME_MISMATCH'];

  it(`over ${cases.length} combinations, on v1's lines and to each side of them`, () => {
    expect(cases.length).toBe(73_920);
    const outcomes = new Set<string>();
    const grades = new Set<string | null>();
    const scores = new Set<number>();
    const points = new Map<string, Set<number>>();
    for (const changes of cases) {
      const given = inputs(changes);
      const v1 = decideV1(without(given, 'fraud', 'incomeOnFile'));
      const v2 = decideV2(given);
      outcomes.add(v1.outcome);
      grades.add(v1.grade);
      if (v1.score !== null) scores.add(v1.score);
      for (const part of v1.scoreParts) {
        points.set(
          part.part,
          (points.get(part.part) ?? new Set()).add(part.points),
        );
      }

      expect({
        ...v2,
        policyVersion: v1.policyVersion,
        rules: v2.rules.filter((one) => !NEW_RULES.includes(one.id)),
      }).toEqual(v1);
      for (const added of v2.rules.filter((one) =>
        NEW_RULES.includes(one.id),
      )) {
        expect(['NOT_TRIGGERED', 'NOT_EVALUATED']).toContain(added.result);
      }
    }

    // The combinations reach what they are meant to, or the comparison
    // proves little: every outcome, every grade, every line of points the
    // scorecard has, and the two score lines a score can sit on exactly
    // (no combination of the scorecard's points gives exactly 740 or 560).
    expect([...outcomes].sort()).toEqual(['APPROVE', 'DECLINE', 'REFER']);
    expect([...grades].filter(Boolean).sort()).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
    ]);
    const reached = (part: string) =>
      [...(points.get(part) ?? [])].sort((a, b) => a - b);
    expect(reached('BUREAU_FILE')).toEqual([80, 130, 145, 170, 205, 235]);
    expect(reached('DEBT_TO_INCOME')).toEqual([15, 45, 70, 87]);
    expect(reached('YEARS_WITH_EMPLOYER')).toEqual([0, 10, 70, 90, 100]);
    expect(reached('MISSED_PAYMENT')).toEqual([-70, 0]);
    for (const line of [V1.approveFrom, V1.referFrom]) {
      expect([line, scores.has(line), scores.has(line - 10)]).toEqual([
        line,
        true,
        true,
      ]);
    }
  });

  /**
   * The grid above holds the tenor and the income still and asks for no
   * amount at or under the cap a thin file puts on the recommendation.
   * This one moves those three: amounts under the cap, on it and one
   * centavo over; the shortest and the longest tenor beside the usual one;
   * a small and a large income, each with obligations at 0%, 30%, one
   * centavo over 40% and one over 50% of it.
   */
  it('and over 5,184 more, with other tenors, other incomes and amounts around the thin-file cap', () => {
    const smallAmounts = [
      5_000_000,
      V1.thinFileRecommendedCapCentavos,
      V1.thinFileRecommendedCapCentavos + 1,
      15_000_000,
    ];
    const tenors = [12, 24, 36];
    const incomes = [3_000_000, 7_800_000, 20_000_000];
    // Of whichever income: none, 30%, one centavo over 40%, one over 50%.
    const shares = (income: number) => [
      0,
      (income * 30) / 100,
      (income * 40) / 100 + 1,
      (income * 50) / 100 + 1,
    ];
    const more: Changes[] = [];
    for (const amount of smallAmounts)
      for (const tenor of tenors)
        for (const income of incomes)
          for (const obligation of shares(income))
            for (const bureau of [
              fullFile(),
              fullFile({ bureauScore: 640 }),
              fullFile({ bureauScore: 640, missedPaymentLast12Months: true }),
              thinFile(),
              fullFile({ existingDefault: true }),
              'UNAVAILABLE' as const,
            ])
              for (const screening of [
                cleared(),
                cleared({ sanctionsMatch: true }),
                'UNAVAILABLE' as const,
              ])
                for (const employedSince of ['2019-06-01', '2026-06-01'])
                  more.push({
                    amount,
                    tenor,
                    income,
                    obligations: obligation,
                    bureau,
                    screening,
                    employedSince,
                  });
    // 4 amounts x 3 tenors x 3 incomes x 4 shares x 6 files x 3 screenings x 2.
    expect(more.length).toBe(5_184);

    const recommended = new Set<number>();
    const tenorsSeen = new Set<number>();
    const outcomes = new Set<string>();
    for (const changes of more) {
      const given = inputs(changes);
      const v1 = decideV1(without(given, 'fraud', 'incomeOnFile'));
      const v2 = decideV2(given);
      outcomes.add(v1.outcome);
      if (v1.recommendedTerms) {
        recommended.add(v1.recommendedTerms.amountCentavos);
        tenorsSeen.add(v1.recommendedTerms.tenorMonths);
      }

      expect({
        ...v2,
        policyVersion: v1.policyVersion,
        rules: v2.rules.filter((one) => !NEW_RULES.includes(one.id)),
      }).toEqual(v1);
    }

    // It reaches what it is for: a recommendation left as asked under the
    // cap, one cut to the cap, and every tenor.
    expect([...outcomes].sort()).toEqual(['APPROVE', 'DECLINE', 'REFER']);
    expect(recommended.has(5_000_000)).toBe(true);
    expect(recommended.has(V1.thinFileRecommendedCapCentavos)).toBe(true);
    expect([...tenorsSeen].sort((a, b) => a - b)).toEqual([12, 24, 36]);
  });
});
