import { APPLICATION_STATUSES } from '../applications/application.types';
import { STAFF_ROLES } from '../auth/staff';
import { V2 } from '../decisioning/policy/policy-v2';
import {
  canRequestStatements,
  canRunAnalysis,
  INCOME_TOLERANCE,
  receiptStep,
  type RequestState,
  resultOf,
  STATEMENT_MONTHS,
} from './statement-rules';

/** Spec: openspec/specs/statement-request. */
const analysis = (
  averageMonthlyIncomeCentavos: number,
  monthsCovered = 3,
  monthsAsked = 3,
) => ({ monthsAsked, monthsCovered, averageMonthlyIncomeCentavos });

const waiting: RequestState = { receivedAt: null, analysisResult: null };
const received = (
  analysisResult: RequestState['analysisResult'],
): RequestState => ({
  receivedAt: new Date('2026-12-01T03:00:00.000Z'),
  analysisResult,
});

describe('whether statements bear out a declared income', () => {
  it('asks for three months, and uses the tolerance and the version of policy v2', () => {
    expect(STATEMENT_MONTHS).toBe(3);
    expect(INCOME_TOLERANCE).toEqual({
      percent: V2.incomeMismatchPercent,
      policyVersion: 'v2',
    });
    expect(INCOME_TOLERANCE.percent).toBe(10);
  });

  it('confirms Joel Reyes: ₱56,000.00 declared against an average of ₱54,800.00', () => {
    expect(resultOf(analysis(5_480_000), 5_600_000)).toBe('CONFIRMED');
  });

  it('does not confirm ₱95,000.00 declared against an average of ₱78,000.00', () => {
    expect(resultOf(analysis(7_800_000), 9_500_000)).toBe('NOT_CONFIRMED');
  });

  /** Scenario: Confirmed at exactly ten per cent, not above it. */
  it('confirms at exactly ten per cent above the average, and not one centavo more', () => {
    expect(resultOf(analysis(5_000_000), 5_500_000)).toBe('CONFIRMED');
    expect(resultOf(analysis(5_000_000), 5_500_001)).toBe('NOT_CONFIRMED');
  });

  it('confirms a declared income at or below the average', () => {
    expect(resultOf(analysis(5_000_000), 5_000_000)).toBe('CONFIRMED');
    expect(resultOf(analysis(5_000_000), 1)).toBe('CONFIRMED');
  });

  /** Scenario: Fewer months than were asked for. */
  it('confirms nothing on fewer months than were asked for, whatever the average', () => {
    expect(resultOf(analysis(99_000_000, 2), 5_600_000)).toBe('NOT_CONFIRMED');
    expect(resultOf(analysis(0, 0), 5_600_000)).toBe('NOT_CONFIRMED');
  });

  it('confirms no income against an average of nothing', () => {
    expect(resultOf(analysis(0, 3), 1)).toBe('NOT_CONFIRMED');
  });

  it('compares in whole numbers: an average that ten per cent of is not whole', () => {
    // 110% of ₱333.33 is ₱366.663: ₱366.66 is within it, ₱366.67 is not.
    expect(resultOf(analysis(33_333), 36_666)).toBe('CONFIRMED');
    expect(resultOf(analysis(33_333), 36_667)).toBe('NOT_CONFIRMED');
  });

  it('stays exact at the largest amounts lending stores', () => {
    // ₱99,999,999.99 a month, far above any applicant here.
    const average = 9_999_999_999;
    expect(resultOf(analysis(average), 10_999_999_998)).toBe('CONFIRMED');
    expect(resultOf(analysis(average), 10_999_999_999)).toBe('NOT_CONFIRMED');
    expect(Number.isSafeInteger(average * 110)).toBe(true);
  });

  it('uses the tolerance it is given', () => {
    expect(resultOf(analysis(5_000_000), 5_500_000, 5)).toBe('NOT_CONFIRMED');
    expect(resultOf(analysis(5_000_000), 5_250_000, 5)).toBe('CONFIRMED');
  });
});

describe('who may ask for bank statements, and when', () => {
  it('a loan officer, on a referred application with a complete decision and no request', () => {
    expect(canRequestStatements('LOAN_OFFICER', 'REFERRED', true, null)).toBe(
      true,
    );
  });

  it("no other role, and not the borrower's app", () => {
    for (const role of [...STAFF_ROLES, 'CHANNEL_APP']) {
      expect(canRequestStatements(role, 'REFERRED', true, null)).toBe(
        role === 'LOAN_OFFICER',
      );
    }
  });

  /** Scenario: Only a referred application with a complete decision. */
  it('in no other status', () => {
    for (const status of APPLICATION_STATUSES) {
      expect(canRequestStatements('LOAN_OFFICER', status, true, null)).toBe(
        status === 'REFERRED',
      );
    }
  });

  it('not while the referral was made without a service', () => {
    expect(canRequestStatements('LOAN_OFFICER', 'REFERRED', false, null)).toBe(
      false,
    );
  });

  /** Scenarios: One request for an application; Returned by an approver afterwards. */
  it('never a second time, whatever came of the first', () => {
    for (const request of [
      waiting,
      received('CONFIRMED'),
      received('NOT_CONFIRMED'),
      received('UNAVAILABLE'),
    ]) {
      expect(
        canRequestStatements('LOAN_OFFICER', 'REFERRED', true, request),
      ).toBe(false);
    }
  });
});

describe('who may run an analysis again, and when', () => {
  it('a loan officer, on an application in review, when the statements were received and the analysis was not available', () => {
    expect(
      canRunAnalysis('LOAN_OFFICER', 'REFERRED', received('UNAVAILABLE')),
    ).toBe(true);
  });

  /** Scenario: Nothing to run again. */
  it('not an analysis that was made, not before the statements are received, not with no request', () => {
    for (const request of [
      received('CONFIRMED'),
      received('NOT_CONFIRMED'),
      waiting,
      null,
    ]) {
      expect(canRunAnalysis('LOAN_OFFICER', 'REFERRED', request)).toBe(false);
    }
  });

  /** Scenario: An application that has left review. */
  it('in no status but in review: not once the case is recommended, decided or booked', () => {
    for (const status of APPLICATION_STATUSES) {
      expect(
        canRunAnalysis('LOAN_OFFICER', status, received('UNAVAILABLE')),
      ).toBe(status === 'REFERRED');
    }
  });

  it("no other role, and not the borrower's app", () => {
    for (const role of [...STAFF_ROLES, 'CHANNEL_APP']) {
      expect(canRunAnalysis(role, 'REFERRED', received('UNAVAILABLE'))).toBe(
        role === 'LOAN_OFFICER',
      );
    }
  });
});

describe('a report that statements are given', () => {
  const joels = (status: (typeof APPLICATION_STATUSES)[number]) => ({
    status,
    customerReference: 'CUS-0002',
  });

  it('is taken for an application that waits for them, of the customer named', () => {
    expect(
      receiptStep(joels('STATEMENTS_REQUESTED'), 'CUS-0002', waiting),
    ).toBe('PROCEED');
  });

  /** Scenario: Another customer's application. */
  it('is not found for another customer, an applicant with no customer reference, or no application', () => {
    expect(
      receiptStep(joels('STATEMENTS_REQUESTED'), 'CUS-0001', waiting),
    ).toBe('NOT_FOUND');
    expect(
      receiptStep(
        { status: 'STATEMENTS_REQUESTED', customerReference: null },
        'CUS-0002',
        waiting,
      ),
    ).toBe('NOT_FOUND');
    expect(receiptStep(null, 'CUS-0002', null)).toBe('NOT_FOUND');
  });

  it("says nothing of another customer's application, even one whose statements were received", () => {
    expect(
      receiptStep(joels('REFERRED'), 'CUS-0001', received('CONFIRMED')),
    ).toBe('NOT_FOUND');
  });

  /** Scenario: Statements nobody asked for. */
  it('is refused in every status when none were asked for', () => {
    for (const status of APPLICATION_STATUSES) {
      expect(receiptStep(joels(status), 'CUS-0002', null)).toBe('WRONG_STATE');
    }
  });

  /** Scenario: Reported twice. */
  it('is answered as it stands once the statements were received, whatever the status now', () => {
    for (const status of APPLICATION_STATUSES) {
      expect(
        receiptStep(joels(status), 'CUS-0002', received('UNAVAILABLE')),
      ).toBe('ALREADY_RECEIVED');
    }
  });
});
