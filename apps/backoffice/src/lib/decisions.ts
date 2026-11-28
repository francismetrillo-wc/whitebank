import { formatCentavos, formatDateTime } from "./format";

/**
 * A credit decision as the console sees it. These shapes are the console's
 * copy of what the API returns (kept in step with
 * apps/api/src/decisioning/policy/policy.types.ts and decision.views.ts).
 *
 * The console reads a decision. It never computes one: every figure, rule
 * result and sentence shown comes from the API as it is (ADR-002).
 */

export type Outcome = "APPROVE" | "REFER" | "DECLINE";

export type RuleOutcome =
  "PASSED" | "FAILED" | "TRIGGERED" | "NOT_TRIGGERED" | "NOT_EVALUATED";

/** What came back from asking a service: its answer, or that it did not answer. */
export type Asked =
  | {
      status: "ANSWERED";
      answer: { provider: { provider: string; mode: string } };
    }
  | { status: "UNAVAILABLE"; reason: string };

/** The whole of what a policy returns. */
export interface DecisionResult {
  policyVersion: string;
  outcome: Outcome;
  /** False when a service did not answer. */
  complete: boolean;
  score: number | null;
  grade: string | null;
  scoreParts: { part: string; label: string; points: number }[];
  rules: {
    id: string;
    kind: "KNOCKOUT" | "TRIGGER";
    name: string;
    result: RuleOutcome;
    value: string | null;
  }[];
  reasons: { code: string; text: string }[];
  recommendedTerms: { amountCentavos: number; tenorMonths: number } | null;
  pricing: { grade: string; monthlyRateBp: number } | null;
}

/** One decision record. */
export interface Decision extends DecisionResult {
  id: string;
  /** 1 for the application's first decision. */
  sequence: number;
  decidedAt: string;
  simulated: boolean;
  inputs: {
    decisionDate: string;
    screening: Asked;
    bureau: Asked;
    /** Edition 2.0, under policy v2: what the fraud check answered. */
    fraud?: Asked;
    /** Edition 2.0, under policy v2: what the customer profile service answered. */
    incomeOnFile?: Asked;
  };
}

/** What the API reports for a replay. */
export interface Replay {
  recordId: string;
  policyVersion: string;
  matches: boolean;
  stored: DecisionResult;
  replayed: DecisionResult;
}

const OUTCOME_LABELS: Record<Outcome, string> = {
  APPROVE: "Approved automatically",
  REFER: "Referred for review",
  DECLINE: "Declined",
};

/** An outcome the console does not know is shown as it is, not hidden. */
export function outcomeLabel(outcome: string): string {
  return OUTCOME_LABELS[outcome as Outcome] ?? outcome;
}

const RULE_RESULT_LABELS: Record<RuleOutcome, string> = {
  PASSED: "Passed",
  FAILED: "Failed",
  TRIGGERED: "Triggered",
  NOT_TRIGGERED: "Not triggered",
  NOT_EVALUATED: "Not evaluated",
};

/**
 * "1.20% a month" from 120 basis points. Whole-number arithmetic: a rate is
 * never turned into a fraction (ADR-001 R2).
 */
export function monthlyRateText(basisPoints: number): string {
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0) {
    throw new RangeError(
      `A rate must be a whole number of basis points, received ${basisPoints}`,
    );
  }
  const hundredths = basisPoints % 100;
  const whole = (basisPoints - hundredths) / 100;
  return `${whole}.${String(hundredths).padStart(2, "0")}% a month`;
}

/** "Score 742, grade A", or that there is none. */
export function scoreText(result: {
  score: number | null;
  grade: string | null;
}): string {
  return result.score === null
    ? "No score was calculated."
    : `Score ${result.score}, grade ${result.grade}`;
}

const SERVICES: {
  input: "bureau" | "screening" | "fraud" | "incomeOnFile";
  name: string;
}[] = [
  { input: "bureau", name: "credit bureau" },
  { input: "screening", name: "screening service" },
  // Asked in edition 2.0 only; a decision of edition 1.0 has neither.
  { input: "fraud", name: "fraud check" },
  { input: "incomeOnFile", name: "customer profile service" },
];

/** A list in words: "a", "a and b", "a, b and c". */
const listed = (items: string[]): string =>
  items.length <= 1
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/**
 * What a decision is made from, for the head of the Decision card. A
 * decision under policy v2 was also given the fraud check's answer and the
 * income on file.
 */
export function decisionBasis(
  decision: Pick<Decision, "inputs"> | null | undefined,
): string {
  const alsoAsked =
    decision?.inputs.fraud !== undefined ||
    decision?.inputs.incomeOnFile !== undefined;
  return alsoAsked
    ? "Made by the system from the application, the applicant on file and the answers of the simulated screening service, credit bureau, fraud check and customer profile service."
    : "Made by the system from the application, the applicant on file and the answers of the simulated screening service and credit bureau.";
}

const WHY_NOT: Record<string, string> = {
  OUTAGE: "it was unavailable",
  TIMEOUT: "it took too long to answer",
  ERROR: "it failed",
};

/** One sentence for each service that did not answer when the decision was made. */
export function missingServices(decision: Pick<Decision, "inputs">): string[] {
  return SERVICES.flatMap(({ input, name }) => {
    const asked = decision.inputs[input];
    if (asked?.status !== "UNAVAILABLE") return [];
    return [
      `The ${name} did not answer: ${WHY_NOT[asked.reason] ?? "no answer came back"}.`,
    ];
  });
}

/** The providers that answered, by their own name, for the "simulated" line. */
export function answeringProviders(
  decision: Pick<Decision, "inputs">,
): string[] {
  return SERVICES.flatMap(({ input }) => {
    const asked = decision.inputs[input];
    return asked?.status === "ANSWERED" ? [asked.answer.provider.provider] : [];
  });
}

/** The providers that answered, as one phrase: "a and b", "a, b and c". */
export const answeringProvidersText = (
  decision: Pick<Decision, "inputs">,
): string => listed(answeringProviders(decision));

/** A decision as the page shows it: every part already in words. */
export interface DecisionDescription {
  title: string;
  outcome: string;
  score: string;
  scored: boolean;
  parts: { label: string; points: string }[];
  reasons: { code: string; text: string }[];
  rules: {
    id: string;
    kind: string;
    name: string;
    result: string;
    value: string;
    /** A failed knockout or a triggered referral: what a reviewer looks at first. */
    attention: boolean;
  }[];
  recommended: string | null;
  price: string | null;
  policy: string;
  decidedAt: string;
  simulated: boolean;
  missing: string[];
}

export function describeDecision(decision: Decision): DecisionDescription {
  return {
    title: `Decision ${decision.sequence}`,
    outcome: outcomeLabel(decision.outcome),
    score: scoreText(decision),
    scored: decision.score !== null,
    parts: decision.scoreParts.map((part) => ({
      label: part.label,
      // The starting points are a figure; every other part is added or taken away.
      points:
        part.part === "BASE" || part.points <= 0
          ? String(part.points)
          : `+${part.points}`,
    })),
    reasons: decision.reasons,
    rules: decision.rules.map((rule) => ({
      id: rule.id,
      kind: rule.kind === "KNOCKOUT" ? "Knockout" : "Referral trigger",
      name: rule.name,
      result: RULE_RESULT_LABELS[rule.result] ?? rule.result,
      value: rule.value ?? "—",
      attention: rule.result === "FAILED" || rule.result === "TRIGGERED",
    })),
    recommended: decision.recommendedTerms
      ? `${formatCentavos(decision.recommendedTerms.amountCentavos)} over ${decision.recommendedTerms.tenorMonths} months`
      : null,
    price: decision.pricing
      ? `${monthlyRateText(decision.pricing.monthlyRateBp)} (grade ${decision.pricing.grade})`
      : null,
    policy: `Policy ${decision.policyVersion}`,
    decidedAt: formatDateTime(decision.decidedAt),
    simulated: decision.simulated,
    missing: missingServices(decision),
  };
}

/**
 * Whether the page offers to run the decision, and in what words. The API
 * says whether it may be run (`canRunDecision`); the console only chooses
 * the wording, by whether a decision exists yet.
 */
export function runDecisionOffer(application: {
  canRunDecision: boolean;
  decisionCount: number;
}): { label: string; explanation: string } | null {
  if (!application.canRunDecision) return null;
  return application.decisionCount === 0
    ? {
        label: "Run the decision",
        explanation:
          "The application was submitted, but its decision did not run, so nothing has been decided. Run it now.",
      }
    : {
        label: "Run the decision again",
        explanation:
          "This decision was made without a service that did not answer. Once the service is back, run the decision again.",
      };
}

/**
 * The ways a request to run the decision can go wrong, as the page's
 * address carries them. There is no "it worked" among them, on purpose: an
 * address can be typed or passed on, so it must never be able to say that
 * something was done. When a run works, the page shows the new decision and
 * the history shows who asked, and those are read from the API.
 */
export const RUN_PROBLEMS = ["refused", "failed", "unreachable"] as const;
export type RunProblem = (typeof RUN_PROBLEMS)[number];

/** What the page says after a request to run the decision did not go through. */
export function runNotice(
  result: string | undefined,
): { tone: "bad"; text: string } | null {
  switch (result) {
    case "refused":
      return {
        tone: "bad",
        text: "The decision cannot be run again for this application. This page shows the decision it now has.",
      };
    case "failed":
      return {
        tone: "bad",
        text: "The lending service failed while running the decision. This page shows the application as it is now.",
      };
    case "unreachable":
      return {
        tone: "bad",
        text: "The lending service did not answer, so it is not known whether the decision was run. This page shows the application as it is now.",
      };
    default:
      return null;
  }
}

/** How asking for a replay ended. */
export type ReplayOutcome =
  | { state: "replayed"; decision: Decision; replay: Replay }
  | { state: "not-found" }
  | { state: "unavailable" };

/** What the page says about a replay. */
export function replayNotice(outcome: ReplayOutcome): {
  tone: "good" | "bad";
  text: string;
} {
  if (outcome.state === "not-found") {
    return {
      tone: "bad",
      text: "The decision record to replay was not found for this application.",
    };
  }
  if (outcome.state === "unavailable") {
    return {
      tone: "bad",
      text: "The replay could not be made: the lending service did not answer. Try again in a moment.",
    };
  }
  const { decision, replay } = outcome;
  return replay.matches
    ? {
        tone: "good",
        text: `Replay of decision ${decision.sequence}: it matches the stored decision. Policy ${replay.policyVersion}, run again on the inputs stored with the decision, gives the same result in every part (${outcomeLabel(replay.replayed.outcome)}; ${scoreText(replay.replayed)}).`,
      }
    : {
        tone: "bad",
        text: `Replay of decision ${decision.sequence}: it does NOT match the stored decision. Stored: ${outcomeLabel(replay.stored.outcome)}; ${scoreText(replay.stored)}. Replayed with policy ${replay.policyVersion}: ${outcomeLabel(replay.replayed.outcome)}; ${scoreText(replay.replayed)}.`,
      };
}
