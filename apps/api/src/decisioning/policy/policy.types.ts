import type {
  BureauReport,
  FraudCheckResult,
  ProviderInfo,
  ScreeningResult,
  UnavailableReason,
} from '@whitebank/contracts';
import type { RatedGrade } from '../../applications/application.types';
import type { ReasonCode } from './reason-codes';

/**
 * What came back from asking a service: its answer, or the fact that it did
 * not answer. "Unavailable" is a value the policy has a rule for, not an
 * exception (ADR-003 R6).
 */
export type Asked<T> =
  | { status: 'ANSWERED'; answer: T }
  | { status: 'UNAVAILABLE'; reason: UnavailableReason };

/**
 * Everything a decision may use, and nothing else. A policy is a function of
 * this value alone (ADR-003 R1). It is stored with the decision, which is
 * what makes the decision reproducible.
 */
export interface DecisionInputs {
  /** The calendar date in the Philippines when the decision is made. ISO. */
  decisionDate: string;
  application: {
    requestedAmountCentavos: number;
    requestedTenorMonths: number;
    declaredMonthlyIncomeCentavos: number;
    monthlyObligationsCentavos: number;
  };
  applicant: {
    reference: string;
    /** ISO date. */
    dateOfBirth: string;
    /** ISO date. */
    employedSince: string;
  };
  product: {
    code: string;
    autoApprovalLimitCentavos: number;
    monthlyRateBpByGrade: Record<RatedGrade, number>;
  };
  screening: Asked<ScreeningResult>;
  bureau: Asked<BureauReport>;
  /**
   * What the fraud check answered. Given to policy v2, in edition 2.0;
   * absent from a snapshot made for v1, which never asked.
   */
  fraud?: Asked<FraudCheckResult>;
  /**
   * The income the bank has on file for the customer, from the customer
   * profile service. Given to policy v2, in edition 2.0; absent from a
   * snapshot made for v1.
   */
  incomeOnFile?: Asked<IncomeOnFile>;
}

/** The one figure of a customer's profile that a decision uses. */
export interface IncomeOnFile {
  provider: ProviderInfo;
  /** Integer centavos. */
  monthlyIncomeCentavos: number;
}

export type Outcome = 'APPROVE' | 'REFER' | 'DECLINE';
export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';

export type RuleId =
  | 'AGE'
  | 'SANCTIONS'
  | 'EXISTING_DEFAULT'
  | 'DEBT_CAP'
  | 'IDENTITY'
  | 'THIN_FILE'
  | 'DEBT_REFERRAL'
  | 'AMOUNT_LIMIT'
  // The two triggers policy v2 adds.
  | 'FRAUD_FLAG'
  | 'INCOME_MISMATCH';

/**
 * A knockout passes or fails. A trigger is triggered or not. Either can be
 * "not evaluated": the data it needs did not arrive, or an earlier rule had
 * already settled the decision. Not evaluated is never the same as passed.
 */
export type RuleOutcome =
  'PASSED' | 'FAILED' | 'TRIGGERED' | 'NOT_TRIGGERED' | 'NOT_EVALUATED';

export interface RuleResult {
  id: RuleId;
  kind: 'KNOCKOUT' | 'TRIGGER';
  /** What the rule requires, in words. */
  name: string;
  result: RuleOutcome;
  /** What the rule looked at, for a person to read. Null when not evaluated. */
  value: string | null;
}

export type ScorePartId =
  | 'BASE'
  | 'BUREAU_FILE'
  | 'DEBT_TO_INCOME'
  | 'YEARS_WITH_EMPLOYER'
  | 'MISSED_PAYMENT';

export interface ScorePart {
  part: ScorePartId;
  label: string;
  points: number;
}

/**
 * A code a decision can carry: one of v1's (reason-codes.ts, which is left
 * as it is), or one of the four policy v2 adds (policy-v2.ts).
 */
export type AnyReasonCode =
  | ReasonCode
  | 'R-FRAUD-UNAVAILABLE'
  | 'R-PROFILE-UNAVAILABLE'
  | 'R-FRAUD-FLAG'
  | 'R-INCOME-MISMATCH';

export interface Reason {
  code: AnyReasonCode;
  text: string;
}

/** The whole of a decision. Stored as it is, and compared whole on a replay. */
export interface DecisionResult {
  policyVersion: string;
  outcome: Outcome;
  /** False when a service did not answer. Such a decision can be made again. */
  complete: boolean;
  score: number | null;
  grade: Grade | null;
  /** Empty when no score was calculated. */
  scoreParts: ScorePart[];
  rules: RuleResult[];
  /** Why it was declined or referred. Empty for an approval. */
  reasons: Reason[];
  recommendedTerms: { amountCentavos: number; tenorMonths: number } | null;
  pricing: { grade: RatedGrade; monthlyRateBp: number } | null;
}

/**
 * One version of the decision rules. Never edited once a decision has been
 * made with it: a change is a new version (ADR-003 R3).
 */
export interface Policy {
  readonly version: string;
  decide(inputs: DecisionInputs): DecisionResult;
}
