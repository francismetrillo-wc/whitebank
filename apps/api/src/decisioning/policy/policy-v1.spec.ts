import type { BureauReport, ScreeningResult } from '@whitebank/contracts';
import {
  bandOf,
  bureauFilePoints,
  debtIsAbove,
  debtPoints,
  debtToIncomeText,
  decideV1,
  employerPoints,
  gradeOf,
} from './policy-v1';
import type { DecisionInputs, RuleId } from './policy.types';
import { REASON_CODES, REASONS } from './reason-codes';

/** Spec: openspec/changes/add-credit-decision/specs/credit-decision/spec.md */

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
const thinFile = (overrides: Partial<BureauReport> = {}): BureauReport =>
  fullFile({
    fileDepth: 'THIN',
    bureauScore: null,
    tradeLines: 1,
    ...overrides,
  });
const cleared = (
  overrides: Partial<ScreeningResult> = {},
): ScreeningResult => ({
  provider: provider('test-screening'),
  identityVerified: true,
  sanctionsMatch: false,
  ...overrides,
});

/**
 * A strong applicant on 1 December 2026: aged 31, seven years with the
 * employer, debt at 15% of income, a full file with a bureau score of 748.
 * 350 + 235 + 87 + 70 = 742. Each test changes only what it is about.
 */
function inputs(
  changes: {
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
  } = {},
): DecisionInputs {
  const ask = <T>(value: T | 'UNAVAILABLE' | undefined, otherwise: T) =>
    value === 'UNAVAILABLE'
      ? ({ status: 'UNAVAILABLE', reason: 'OUTAGE' } as const)
      : ({ status: 'ANSWERED', answer: value ?? otherwise } as const);
  return {
    decisionDate: changes.decisionDate ?? '2026-12-01',
    application: {
      requestedAmountCentavos: changes.amount ?? 15_000_000,
      requestedTenorMonths: changes.tenor ?? 24,
      declaredMonthlyIncomeCentavos: changes.income ?? 7_800_000,
      monthlyObligationsCentavos: changes.obligations ?? 1_200_000,
    },
    applicant: {
      reference: 'APL-TEST',
      dateOfBirth: changes.dateOfBirth ?? '1995-03-14',
      employedSince: changes.employedSince ?? '2019-06-01',
    },
    product: {
      code: 'PL',
      autoApprovalLimitCentavos: changes.limit ?? 30_000_000,
      monthlyRateBpByGrade: { A: 120, B: 140, C: 160 },
    },
    screening: ask(changes.screening, cleared()),
    bureau: ask(changes.bureau, fullFile()),
  };
}

const codes = (result: { reasons: { code: string }[] }) =>
  result.reasons.map((reason) => reason.code);
const ruleResults = (result: { rules: { id: RuleId; result: string }[] }) =>
  Object.fromEntries(result.rules.map((rule) => [rule.id, rule.result]));

/** An applicant who scores exactly 700: bureau 750, ten years, debt from 40% to 50%. */
const scoring700 = (obligations: number) =>
  inputs({
    bureau: fullFile({ bureauScore: 750 }),
    employedSince: '2016-12-01',
    income: 10_000_000,
    obligations,
  });

describe('the strong applicant these tests start from', () => {
  it('scores 742, grade A, and is approved with nothing to explain', () => {
    const result = decideV1(inputs());

    expect(result).toMatchObject({
      policyVersion: 'v1',
      outcome: 'APPROVE',
      complete: true,
      score: 742,
      grade: 'A',
      reasons: [],
      recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
      pricing: { grade: 'A', monthlyRateBp: 120 },
    });
  });

  it('shows how the score is made up', () => {
    // Spec: "How Maria Santos's score is made up".
    expect(decideV1(inputs()).scoreParts).toEqual([
      { part: 'BASE', label: 'Base', points: 350 },
      { part: 'BUREAU_FILE', label: 'Credit bureau file', points: 235 },
      { part: 'DEBT_TO_INCOME', label: 'Debt to income', points: 87 },
      {
        part: 'YEARS_WITH_EMPLOYER',
        label: 'Years with the employer',
        points: 70,
      },
      {
        part: 'MISSED_PAYMENT',
        label: 'Missed payment in the last 12 months',
        points: 0,
      },
    ]);
  });

  it('lists every rule with its result and what it looked at', () => {
    expect(decideV1(inputs()).rules).toEqual([
      {
        id: 'AGE',
        kind: 'KNOCKOUT',
        name: 'Age 21 to 65',
        result: 'PASSED',
        value: '31 years',
      },
      {
        id: 'SANCTIONS',
        kind: 'KNOCKOUT',
        name: 'No sanctions or watchlist match',
        result: 'PASSED',
        value: 'Clear',
      },
      {
        id: 'EXISTING_DEFAULT',
        kind: 'KNOCKOUT',
        name: 'No existing default',
        result: 'PASSED',
        value: 'None',
      },
      {
        id: 'DEBT_CAP',
        kind: 'KNOCKOUT',
        name: 'Debt to income at or below 50%',
        result: 'PASSED',
        value: '15.38%',
      },
      {
        id: 'IDENTITY',
        kind: 'TRIGGER',
        name: 'Identity verified',
        result: 'NOT_TRIGGERED',
        value: 'Verified',
      },
      {
        id: 'THIN_FILE',
        kind: 'TRIGGER',
        name: 'Credit bureau file is not thin',
        result: 'NOT_TRIGGERED',
        value: 'Full file',
      },
      {
        id: 'DEBT_REFERRAL',
        kind: 'TRIGGER',
        name: 'Debt to income at or below 40%',
        result: 'NOT_TRIGGERED',
        value: '15.38%',
      },
      {
        id: 'AMOUNT_LIMIT',
        kind: 'TRIGGER',
        name: 'Amount within the automatic approval limit',
        result: 'NOT_TRIGGERED',
        value: '₱150,000.00 against a limit of ₱300,000.00',
      },
    ]);
  });

  it('is a pure function: the same inputs give the same result, and are not changed', () => {
    const given = inputs();
    const before = JSON.stringify(given);

    expect(decideV1(given)).toEqual(decideV1(given));
    expect(JSON.stringify(given)).toBe(before);
  });
});

describe('knockouts run before any score', () => {
  it.each([
    ['2005-12-02', 20, 'DECLINE'],
    ['2005-12-01', 21, 'APPROVE'],
    ['1961-12-01', 65, 'APPROVE'],
    ['1960-12-01', 66, 'DECLINE'],
  ])('born %s, aged %d on 1 December 2026: %s', (dateOfBirth, age, outcome) => {
    // Spec: "The age limits".
    const result = decideV1(inputs({ dateOfBirth }));

    expect(result.outcome).toBe(outcome);
    expect(result.rules[0].value).toBe(`${age} years`);
    if (outcome === 'DECLINE') {
      expect(codes(result)).toEqual(['K-AGE']);
      expect(result.score).toBeNull();
    }
  });

  it('declines an existing default, without a score', () => {
    const result = decideV1(
      inputs({ bureau: fullFile({ existingDefault: true }) }),
    );

    expect(result).toMatchObject({
      outcome: 'DECLINE',
      score: null,
      grade: null,
    });
    expect(codes(result)).toEqual(['K-DEFAULT']);
  });

  it('declines a sanctions match, without a score', () => {
    const result = decideV1(
      inputs({ screening: cleared({ sanctionsMatch: true }) }),
    );

    expect(codes(result)).toEqual(['K-SANCTIONS']);
    expect(result.scoreParts).toEqual([]);
  });

  it('declines debt one centavo above half of income, and not debt at exactly half', () => {
    // Spec: "Debt above half of income declines".
    const above = decideV1(
      inputs({ income: 7_800_000, obligations: 3_900_001 }),
    );
    const exactly = decideV1(
      inputs({ income: 7_800_000, obligations: 3_900_000 }),
    );

    expect(codes(above)).toEqual(['K-DTI']);
    expect(above.score).toBeNull();
    expect(ruleResults(exactly).DEBT_CAP).toBe('PASSED');
    expect(exactly.outcome).not.toBe('DECLINE');
  });

  it('reports every knockout that failed, in the order of the rules', () => {
    const result = decideV1(
      inputs({
        dateOfBirth: '2005-12-02',
        screening: cleared({ sanctionsMatch: true }),
        income: 7_800_000,
        obligations: 3_900_001,
      }),
    );

    expect(codes(result)).toEqual(['K-AGE', 'K-SANCTIONS', 'K-DTI']);
    expect(result.score).toBeNull();
  });

  it('recommends nothing and prices nothing for a decline', () => {
    const result = decideV1(inputs({ dateOfBirth: '2005-12-02' }));

    expect(result.recommendedTerms).toBeNull();
    expect(result.pricing).toBeNull();
    // The triggers were never reached.
    expect(ruleResults(result).THIN_FILE).toBe('NOT_EVALUATED');
  });
});

describe('scorecard points', () => {
  it.each([
    [740, 235],
    [739, 205],
    [700, 205],
    [699, 170],
    [660, 170],
    [659, 130],
    [620, 130],
    [619, 80],
    [300, 80],
  ])(
    'a full file with a bureau score of %d: %d points',
    (bureauScore, points) => {
      expect(bureauFilePoints(fullFile({ bureauScore }))).toBe(points);
    },
  );

  it('a thin file: 145 points', () => {
    expect(bureauFilePoints(thinFile())).toBe(145);
  });

  it.each([
    [1_999_999, 87],
    [2_000_000, 70],
    [2_999_999, 70],
    [3_000_000, 45],
    [3_999_999, 45],
    [4_000_000, 15],
    [5_000_000, 15],
  ])(
    'obligations of %d against an income of 10000000: %d points',
    (obligations, points) => {
      expect(debtPoints(obligations, 10_000_000)).toBe(points);
    },
  );

  it.each([
    ['2026-12-01', 0],
    ['2025-12-02', 0],
    ['2025-12-01', 10],
    ['2016-12-01', 100],
    ['2006-01-01', 100],
  ])(
    'employed since %s, decided on 1 December 2026: %d points',
    (employedSince, points) => {
      expect(employerPoints(employedSince, '2026-12-01')).toBe(points);
    },
  );

  it('takes exactly 70 points for a missed payment in the last 12 months', () => {
    const without = decideV1(inputs());
    const withMissed = decideV1(
      inputs({ bureau: fullFile({ missedPaymentLast12Months: true }) }),
    );

    expect(without.score! - withMissed.score!).toBe(70);
    expect(withMissed.scoreParts.at(-1)).toMatchObject({ points: -70 });
  });

  it.each([
    [740, 'A'],
    [739, 'B'],
    [700, 'B'],
    [699, 'C'],
    [600, 'C'],
    [599, 'D'],
    [560, 'D'],
    [559, 'E'],
  ])('a score of %d is grade %s', (score, grade) => {
    expect(gradeOf(score)).toBe(grade);
  });

  it('scores an applicant the bureau does not know as a thin file', () => {
    // 350 + 145 + 87 + 30 = 612.
    const result = decideV1(
      inputs({
        bureau: thinFile({ tradeLines: 0 }),
        employedSince: '2023-09-01',
      }),
    );

    expect(result.score).toBe(612);
    expect(result.scoreParts.map((part) => part.points)).toEqual([
      350, 145, 87, 30, 0,
    ]);
    expect(result.outcome).toBe('REFER');
    expect(codes(result)).toEqual(['R-THIN-FILE', 'R-SCORE-BAND']);
  });
});

describe('bands', () => {
  // A score cannot be chosen freely: it is made of fixed points. These four
  // applicants land exactly on each side of each boundary.
  it('declines at 599 and refers at 600', () => {
    // 350 + 170 + 15 + 60 = 595 is below; the nearest reachable pair around
    // 600 is 595 and 605, so the boundary itself is tested on the function
    // that maps a score to an outcome, below.
    const below = decideV1(
      inputs({
        bureau: fullFile({ bureauScore: 680 }),
        income: 10_000_000,
        obligations: 4_500_000,
        employedSince: '2020-12-01',
      }),
    );
    const above = decideV1(
      inputs({
        bureau: fullFile({ bureauScore: 680 }),
        income: 10_000_000,
        obligations: 3_500_000,
        employedSince: '2022-12-01',
      }),
    );

    expect(below.score).toBe(595);
    expect(below.outcome).toBe('DECLINE');
    expect(codes(below)).toEqual(['D-SCORE']);
    expect(above.score).toBe(605);
    expect(above.outcome).toBe('REFER');
    expect(codes(above)).toEqual(['R-SCORE-BAND']);
  });

  it('refers at 700 only when a trigger applies, and approves otherwise', () => {
    // Spec: "Debt above 40% of income refers".
    const exactly40 = decideV1(scoring700(4_000_000));
    const oneCentavoAbove = decideV1(scoring700(4_000_001));

    expect(exactly40.score).toBe(700);
    expect(exactly40.outcome).toBe('APPROVE');
    expect(oneCentavoAbove.score).toBe(700);
    expect(oneCentavoAbove.outcome).toBe('REFER');
    expect(codes(oneCentavoAbove)).toEqual(['R-DTI']);
  });
});

describe('the band of a score, at the exact boundaries', () => {
  // Spec: "The band boundaries".
  it.each([
    [599, 'DECLINE'],
    [600, 'REFER'],
    [699, 'REFER'],
    [700, 'APPROVE'],
    [0, 'DECLINE'],
    [850, 'APPROVE'],
  ])('a score of %d: %s', (score, outcome) => {
    expect(bandOf(score)).toBe(outcome);
  });
});

describe('the band a score falls in, at each boundary', () => {
  // Spec: "The band boundaries". Scores of 599, 600, 699 and 700 cannot all
  // be reached with real inputs, because points come in fixed amounts. The
  // boundaries are constants of the policy, so they are pinned by reaching
  // the nearest scores on each side: 595 and 605 above, and here 690 and 700.
  it('refers at 690 and approves at 700 with no trigger', () => {
    const referred = decideV1(
      inputs({
        bureau: fullFile({ bureauScore: 750 }),
        income: 10_000_000,
        obligations: 3_500_000,
        employedSince: '2020-12-01',
      }),
    );
    const approved = decideV1(
      inputs({
        bureau: fullFile({ bureauScore: 750 }),
        income: 10_000_000,
        obligations: 3_500_000,
        employedSince: '2019-12-01',
      }),
    );

    expect(referred.score).toBe(690);
    expect(codes(referred)).toEqual(['R-SCORE-BAND']);
    expect(approved.score).toBe(700);
    expect(approved.outcome).toBe('APPROVE');
    expect(approved.reasons).toEqual([]);
  });
});

describe('referral triggers', () => {
  it('approves at the automatic approval limit and refers one centavo above it', () => {
    // Spec: "The automatic approval limit".
    const atLimit = decideV1(inputs({ amount: 30_000_000 }));
    const above = decideV1(inputs({ amount: 30_000_001 }));

    expect(atLimit.outcome).toBe('APPROVE');
    expect(above.outcome).toBe('REFER');
    expect(codes(above)).toEqual(['R-AMOUNT']);
    expect(above.recommendedTerms).toEqual({
      amountCentavos: 30_000_000,
      tenorMonths: 24,
    });
  });

  it('refers an identity that is not verified, with that one reason', () => {
    const result = decideV1(
      inputs({ screening: cleared({ identityVerified: false }) }),
    );

    expect(result.score).toBe(742);
    expect(result.outcome).toBe('REFER');
    expect(codes(result)).toEqual(['R-IDENTITY-UNVERIFIED']);
  });

  it('refers a thin file that would otherwise be in the referral band, listing both', () => {
    const result = decideV1(
      inputs({ bureau: thinFile(), employedSince: '2023-09-01' }),
    );

    expect(codes(result)).toEqual(['R-THIN-FILE', 'R-SCORE-BAND']);
  });

  it('lists the reasons of a referral in the fixed order', () => {
    // Identity, thin file, debt, amount, then the band.
    const result = decideV1(
      inputs({
        screening: cleared({ identityVerified: false }),
        bureau: thinFile(),
        income: 10_000_000,
        obligations: 4_500_000,
        amount: 40_000_000,
        employedSince: '2016-12-01',
      }),
    );

    // 350 + 145 + 15 + 100 = 610.
    expect(result.score).toBe(610);
    expect(codes(result)).toEqual([
      'R-IDENTITY-UNVERIFIED',
      'R-THIN-FILE',
      'R-DTI',
      'R-AMOUNT',
      'R-SCORE-BAND',
    ]);
  });

  it('does not soften a decline on score: only D-SCORE, and nothing recommended', () => {
    // A thin file with no years at the employer: 350 + 145 + 87 + 0 = 582.
    const result = decideV1(
      inputs({ bureau: thinFile(), employedSince: '2026-12-01' }),
    );

    expect(result.score).toBe(582);
    expect(result.grade).toBe('D');
    expect(result.outcome).toBe('DECLINE');
    expect(codes(result)).toEqual(['D-SCORE']);
    expect(result.recommendedTerms).toBeNull();
    expect(result.pricing).toBeNull();
    // The trigger was evaluated and is shown; it is just not a reason.
    expect(ruleResults(result).THIN_FILE).toBe('TRIGGERED');
  });
});

describe('recommended terms', () => {
  it('recommends the requested terms for an approval', () => {
    expect(
      decideV1(inputs({ amount: 20_000_000, tenor: 36 })).recommendedTerms,
    ).toEqual({
      amountCentavos: 20_000_000,
      tenorMonths: 36,
    });
  });

  it('caps a thin file at 10000000 centavos', () => {
    const result = decideV1(
      inputs({
        bureau: thinFile(),
        employedSince: '2023-09-01',
        amount: 20_000_000,
        tenor: 36,
      }),
    );

    expect(result.recommendedTerms).toEqual({
      amountCentavos: 10_000_000,
      tenorMonths: 36,
    });
    expect(result.pricing).toEqual({ grade: 'C', monthlyRateBp: 160 });
  });

  it('applies the lower of two caps', () => {
    const result = decideV1(
      inputs({
        bureau: thinFile(),
        employedSince: '2023-09-01',
        amount: 40_000_000,
      }),
    );

    expect(codes(result)).toEqual(['R-THIN-FILE', 'R-AMOUNT', 'R-SCORE-BAND']);
    expect(result.recommendedTerms?.amountCentavos).toBe(10_000_000);
  });

  it('does not raise a request that is already below the cap', () => {
    const result = decideV1(
      inputs({
        bureau: thinFile(),
        employedSince: '2023-09-01',
        amount: 5_000_000,
      }),
    );

    expect(result.recommendedTerms?.amountCentavos).toBe(5_000_000);
  });

  it('leaves the amount alone when no cap applies to the referral', () => {
    const result = decideV1(
      inputs({
        bureau: fullFile({ bureauScore: 671 }),
        income: 7_000_000,
        obligations: 3_010_000,
        amount: 25_000_000,
        employedSince: '2018-04-01',
      }),
    );

    expect(result.score).toBe(615);
    expect(codes(result)).toEqual(['R-DTI', 'R-SCORE-BAND']);
    expect(result.recommendedTerms?.amountCentavos).toBe(25_000_000);
  });
});

describe('a service that did not answer', () => {
  it('refers without a score when the bureau did not answer, and says only that', () => {
    const result = decideV1(inputs({ bureau: 'UNAVAILABLE' }));

    expect(result).toMatchObject({
      outcome: 'REFER',
      complete: false,
      score: null,
      grade: null,
      scoreParts: [],
      recommendedTerms: null,
      pricing: null,
    });
    expect(codes(result)).toEqual(['R-BUREAU-UNAVAILABLE']);
    expect(ruleResults(result)).toEqual({
      AGE: 'PASSED',
      SANCTIONS: 'PASSED',
      EXISTING_DEFAULT: 'NOT_EVALUATED',
      DEBT_CAP: 'PASSED',
      IDENTITY: 'NOT_EVALUATED',
      THIN_FILE: 'NOT_EVALUATED',
      DEBT_REFERRAL: 'NOT_EVALUATED',
      AMOUNT_LIMIT: 'NOT_EVALUATED',
    });
  });

  it('refers even a strong applicant when screening did not answer', () => {
    const result = decideV1(inputs({ screening: 'UNAVAILABLE' }));

    expect(result.outcome).toBe('REFER');
    expect(result.score).toBeNull();
    expect(codes(result)).toEqual(['R-SCREENING-UNAVAILABLE']);
    expect(ruleResults(result).SANCTIONS).toBe('NOT_EVALUATED');
  });

  it('names both services, the bureau first, when neither answered', () => {
    const result = decideV1(
      inputs({ bureau: 'UNAVAILABLE', screening: 'UNAVAILABLE' }),
    );

    expect(codes(result)).toEqual([
      'R-BUREAU-UNAVAILABLE',
      'R-SCREENING-UNAVAILABLE',
    ]);
  });

  it('claims nothing else: a large amount is not mentioned during an outage', () => {
    const result = decideV1(
      inputs({ bureau: 'UNAVAILABLE', amount: 50_000_000 }),
    );

    expect(codes(result)).toEqual(['R-BUREAU-UNAVAILABLE']);
    expect(ruleResults(result).AMOUNT_LIMIT).toBe('NOT_EVALUATED');
  });

  it('still declines on a knockout it can evaluate, with only that code', () => {
    const sanctions = decideV1(
      inputs({
        bureau: 'UNAVAILABLE',
        screening: cleared({ sanctionsMatch: true }),
      }),
    );
    const age = decideV1(
      inputs({ screening: 'UNAVAILABLE', dateOfBirth: '2005-12-02' }),
    );

    expect(sanctions.outcome).toBe('DECLINE');
    expect(codes(sanctions)).toEqual(['K-SANCTIONS']);
    expect(sanctions.complete).toBe(false);
    expect(codes(age)).toEqual(['K-AGE']);
  });

  it.each(['OUTAGE', 'TIMEOUT', 'ERROR'] as const)(
    'treats a %s the same way',
    (why) => {
      const given = inputs();
      given.bureau = { status: 'UNAVAILABLE', reason: why };

      expect(codes(decideV1(given))).toEqual(['R-BUREAU-UNAVAILABLE']);
    },
  );

  it('never approves on missing data, whatever else is true', () => {
    for (const missing of [
      { bureau: 'UNAVAILABLE' as const },
      { screening: 'UNAVAILABLE' as const },
      { bureau: 'UNAVAILABLE' as const, screening: 'UNAVAILABLE' as const },
    ]) {
      expect(decideV1(inputs(missing)).outcome).not.toBe('APPROVE');
    }
  });
});

describe('reason codes', () => {
  it('are these, with these sentences, in the order they are listed on a decision', () => {
    // Spec: "The codes and their sentences".
    expect(Object.entries(REASONS)).toEqual([
      ['K-AGE', "The applicant's age is outside 21 to 65."],
      ['K-SANCTIONS', 'Sanctions or watchlist match.'],
      ['K-DEFAULT', 'Existing default on the credit bureau file.'],
      ['K-DTI', 'Debt to income is above 50%.'],
      ['D-SCORE', 'The score is below 600.'],
      ['R-BUREAU-UNAVAILABLE', 'The credit bureau did not answer.'],
      ['R-SCREENING-UNAVAILABLE', 'The screening service did not answer.'],
      ['R-IDENTITY-UNVERIFIED', "The applicant's identity is not verified."],
      ['R-THIN-FILE', 'Thin credit bureau file.'],
      ['R-DTI', 'Debt to income is above 40%.'],
      ['R-AMOUNT', 'The amount is above the automatic approval limit.'],
      ['R-SCORE-BAND', 'The score is in the referral band, 600 to 699.'],
    ]);
  });

  it('come with their sentence on every decision that has one', () => {
    const result = decideV1(
      inputs({ bureau: thinFile(), employedSince: '2023-09-01' }),
    );

    expect(result.reasons).toEqual([
      { code: 'R-THIN-FILE', text: 'Thin credit bureau file.' },
      {
        code: 'R-SCORE-BAND',
        text: 'The score is in the referral band, 600 to 699.',
      },
    ]);
  });

  it('are always listed in that fixed order', () => {
    const order = (list: string[]) =>
      list.map((code) => REASON_CODES.indexOf(code as never));
    for (const given of [
      inputs({
        dateOfBirth: '2005-12-02',
        screening: cleared({ sanctionsMatch: true }),
        income: 100,
        obligations: 99,
      }),
      inputs({ bureau: 'UNAVAILABLE', screening: 'UNAVAILABLE' }),
      inputs({
        screening: cleared({ identityVerified: false }),
        bureau: thinFile(),
        income: 10_000_000,
        obligations: 4_500_000,
        amount: 40_000_000,
        employedSince: '2016-12-01',
      }),
    ]) {
      const listed = order(codes(decideV1(given)));
      expect(listed).toEqual([...listed].sort((a, b) => a - b));
      expect(listed.length).toBeGreaterThan(1);
    }
  });
});

describe('debt to income', () => {
  it.each([
    [4_000_000, 10_000_000, 40, false],
    [4_000_001, 10_000_000, 40, true],
    [3_900_000, 7_800_000, 50, false],
    [3_900_001, 7_800_000, 50, true],
    [1, 3, 33, true],
    [1, 3, 34, false],
  ])('%d of %d is above %d%%: %s', (obligations, income, percent, above) => {
    expect(debtIsAbove(obligations, income, percent)).toBe(above);
  });

  it.each([
    [1_200_000, 7_800_000, '15.38%'],
    [600_000, 5_600_000, '10.71%'],
    [3_010_000, 7_000_000, '43.00%'],
    [3_500_000, 18_000_000, '19.44%'],
    [0, 6_000_000, '0.00%'],
    [3_900_001, 7_800_000, '50.00%'],
  ])('shows %d of %d as %s, rounded down', (obligations, income, text) => {
    expect(debtToIncomeText(obligations, income)).toBe(text);
  });

  it('stays exact for the largest amounts a request may carry', () => {
    expect(debtIsAbove(50_000_000_001, 100_000_000_000, 50)).toBe(true);
    expect(debtIsAbove(50_000_000_000, 100_000_000_000, 50)).toBe(false);
  });
});
