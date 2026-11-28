import type { BureauReport, ScreeningResult } from '@whitebank/contracts';
import type { RatedGrade } from '../../applications/application.types';
import { formatCentavos } from '../../common/centavos';
import { wholeYearsBetween } from './calendar';
import type {
  Asked,
  DecisionInputs,
  DecisionResult,
  Grade,
  Outcome,
  Policy,
  Reason,
  RuleResult,
  ScorePart,
} from './policy.types';
import { reason } from './reason-codes';

/**
 * Policy v1: the decision rules of this release.
 *
 * Everything here is a pure function of its arguments (ADR-003 R1). There
 * is no clock, no database and no service in this file, which is why every
 * boundary below has a one-line test and why a stored decision can be
 * replayed exactly.
 *
 * The numbers are this build's own. They are set so that the PRD's two
 * flows come out as the PRD states them. Changing any of them is a new
 * policy version beside this one, never an edit here (ADR-003 R3).
 */
export const V1 = {
  version: 'v1',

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
} as const;

// ------------------------------------------------------------------ helpers

/** The answer, or null when the service did not answer. */
const answered = <T>(asked: Asked<T>): T | null =>
  asked.status === 'ANSWERED' ? asked.answer : null;

/**
 * "Obligations are above P% of income", decided on whole centavos with no
 * division, so one centavo above the line is above it and exactly on the
 * line is not.
 */
export function debtIsAbove(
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

/**
 * Debt to income as text, to two decimals, for a person to read. Whole-number
 * arithmetic, rounded down. It is never used to decide anything: the rules
 * compare centavos directly.
 */
export function debtToIncomeText(
  obligationsCentavos: number,
  incomeCentavos: number,
): string {
  const hundredths =
    (BigInt(obligationsCentavos) * 10_000n) / BigInt(incomeCentavos);
  const whole = hundredths / 100n;
  const fraction = String(hundredths % 100n).padStart(2, '0');
  return `${whole}.${fraction}%`;
}

export function gradeOf(score: number): Grade {
  return V1.grades.find((band) => score >= band.from)?.grade ?? V1.lowestGrade;
}

/**
 * What a score alone says: approve from 700, refer from 600, decline below.
 * A trigger can turn "approve" into a referral; nothing turns "decline" into
 * anything else.
 */
export function bandOf(score: number): Outcome {
  if (score >= V1.approveFrom) return 'APPROVE';
  if (score >= V1.referFrom) return 'REFER';
  return 'DECLINE';
}

// ---------------------------------------------------------------- knockouts

/**
 * The four knockouts, on whatever data arrived. One whose data did not
 * arrive is "not evaluated", which is never the same as passed.
 */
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
      name: `Age ${V1.minimumAge} to ${V1.maximumAge}`,
      result: passed(age >= V1.minimumAge && age <= V1.maximumAge),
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
      name: `Debt to income at or below ${V1.debtKnockoutPercent}%`,
      result: passed(
        !debtIsAbove(
          application.monthlyObligationsCentavos,
          application.declaredMonthlyIncomeCentavos,
          V1.debtKnockoutPercent,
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

export function bureauFilePoints(bureau: BureauReport): number {
  if (bureau.fileDepth === 'THIN' || bureau.bureauScore === null) {
    return V1.thinFilePoints;
  }
  const score = bureau.bureauScore;
  return (
    V1.bureauPoints.find((band) => score >= band.from)?.points ??
    V1.bureauPointsBelowAllFloors
  );
}

export function debtPoints(
  obligationsCentavos: number,
  incomeCentavos: number,
): number {
  return (
    V1.debtPoints.find((band) =>
      debtIsBelow(obligationsCentavos, incomeCentavos, band.belowPercent),
    )?.points ?? V1.debtPointsOtherwise
  );
}

export function employerPoints(employedSince: string, on: string): number {
  return Math.min(
    wholeYearsBetween(employedSince, on) * V1.pointsPerYearWithEmployer,
    V1.maximumEmployerPoints,
  );
}

function scoreParts(inputs: DecisionInputs, bureau: BureauReport): ScorePart[] {
  const { application, applicant, decisionDate } = inputs;
  return [
    { part: 'BASE', label: 'Base', points: V1.basePoints },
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
      points: bureau.missedPaymentLast12Months ? V1.missedPaymentPoints : 0,
    },
  ];
}

// ----------------------------------------------------------------- triggers

const TRIGGER_NAMES = {
  IDENTITY: 'Identity verified',
  THIN_FILE: 'Credit bureau file is not thin',
  DEBT_REFERRAL: `Debt to income at or below ${V1.debtReferralPercent}%`,
  AMOUNT_LIMIT: 'Amount within the automatic approval limit',
} as const;

const TRIGGER_REASON = {
  IDENTITY: 'R-IDENTITY-UNVERIFIED',
  THIN_FILE: 'R-THIN-FILE',
  DEBT_REFERRAL: 'R-DTI',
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
        V1.debtReferralPercent,
      ),
      debtToIncomeText(
        application.monthlyObligationsCentavos,
        application.declaredMonthlyIncomeCentavos,
      ),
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

export function decideV1(inputs: DecisionInputs): DecisionResult {
  const screening = answered(inputs.screening);
  const bureau = answered(inputs.bureau);
  const complete = screening !== null && bureau !== null;

  // 1. Knockouts, on whatever data arrived. Any failure declines, with only
  //    the codes of the knockouts that failed, and nothing is scored.
  const knockouts = evaluateKnockouts(inputs, screening, bureau);
  const failed = knockouts.filter((rule) => rule.result === 'FAILED');
  if (failed.length > 0) {
    return {
      policyVersion: V1.version,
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
  if (screening === null || bureau === null) {
    const missing: Reason[] = [];
    if (bureau === null) missing.push(reason('R-BUREAU-UNAVAILABLE'));
    if (screening === null) missing.push(reason('R-SCREENING-UNAVAILABLE'));
    return {
      policyVersion: V1.version,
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
  const triggers = evaluateTriggers(inputs, screening, bureau);
  const rules = [...knockouts, ...triggers];

  // 4. Below the referral band: a decline on score, whatever the triggers.
  const band = bandOf(score);
  if (band === 'DECLINE') {
    return {
      policyVersion: V1.version,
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
    policyVersion: V1.version,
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
 */
function recommendedAmount(
  inputs: DecisionInputs,
  triggered: RuleResult[],
): number {
  const caps = [inputs.application.requestedAmountCentavos];
  if (triggered.some((rule) => rule.id === 'THIN_FILE')) {
    caps.push(V1.thinFileRecommendedCapCentavos);
  }
  if (triggered.some((rule) => rule.id === 'AMOUNT_LIMIT')) {
    caps.push(inputs.product.autoApprovalLimitCentavos);
  }
  return Math.min(...caps);
}

export const POLICY_V1: Policy = { version: V1.version, decide: decideV1 };
