import type { StaffRole } from '../auth/staff';
import { formatRateBp } from '../common/rates';
import { REVIEW_REASON_CODES, reviewReasons } from './review-reasons';
import {
  amountAtStake,
  checkRecommendedTerms,
  isCounterOffer,
  isOverride,
  reviewFor,
  withinAuthority,
} from './review-rules';
import {
  approvedSummary,
  declinedSummary,
  escalatedSummary,
  recommendationSummary,
  returnedSummary,
} from './review-summaries';

/** Specs: openspec/changes/add-referral-review/specs/referral-review/spec.md and specs/case-history/spec.md */

const PERSONAL_LOAN = {
  minAmountCentavos: 2_000_000,
  maxAmountCentavos: 50_000_000,
  minTenorMonths: 6,
  maxTenorMonths: 36,
};
/** Joel Reyes: applied for ₱200,000.00 over 36 months. */
const APPLIED_FOR = 20_000_000;

describe('checkRecommendedTerms', () => {
  const check = (amountCentavos: number, tenorMonths: number) =>
    checkRecommendedTerms(PERSONAL_LOAN, APPLIED_FOR, {
      amountCentavos,
      tenorMonths,
    });

  it.each([
    [2_000_000, 6],
    [2_000_000, 36],
    [20_000_000, 36],
    [12_000_000, 24],
  ])('allows %d centavos over %d months', (amount, tenor) => {
    expect(check(amount, tenor)).toEqual([]);
  });

  it('refuses one centavo below the minimum, naming the limits', () => {
    expect(check(1_999_999, 36)).toEqual([
      {
        field: 'amountCentavos',
        messages: ['The amount must be between ₱20,000.00 and ₱500,000.00.'],
      },
    ]);
  });

  it('refuses one centavo more than was applied for, naming that amount', () => {
    expect(check(20_000_001, 36)).toEqual([
      {
        field: 'amountCentavos',
        messages: [
          'The amount cannot be more than the ₱200,000.00 applied for.',
        ],
      },
    ]);
  });

  it('names the product limit, not the amount applied for, when both are passed', () => {
    const problems = checkRecommendedTerms(PERSONAL_LOAN, 50_000_000, {
      amountCentavos: 50_000_001,
      tenorMonths: 36,
    });

    expect(problems[0].messages[0]).toContain('between ₱20,000.00 and');
  });

  it.each([5, 37, 0])('refuses a tenor of %d months', (tenor) => {
    expect(check(12_000_000, tenor)).toEqual([
      {
        field: 'tenorMonths',
        messages: ['The tenor must be between 6 and 36 months.'],
      },
    ]);
  });

  it('reports the amount and the tenor when both are wrong', () => {
    expect(check(1, 99).map((problem) => problem.field)).toEqual([
      'amountCentavos',
      'tenorMonths',
    ]);
  });
});

describe('isCounterOffer and isOverride', () => {
  const appliedFor = { amountCentavos: 20_000_000, tenorMonths: 36 };
  const system = { amountCentavos: 10_000_000, tenorMonths: 36 };

  it('calls terms other than the ones applied for a counter-offer', () => {
    expect(isCounterOffer(appliedFor, { ...appliedFor })).toBe(false);
    expect(
      isCounterOffer(appliedFor, { ...appliedFor, amountCentavos: 19_999_999 }),
    ).toBe(true);
    expect(isCounterOffer(appliedFor, { ...appliedFor, tenorMonths: 35 })).toBe(
      true,
    );
    // A decline offers nothing.
    expect(isCounterOffer(appliedFor, null)).toBe(false);
  });

  it('calls the system’s own terms no override', () => {
    expect(isOverride(system, { ...system })).toBe(false);
  });

  it.each([
    ['one centavo more', { amountCentavos: 10_000_001, tenorMonths: 36 }],
    ['one centavo less', { amountCentavos: 9_999_999, tenorMonths: 36 }],
    ['another tenor', { amountCentavos: 10_000_000, tenorMonths: 24 }],
    ['the terms applied for', appliedFor],
  ])('calls %s than the system recommended an override', (_label, terms) => {
    expect(isOverride(system, terms)).toBe(true);
  });

  it('calls a decline an override, always', () => {
    expect(isOverride(system, null)).toBe(true);
  });

  it('calls anything an override when the system recommended no terms', () => {
    expect(isOverride(null, appliedFor)).toBe(true);
  });
});

describe('the amount at stake and the authority limit', () => {
  it('measures an approval by what would be lent, and a decline by what was applied for', () => {
    expect(amountAtStake(12_000_000, 20_000_000)).toBe(12_000_000);
    expect(amountAtStake(null, 20_000_000)).toBe(20_000_000);
  });

  it('counts an amount at the limit as within it, and one centavo above as not', () => {
    expect(withinAuthority(25_000_000, 25_000_000)).toBe(true);
    expect(withinAuthority(25_000_001, 25_000_000)).toBe(false);
    expect(withinAuthority(24_999_999, 25_000_000)).toBe(true);
  });

  it('lets a limit of zero, or no limit, cover nothing', () => {
    expect(withinAuthority(1, 0)).toBe(false);
    expect(withinAuthority(1, null)).toBe(false);
    expect(withinAuthority(2_000_000, null)).toBe(false);
  });
});

describe('reviewFor', () => {
  const user = (
    role: StaffRole,
    authorityLimitCentavos: number | null = null,
    id = `${role}-id`,
  ) => ({ id, role, authorityLimitCentavos });
  const paolo = user('LOAN_OFFICER');
  const rina = user('APPROVER', 100_000_000, 'rina');
  const ben = user('APPROVER', 25_000_000, 'ben');
  const application = (status: Parameters<typeof reviewFor>[1]['status']) => ({
    status,
    requestedAmountCentavos: 50_000_000,
  });
  const approveAt = (amountCentavos: number, by = 'paolo') => ({
    outcome: 'APPROVE' as const,
    amountCentavos,
    recommendedByUserId: by,
  });
  const decline = {
    ...approveAt(0),
    outcome: 'DECLINE' as const,
    amountCentavos: null,
  };
  const NOTHING = { actions: [], blocked: null, authority: null };

  it('offers a loan officer RECOMMEND on a referral whose decision is complete', () => {
    expect(reviewFor(paolo, application('REFERRED'), true, null)).toEqual({
      ...NOTHING,
      actions: ['RECOMMEND'],
    });
  });

  it('offers a loan officer nothing on a referral made without a service', () => {
    expect(reviewFor(paolo, application('REFERRED'), false, null)).toEqual(
      NOTHING,
    );
  });

  it.each([
    'DRAFT',
    'SUBMITTED',
    'AUTO_APPROVED',
    'DECLINED',
    'RECOMMENDED',
    'ESCALATED',
    'APPROVED',
  ] as const)('offers a loan officer nothing on a %s application', (status) => {
    expect(
      reviewFor(paolo, application(status), true, approveAt(30_000_000)),
    ).toEqual(NOTHING);
  });

  it('offers an approver within authority APPROVE, DECLINE and RETURN', () => {
    expect(
      reviewFor(rina, application('RECOMMENDED'), true, approveAt(30_000_000)),
    ).toEqual({
      actions: ['APPROVE', 'DECLINE', 'RETURN'],
      blocked: null,
      authority: { amountCentavos: 30_000_000, limitCentavos: 100_000_000 },
    });
  });

  it('offers an approver at the limit a decision, and one centavo above it only ESCALATE and RETURN', () => {
    expect(
      reviewFor(ben, application('RECOMMENDED'), true, approveAt(25_000_000))
        .actions,
    ).toEqual(['APPROVE', 'DECLINE', 'RETURN']);
    expect(
      reviewFor(ben, application('RECOMMENDED'), true, approveAt(25_000_001)),
    ).toEqual({
      actions: ['ESCALATE', 'RETURN'],
      blocked: 'ABOVE_AUTHORITY',
      authority: { amountCentavos: 25_000_001, limitCentavos: 25_000_000 },
    });
  });

  it('offers an approver above authority only RETURN once the case is escalated', () => {
    expect(
      reviewFor(ben, application('ESCALATED'), true, approveAt(30_000_000)),
    ).toMatchObject({ actions: ['RETURN'], blocked: 'ABOVE_AUTHORITY' });
  });

  it('offers an approver with enough authority a decision on an escalated case', () => {
    expect(
      reviewFor(rina, application('ESCALATED'), true, approveAt(30_000_000))
        .actions,
    ).toEqual(['APPROVE', 'DECLINE', 'RETURN']);
  });

  it('does not offer APPROVE on a recommendation to decline, and measures it by the amount applied for', () => {
    expect(reviewFor(rina, application('RECOMMENDED'), true, decline)).toEqual({
      actions: ['DECLINE', 'RETURN'],
      blocked: null,
      authority: { amountCentavos: 50_000_000, limitCentavos: 100_000_000 },
    });
    // ₱500,000.00 applied for is above Ben Castro's ₱250,000.00.
    expect(
      reviewFor(ben, application('RECOMMENDED'), true, decline).blocked,
    ).toBe('ABOVE_AUTHORITY');
  });

  it('offers the maker of the recommendation nothing, whatever their authority', () => {
    expect(
      reviewFor(rina, application('RECOMMENDED'), true, approveAt(1, 'rina')),
    ).toEqual({
      actions: [],
      blocked: 'OWN_RECOMMENDATION',
      authority: { amountCentavos: 1, limitCentavos: 100_000_000 },
    });
    // The maker comes before the authority: not "above authority".
    expect(
      reviewFor(
        ben,
        application('RECOMMENDED'),
        true,
        approveAt(30_000_000, 'ben'),
      ).blocked,
    ).toBe('OWN_RECOMMENDATION');
  });

  it('offers an approver with a limit of zero, or none, only ESCALATE and RETURN', () => {
    for (const limit of [0, null]) {
      expect(
        reviewFor(
          user('APPROVER', limit),
          application('RECOMMENDED'),
          true,
          approveAt(2_000_000),
        ),
      ).toEqual({
        actions: ['ESCALATE', 'RETURN'],
        blocked: 'ABOVE_AUTHORITY',
        authority: { amountCentavos: 2_000_000, limitCentavos: 0 },
      });
    }
  });

  it.each(['REFERRED', 'APPROVED', 'DECLINED', 'AUTO_APPROVED'] as const)(
    'offers an approver nothing on a %s application, even one once recommended',
    (status) => {
      expect(
        reviewFor(rina, application(status), true, approveAt(30_000_000)),
      ).toEqual(NOTHING);
    },
  );

  it.each(['LOAN_OPS', 'LOAN_OPS_SUPERVISOR'] as const)(
    'offers %s nothing',
    (role) => {
      for (const status of ['REFERRED', 'RECOMMENDED', 'ESCALATED'] as const) {
        expect(
          reviewFor(user(role), application(status), true, approveAt(1)),
        ).toEqual(NOTHING);
      }
    },
  );
});

describe('the review reasons', () => {
  it('are six codes, in this order, each with its sentence', () => {
    expect(REVIEW_REASON_CODES).toEqual([
      'RV-INCOME-VERIFIED',
      'RV-REPAYMENT-HISTORY',
      'RV-AFFORDABILITY',
      'RV-UNVERIFIED',
      'RV-NEW-INFORMATION',
      'RV-OTHER',
    ]);
    expect(reviewReasons().map((reason) => reason.text)).toEqual([
      'Verified income supports different terms.',
      'Repayment history with the bank supports it.',
      'Repayment capacity is weaker than the figures show.',
      'Information given could not be verified.',
      'Information the automated decision did not have.',
      'Other, explained in the note.',
    ]);
  });
});

describe('formatRateBp', () => {
  it.each([
    [120, '1.20%'],
    [140, '1.40%'],
    [160, '1.60%'],
    [5, '0.05%'],
    [1000, '10.00%'],
    [0, '0.00%'],
  ])('writes %d basis points as %s', (basisPoints, text) => {
    expect(formatRateBp(basisPoints)).toBe(text);
  });

  it.each([1.5, -1, Number.NaN])('refuses %s', (basisPoints) => {
    expect(() => formatRateBp(basisPoints)).toThrow(RangeError);
  });
});

describe('the sentences of the case history', () => {
  const joelAppliedFor = { amountCentavos: 20_000_000, tenorMonths: 36 };
  const joelSystem = { amountCentavos: 10_000_000, tenorMonths: 36 };

  /** Scenario: A recommendation as applied for is recorded. */
  it('a recommendation as applied for', () => {
    const terms = { amountCentavos: 25_000_000, tenorMonths: 24 };

    expect(
      recommendationSummary({
        terms,
        appliedFor: terms,
        system: terms,
        counterOffer: false,
        override: false,
        reasonText: null,
        rationale: null,
      }),
    ).toBe(
      'Recommended approval of ₱250,000.00 over 24 months, as applied for.',
    );
  });

  /** Scenario: An override is recorded with its reason. */
  it('a counter-offer that overrides the system, with its reason', () => {
    expect(
      recommendationSummary({
        terms: { amountCentavos: 12_000_000, tenorMonths: 36 },
        appliedFor: joelAppliedFor,
        system: joelSystem,
        counterOffer: true,
        override: true,
        reasonText: 'Verified income supports different terms.',
        rationale: 'Six months of payslips show a steady income.',
      }),
    ).toBe(
      "Recommended approval of ₱120,000.00 over 36 months, a counter-offer to the ₱200,000.00 over 36 months applied for. This differs from the system's recommendation of ₱100,000.00 over 36 months. Reason: Verified income supports different terms. Rationale: Six months of payslips show a steady income.",
    );
  });

  it('a counter-offer that agrees with the system says nothing about differing', () => {
    expect(
      recommendationSummary({
        terms: joelSystem,
        appliedFor: joelAppliedFor,
        system: joelSystem,
        counterOffer: true,
        override: false,
        reasonText: null,
        rationale: null,
      }),
    ).toBe(
      'Recommended approval of ₱100,000.00 over 36 months, a counter-offer to the ₱200,000.00 over 36 months applied for.',
    );
  });

  /** Scenario: A recommendation to decline is recorded. */
  it('a recommendation to decline', () => {
    expect(
      recommendationSummary({
        terms: null,
        appliedFor: joelAppliedFor,
        system: joelSystem,
        counterOffer: false,
        override: true,
        reasonText: 'Information given could not be verified.',
        rationale: 'The employer could not be reached.',
      }),
    ).toBe(
      "Recommended that the application be declined. This differs from the system's recommendation of ₱100,000.00 over 36 months. Reason: Information given could not be verified. Rationale: The employer could not be reached.",
    );
  });

  /** Scenario: An approval is recorded with the authority it was made under. */
  it('an approval', () => {
    expect(
      approvedSummary({
        terms: { amountCentavos: 12_000_000, tenorMonths: 36 },
        monthlyRateBp: 160,
        grade: 'C',
        authorityLimitCentavos: 100_000_000,
        recommendedBy: 'Paolo Tan',
      }),
    ).toBe(
      'Approved ₱120,000.00 over 36 months at 1.60% a month (grade C), within an authority of ₱1,000,000.00. Recommended by Paolo Tan.',
    );
  });

  /** Scenario: A decline by an approver is recorded with its reason. */
  it('a decline by an approver', () => {
    expect(
      declinedSummary(
        'Repayment capacity is weaker than the figures show.',
        'Obligations were understated.',
      ),
    ).toBe(
      'Declined the application. Reason: Repayment capacity is weaker than the figures show. Note: Obligations were understated.',
    );
  });

  /** Scenario: A return is recorded with its note. */
  it('a return', () => {
    expect(returnedSummary('Please confirm the employment date.')).toBe(
      'Returned the application to the loan officer. Note: Please confirm the employment date.',
    );
  });

  /** Scenario: An escalation is recorded with both amounts. */
  it('an escalation', () => {
    expect(escalatedSummary(30_000_000, 25_000_000)).toBe(
      'Escalated the application: ₱300,000.00 is above an authority of ₱250,000.00.',
    );
  });
});
