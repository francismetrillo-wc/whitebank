import type {
  BureauReport,
  FraudCheckResult,
  ScreeningResult,
} from '@whitebank/contracts';
import type { RatedGrade } from '../../applications/application.types';
import { formatCentavos } from '../../common/centavos';
import { wholeYearsBetween } from './calendar';
import type {
  Asked,
  DecisionInputs,
  DecisionResult,
  Grade,
  IncomeOnFile,
  Outcome,
  Policy,
  Reason,
  RuleResult,
  ScorePart,
} from './policy.types';
import { REASONS } from './reason-codes';

/**
 * Policy v2: the decision rules of edition 2.0 (ADR-005 R2).
 *
 * It is policy v1 with two more referral triggers: a flag from the fraud
 * check, and a declared income well above the income the bank has on file.
 * Both can only refer. Neither declines, and neither softens a decline.
 *
 * This file stands on its own. It imports nothing from policy-v1.ts: a
 * policy is never edited once a decision has been made with it (ADR-003
 * R3), and that file is not touched even to export a helper. v1's rules
 * and numbers are therefore written out again here, and a test
 * (policy-v2.spec.ts) holds the two together: for every combination it
 * tries, with a clear fraud answer and an income on file equal to the
 * declared one, v2 gives what v1 gives but for the version and the two
 * extra rules.
 *
 * Everything here is a pure function of its arguments (ADR-003 R1): no
 * clock, no database, no service.
 */
export const V2 = {
  version: 'v2',

  // Knockouts: any one declines, and no score is calculated.
  minimumAge: 21,
  maximumAge: 65,
  /** Monthly obligations above this share of income decline. */
  debtKnockoutPercent: 50,

  // The scorecard.
  basePoints: 350,
  /** A full file scores by its bureau score: at or above each floor, these points. */
  bureauPoints: [
    { from: 740, points: 235 },
    { from: 700, points: 205 },
    { from: 660, points: 170 },
    { from: 620, points: 130 },
  ],
  bureauPointsBelowAllFloors: 80,
  thinFilePoints: 145,
  /** Obligations below each share of income, these points. */
  debtPoints: [
    { belowPercent: 20, points: 87 },
    { belowPercent: 30, points: 70 },
    { belowPercent: 40, points: 45 },
  ],
  /** From 40% up to the knockout at 50%. */
  debtPointsOtherwise: 15,
  pointsPerYearWithEmployer: 10,
  maximumEmployerPoints: 100,
  missedPaymentPoints: -70,

  // Grades, from the score.
  grades: [
    { from: 740, grade: 'A' },
    { from: 700, grade: 'B' },
    { from: 600, grade: 'C' },
    { from: 560, grade: 'D' },
  ],
  lowestGrade: 'E',

  // Bands.
  approveFrom: 700,
  referFrom: 600,

  // Referral triggers, and the caps they put on the recommended amount.
  /** Monthly obligations above this share of income refer. */
  debtReferralPercent: 40,
  thinFileRecommendedCapCentavos: 10_000_000,
  /**
   * New in v2. A declared income more than this share above the income on
   * file refers. Exactly this much above does not.
   */
  incomeMismatchPercent: 10,
} as const;

/**
 * The reason codes of v2: v1's twelve, with the same sentences, and four
 * more. The order here is the order in which codes are listed on a
 * decision: knockouts, the score decline, services that did not answer,
 * triggers, and last the referral band.
 *
 * v1's table (reason-codes.ts) is left as it is: its sentences are part of
 * v1's results, and a replay of a v1 record compares them.
 */
export const REASONS_V2 = {
  'K-AGE': REASONS['K-AGE'],
  'K-SANCTIONS': REASONS['K-SANCTIONS'],
  'K-DEFAULT': REASONS['K-DEFAULT'],
  'K-DTI': REASONS['K-DTI'],
  'D-SCORE': REASONS['D-SCORE'],
  'R-BUREAU-UNAVAILABLE': REASONS['R-BUREAU-UNAVAILABLE'],
  'R-SCREENING-UNAVAILABLE': REASONS['R-SCREENING-UNAVAILABLE'],
  'R-FRAUD-UNAVAILABLE': 'The fraud check did not answer.',
  'R-PROFILE-UNAVAILABLE': 'The customer profile service did not answer.',
  'R-IDENTITY-UNVERIFIED': REASONS['R-IDENTITY-UNVERIFIED'],
  'R-FRAUD-FLAG': 'The fraud check raised a flag.',
  'R-THIN-FILE': REASONS['R-THIN-FILE'],
  'R-DTI': REASONS['R-DTI'],
  'R-INCOME-MISMATCH':
    'Declared income is more than 10% above the income on file.',
  'R-AMOUNT': REASONS['R-AMOUNT'],
  'R-SCORE-BAND': REASONS['R-SCORE-BAND'],
} as const;

export type ReasonCodeV2 = keyof typeof REASONS_V2;
export const REASON_CODES_V2 = Object.keys(REASONS_V2) as ReasonCodeV2[];

const reason = (code: ReasonCodeV2): Reason => ({
  code,
  text: REASONS_V2[code],
});

// ------------------------------------------------------------------ helpers

/** The answer, or null when the service did not answer. */
const answered = <T>(asked: Asked<T>): T | null =>
  asked.status === 'ANSWERED' ? asked.answer : null;

/**
 * "Obligations are above P% of income", decided on whole centavos with no
 * division, so one centavo above the line is above it and exactly on the
 * line is not.
 */
function debtIsAbove(
  obligationsCentavos: number,
  incomeCentavos: number,
  percent: number,
): boolean {
  return obligationsCentavos * 100 > percent * incomeCentavos;
}

function debtIsBelow(
  obligationsCentavos: number,
  incomeCentavos: number,
  percent: number,
): boolean {
  return obligationsCentavos * 100 < percent * incomeCentavos;
}

/** Debt to income as text, to two decimals, rounded down. For a person to read. */
function debtToIncomeText(
  obligationsCentavos: number,
  incomeCentavos: number,
): string {
  const hundredths =
    (BigInt(obligationsCentavos) * 10_000n) / BigInt(incomeCentavos);
  const whole = hundredths / 100n;
  const fraction = String(hundredths % 100n).padStart(2, '0');
  return `${whole}.${fraction}%`;
}

/**
 * "The declared income is more than P% above the income on file", decided
 * on whole centavos with no division: declared × 100 against on file ×
 * (100 + P). Exactly P% above is not a mismatch; one centavo more is.
 */
export function incomeIsAbove(
  declaredCentavos: number,
  onFileCentavos: number,
  percent: number,
): boolean {
  return (
    BigInt(declaredCentavos) * 100n >
    BigInt(onFileCentavos) * BigInt(100 + percent)
  );
}

function gradeOf(score: number): Grade {
  return V2.grades.find((band) => score >= band.from)?.grade ?? V2.lowestGrade;
}

function bandOf(score: number): Outcome {
  if (score >= V2.approveFrom) return 'APPROVE';
  if (score >= V2.referFrom) return 'REFER';
  return 'DECLINE';
}

// ---------------------------------------------------------------- knockouts

function evaluateKnockouts(
  inputs: DecisionInputs,
  screening: ScreeningResult | null,
  bureau: BureauReport | null,
): RuleResult[] {
  const { application, applicant, decisionDate } = inputs;
  const age = wholeYearsBetween(applicant.dateOfBirth, decisionDate);
  const debt = debtToIncomeText(
    application.monthlyObligationsCentavos,
    application.declaredMonthlyIncomeCentavos,
  );
  const passed = (ok: boolean) => (ok ? 'PASSED' : 'FAILED');

  return [
    {
      id: 'AGE',
      kind: 'KNOCKOUT',
      name: `Age ${V2.minimumAge} to ${V2.maximumAge}`,
      result: passed(age >= V2.minimumAge && age <= V2.maximumAge),
      value: `${age} years`,
    },
    {
      id: 'SANCTIONS',
      kind: 'KNOCKOUT',
      name: 'No sanctions or watchlist match',
      result: screening ? passed(!screening.sanctionsMatch) : 'NOT_EVALUATED',
      value: screening ? (screening.sanctionsMatch ? 'Match' : 'Clear') : null,
    },
    {
      id: 'EXISTING_DEFAULT',
      kind: 'KNOCKOUT',
      name: 'No existing default',
      result: bureau ? passed(!bureau.existingDefault) : 'NOT_EVALUATED',
      value: bureau
        ? bureau.existingDefault
          ? 'Default on file'
          : 'None'
        : null,
    },
    {
      id: 'DEBT_CAP',
      kind: 'KNOCKOUT',
      name: `Debt to income at or below ${V2.debtKnockoutPercent}%`,
      result: passed(
        !debtIsAbove(
          application.monthlyObligationsCentavos,
          application.declaredMonthlyIncomeCentavos,
          V2.debtKnockoutPercent,
        ),
      ),
      value: debt,
    },
  ];
}

const KNOCKOUT_REASON = {
  AGE: 'K-AGE',
  SANCTIONS: 'K-SANCTIONS',
  EXISTING_DEFAULT: 'K-DEFAULT',
  DEBT_CAP: 'K-DTI',
} as const;

// ---------------------------------------------------------------- scorecard

function bureauFilePoints(bureau: BureauReport): number {
  if (bureau.fileDepth === 'THIN' || bureau.bureauScore === null) {
    return V2.thinFilePoints;
  }
  const score = bureau.bureauScore;
  return (
    V2.bureauPoints.find((band) => score >= band.from)?.points ??
    V2.bureauPointsBelowAllFloors
  );
}

function debtPoints(
  obligationsCentavos: number,
  incomeCentavos: number,
): number {
  return (
    V2.debtPoints.find((band) =>
      debtIsBelow(obligationsCentavos, incomeCentavos, band.belowPercent),
    )?.points ?? V2.debtPointsOtherwise
  );
}

function employerPoints(employedSince: string, on: string): number {
  return Math.min(
    wholeYearsBetween(employedSince, on) * V2.pointsPerYearWithEmployer,
    V2.maximumEmployerPoints,
  );
}

function scoreParts(inputs: DecisionInputs, bureau: BureauReport): ScorePart[] {
  const { application, applicant, decisionDate } = inputs;
  return [
    { part: 'BASE', label: 'Base', points: V2.basePoints },
    {
      part: 'BUREAU_FILE',
      label: 'Credit bureau file',
      points: bureauFilePoints(bureau),
    },
    {
      part: 'DEBT_TO_INCOME',
      label: 'Debt to income',
      points: debtPoints(
        application.monthlyObligationsCentavos,
        application.declaredMonthlyIncomeCentavos,
      ),
    },
    {
      part: 'YEARS_WITH_EMPLOYER',
      label: 'Years with the employer',
      points: employerPoints(applicant.employedSince, decisionDate),
    },
    {
      part: 'MISSED_PAYMENT',
      label: 'Missed payment in the last 12 months',
      points: bureau.missedPaymentLast12Months ? V2.missedPaymentPoints : 0,
    },
  ];
}

// ----------------------------------------------------------------- triggers

/** In the order they are listed on a decision. */
const TRIGGER_NAMES = {
  IDENTITY: 'Identity verified',
  FRAUD_FLAG: 'No flag from the fraud check',
  THIN_FILE: 'Credit bureau file is not thin',
  DEBT_REFERRAL: `Debt to income at or below ${V2.debtReferralPercent}%`,
  INCOME_MISMATCH: `Declared income at most ${V2.incomeMismatchPercent}% above the income on file`,
  AMOUNT_LIMIT: 'Amount within the automatic approval limit',
} as const;

const TRIGGER_REASON = {
  IDENTITY: 'R-IDENTITY-UNVERIFIED',
  FRAUD_FLAG: 'R-FRAUD-FLAG',
  THIN_FILE: 'R-THIN-FILE',
  DEBT_REFERRAL: 'R-DTI',
  INCOME_MISMATCH: 'R-INCOME-MISMATCH',
  AMOUNT_LIMIT: 'R-AMOUNT',
} as const;

type TriggerId = keyof typeof TRIGGER_NAMES;
const TRIGGER_IDS = Object.keys(TRIGGER_NAMES) as TriggerId[];

/** The triggers when the decision was already settled, or data was missing. */
const triggersNotEvaluated = (): RuleResult[] =>
  TRIGGER_IDS.map((id) => ({
    id,
    kind: 'TRIGGER',
    name: TRIGGER_NAMES[id],
    result: 'NOT_EVALUATED',
    value: null,
  }));

function evaluateTriggers(
  inputs: DecisionInputs,
  screening: ScreeningResult,
  bureau: BureauReport,
  fraud: FraudCheckResult,
  onFile: IncomeOnFile,
): RuleResult[] {
  const { application, product } = inputs;
  const trigger = (
    id: TriggerId,
    triggered: boolean,
    value: string,
  ): RuleResult => ({
    id,
    kind: 'TRIGGER',
    name: TRIGGER_NAMES[id],
    result: triggered ? 'TRIGGERED' : 'NOT_TRIGGERED',
    value,
  });

  return [
    trigger(
      'IDENTITY',
      !screening.identityVerified,
      screening.identityVerified ? 'Verified' : 'Not verified',
    ),
    trigger('FRAUD_FLAG', fraud.flagged, fraud.flagged ? 'Flagged' : 'Clear'),
    trigger(
      'THIN_FILE',
      bureau.fileDepth === 'THIN',
      bureau.fileDepth === 'THIN' ? 'Thin file' : 'Full file',
    ),
    trigger(
      'DEBT_REFERRAL',
      debtIsAbove(
        application.monthlyObligationsCentavos,
        application.declaredMonthlyIncomeCentavos,
        V2.debtReferralPercent,
      ),
      debtToIncomeText(
        application.monthlyObligationsCentavos,
        application.declaredMonthlyIncomeCentavos,
      ),
    ),
    trigger(
      'INCOME_MISMATCH',
      incomeIsAbove(
        application.declaredMonthlyIncomeCentavos,
        onFile.monthlyIncomeCentavos,
        V2.incomeMismatchPercent,
      ),
      `${formatCentavos(application.declaredMonthlyIncomeCentavos)} declared against ${formatCentavos(onFile.monthlyIncomeCentavos)} on file`,
    ),
    trigger(
      'AMOUNT_LIMIT',
      application.requestedAmountCentavos > product.autoApprovalLimitCentavos,
      `${formatCentavos(application.requestedAmountCentavos)} against a limit of ${formatCentavos(product.autoApprovalLimitCentavos)}`,
    ),
  ];
}

// ----------------------------------------------------------------- decision

/** The part of every result that carries no score. */
const unscored = (): Pick<
  DecisionResult,
  'score' | 'grade' | 'scoreParts' | 'recommendedTerms' | 'pricing'
> => ({
  score: null,
  grade: null,
  scoreParts: [],
  recommendedTerms: null,
  pricing: null,
});

export function decideV2(inputs: DecisionInputs): DecisionResult {
  if (!inputs.fraud || !inputs.incomeOnFile) {
    // A fault in the caller, not a decision: v2 is given both, answered or
    // not. Deciding without them would be deciding as v1 under v2's name.
    throw new Error(
      'Policy v2 needs the fraud check and the income on file among its inputs.',
    );
  }
  const screening = answered(inputs.screening);
  const bureau = answered(inputs.bureau);
  const fraud = answered(inputs.fraud);
  const onFile = answered(inputs.incomeOnFile);
  const complete =
    screening !== null && bureau !== null && fraud !== null && onFile !== null;

  // 1. Knockouts, on whatever data arrived. Any failure declines, with only
  //    the codes of the knockouts that failed, and nothing is scored.
  const knockouts = evaluateKnockouts(inputs, screening, bureau);
  const failed = knockouts.filter((rule) => rule.result === 'FAILED');
  if (failed.length > 0) {
    return {
      policyVersion: V2.version,
      outcome: 'DECLINE',
      complete,
      ...unscored(),
      rules: [...knockouts, ...triggersNotEvaluated()],
      reasons: failed.map((rule) =>
        reason(KNOCKOUT_REASON[rule.id as keyof typeof KNOCKOUT_REASON]),
      ),
    };
  }

  // 2. A service did not answer. Missing data can never approve and never,
  //    by itself, decline (ADR-003 R7): refer, say which service, and claim
  //    nothing else. No score and no triggers, which the full data might
  //    contradict.
  if (
    screening === null ||
    bureau === null ||
    fraud === null ||
    onFile === null
  ) {
    const missing: Reason[] = [];
    if (bureau === null) missing.push(reason('R-BUREAU-UNAVAILABLE'));
    if (screening === null) missing.push(reason('R-SCREENING-UNAVAILABLE'));
    if (fraud === null) missing.push(reason('R-FRAUD-UNAVAILABLE'));
    if (onFile === null) missing.push(reason('R-PROFILE-UNAVAILABLE'));
    return {
      policyVersion: V2.version,
      outcome: 'REFER',
      complete: false,
      ...unscored(),
      rules: [...knockouts, ...triggersNotEvaluated()],
      reasons: missing,
    };
  }

  // 3. Score and grade.
  const parts = scoreParts(inputs, bureau);
  const score = parts.reduce((total, part) => total + part.points, 0);
  const grade = gradeOf(score);
  const triggers = evaluateTriggers(inputs, screening, bureau, fraud, onFile);
  const rules = [...knockouts, ...triggers];

  // 4. Below the referral band: a decline on score, whatever the triggers.
  const band = bandOf(score);
  if (band === 'DECLINE') {
    return {
      policyVersion: V2.version,
      outcome: 'DECLINE',
      complete: true,
      score,
      grade,
      scoreParts: parts,
      rules,
      reasons: [reason('D-SCORE')],
      recommendedTerms: null,
      pricing: null,
    };
  }

  // 5. Triggers refer what the score would approve. The referral band
  //    refers by itself. With neither, it is an approval.
  const triggered = triggers.filter((rule) => rule.result === 'TRIGGERED');
  const reasons = triggered.map((rule) =>
    reason(TRIGGER_REASON[rule.id as TriggerId]),
  );
  if (band === 'REFER') reasons.push(reason('R-SCORE-BAND'));

  // A score of 600 or more is always grade A, B or C, each of which has a rate.
  const ratedGrade = grade as RatedGrade;

  return {
    policyVersion: V2.version,
    outcome: reasons.length === 0 ? 'APPROVE' : 'REFER',
    complete: true,
    score,
    grade,
    scoreParts: parts,
    rules,
    reasons,
    recommendedTerms: {
      amountCentavos: recommendedAmount(inputs, triggered),
      tenorMonths: inputs.application.requestedTenorMonths,
    },
    pricing: {
      grade: ratedGrade,
      monthlyRateBp: inputs.product.monthlyRateBpByGrade[ratedGrade],
    },
  };
}

/**
 * The requested amount, reduced to the cap of each trigger that applies:
 * a fixed cap for a thin file, the automatic approval limit for a large
 * amount. The lowest wins, and a request already below it is not raised.
 * The two triggers v2 adds put no cap on the amount.
 */
function recommendedAmount(
  inputs: DecisionInputs,
  triggered: RuleResult[],
): number {
  const caps = [inputs.application.requestedAmountCentavos];
  if (triggered.some((rule) => rule.id === 'THIN_FILE')) {
    caps.push(V2.thinFileRecommendedCapCentavos);
  }
  if (triggered.some((rule) => rule.id === 'AMOUNT_LIMIT')) {
    caps.push(inputs.product.autoApprovalLimitCentavos);
  }
  return Math.min(...caps);
}

export const POLICY_V2: Policy = { version: V2.version, decide: decideV2 };
