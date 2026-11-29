import type { StatementAnalysis } from '@whitebank/contracts';
import type { ApplicationStatus } from '../applications/application.types';
import type { StaffRole } from '../auth/staff';
import { V2 } from '../decisioning/policy/policy-v2';

/**
 * The rules of a statement request, as pure functions (edition 2.0): who
 * may ask a borrower for bank statements and when, when an analysis may
 * be run again, and whether an analysis bears out the income an applicant
 * declared. No database and no service: the service that uses them is in
 * `statement.service.ts`.
 */

/** The months of statements a loan officer asks for. */
export const STATEMENT_MONTHS = 3;

/**
 * How far above the statements' average a declared income may be and
 * still be confirmed: the tolerance policy v2 allows between a declared
 * income and the income on file, and the version it belongs to. Both are
 * stored with an analysis, so its result can be read again as it was made
 * (ADR-003 R3).
 */
export const INCOME_TOLERANCE = {
  percent: V2.incomeMismatchPercent,
  policyVersion: V2.version,
} as const;

export type AnalysisResult = 'CONFIRMED' | 'NOT_CONFIRMED' | 'UNAVAILABLE';

/** What the service's figures say about a declared income. */
export function resultOf(
  analysis: Pick<
    StatementAnalysis,
    'monthsAsked' | 'monthsCovered' | 'averageMonthlyIncomeCentavos'
  >,
  declaredMonthlyIncomeCentavos: number,
  tolerancePercent: number = INCOME_TOLERANCE.percent,
): 'CONFIRMED' | 'NOT_CONFIRMED' {
  // Fewer months than were asked for confirm nothing, whatever they hold.
  if (analysis.monthsCovered !== analysis.monthsAsked) return 'NOT_CONFIRMED';
  // Whole numbers only (ADR-001 R4): declared <= average * (100 + t) / 100,
  // written without the division. Exactly at the tolerance is confirmed.
  return declaredMonthlyIncomeCentavos * 100 <=
    analysis.averageMonthlyIncomeCentavos * (100 + tolerancePercent)
    ? 'CONFIRMED'
    : 'NOT_CONFIRMED';
}

/** The state of a request, as the rules below need it. */
export interface RequestState {
  receivedAt: Date | null;
  analysisResult: AnalysisResult | null;
}

/**
 * Whether bank statements may be asked for: by a loan officer, on an
 * application that is referred with a complete decision and has never had
 * a request. The same condition, apart from the request, under which a
 * recommendation may be made.
 */
export function canRequestStatements(
  role: string,
  status: ApplicationStatus,
  latestDecisionIsComplete: boolean,
  request: RequestState | null,
): boolean {
  return (
    isLoanOfficer(role) &&
    status === 'REFERRED' &&
    latestDecisionIsComplete &&
    request === null
  );
}

/**
 * Whether the analysis may be run again: by a loan officer, while the
 * application is still in review, when the statements were received and
 * the service gave no answer that could be used. An analysis that was made
 * is never made again, and nothing is added to the evidence of a case that
 * has moved on to a recommendation, a decision or a booking.
 */
export function canRunAnalysis(
  role: string,
  status: ApplicationStatus,
  request: RequestState | null,
): boolean {
  return (
    isLoanOfficer(role) &&
    status === 'REFERRED' &&
    request !== null &&
    request.receivedAt !== null &&
    request.analysisResult === 'UNAVAILABLE'
  );
}

const isLoanOfficer = (role: string): boolean =>
  role === ('LOAN_OFFICER' satisfies StaffRole);

/** Where a report of statements from the borrower's app stands. */
export type ReceiptStep =
  'NOT_FOUND' | 'WRONG_STATE' | 'ALREADY_RECEIVED' | 'PROCEED';

/**
 * What to do with a report that a customer's statements are given: for an
 * application of that customer only; once, while lending waits for them;
 * and answered as it stands when they were received before.
 */
export function receiptStep(
  application: {
    status: ApplicationStatus;
    customerReference: string | null;
  } | null,
  claimedCustomerReference: string,
  request: RequestState | null,
): ReceiptStep {
  if (
    application === null ||
    application.customerReference !== claimedCustomerReference
  ) {
    return 'NOT_FOUND';
  }
  if (request !== null && request.receivedAt !== null)
    return 'ALREADY_RECEIVED';
  if (application.status !== 'STATEMENTS_REQUESTED' || request === null) {
    return 'WRONG_STATE';
  }
  return 'PROCEED';
}
