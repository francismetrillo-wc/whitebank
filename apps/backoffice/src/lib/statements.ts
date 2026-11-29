import { formatCentavos, formatDateTime } from "./format";
import { accountEnding } from "./offers";

/**
 * Bank statements as the console sees them (edition 2.0). These shapes are
 * the console's copy of what the API returns (kept in step with
 * apps/api/src/statements/statement.views.ts). No server-only code here.
 *
 * The console shows what the API holds and offers what the API allows. It
 * decides nothing and calculates nothing: whether statements may be asked
 * for, whether an income is confirmed, and every figure are the API's
 * (ADR-001 R5, ADR-002 R4).
 */

export type AnalysisResult = "CONFIRMED" | "NOT_CONFIRMED" | "UNAVAILABLE";

export interface StatementAnalysis {
  result: AnalysisResult;
  monthsCovered: number | null;
  averageMonthlyIncomeCentavos: number | null;
  declaredMonthlyIncomeCentavos: number;
  tolerancePercent: number;
  policyVersion: string;
  accountReference: string | null;
  provider: { provider: string; mode: string } | null;
  analysedAt: string;
}

export interface StatementRequest {
  months: number;
  requestedBy: { id: string; fullName: string };
  requestedAt: string;
  receivedAt: string | null;
  analysis: StatementAnalysis | null;
}

/** What the signed-in user may do about statements, as the API states it. */
export interface StatementActions {
  canRequest: boolean;
  canRunAnalysis: boolean;
}

/** Where asking for statements is confirmed. */
export const statementRequestHref = (applicationId: string): string =>
  `/applications/${applicationId}/statements/request`;

const RESULT_WORDS: Record<AnalysisResult, string> = {
  CONFIRMED: "Income confirmed",
  NOT_CONFIRMED: "Income not confirmed",
  UNAVAILABLE: "Analysis not available",
};

/** A result the console does not know is shown as it is, not hidden. */
export const resultWords = (result: string): string =>
  RESULT_WORDS[result as AnalysisResult] ?? result;

/** The tone a result is shown in. Its words stay as they are. */
export const resultTone = (
  result: string,
): "good" | "waiting" | "bad" | "plain" =>
  result === "CONFIRMED"
    ? "good"
    : result === "NOT_CONFIRMED"
      ? "bad"
      : result === "UNAVAILABLE"
        ? "waiting"
        : "plain";

/** A request and what came of it, in words. */
export function describeStatements(statements: StatementRequest): {
  /** Who asked, for what and when. */
  asked: string;
  /** Where the request stands. */
  state: string;
  analysis: {
    result: string;
    tone: ReturnType<typeof resultTone>;
    simulated: boolean;
    /** Why the result is what it is, or that there is none. */
    explanation: string;
    facts: { label: string; value: string; testId: string }[];
  } | null;
} {
  const { analysis } = statements;
  const months = `${statements.months} months`;
  return {
    asked: `${statements.requestedBy.fullName} asked for the last ${months} of bank statements on ${formatDateTime(statements.requestedAt)}, through the WhiteBank app (simulated).`,
    state: statements.receivedAt
      ? `Received from the borrower on ${formatDateTime(statements.receivedAt)}. No file is uploaded or kept: the statements are the bank's own records of the customer's account.`
      : "Waiting for the borrower to give them in the app. Nothing can be recommended until they arrive.",
    analysis: analysis
      ? {
          result: resultWords(analysis.result),
          tone: resultTone(analysis.result),
          simulated: analysis.provider?.mode === "simulated",
          explanation: explanationOf(analysis),
          facts: factsOf(statements.months, analysis),
        }
      : null,
  };
}

function explanationOf(analysis: StatementAnalysis): string {
  const rule = `A declared income may be at most ${analysis.tolerancePercent}% above the statements' average (policy ${analysis.policyVersion}).`;
  switch (analysis.result) {
    case "UNAVAILABLE":
      return "The customer profile service gave no answer that could be used, so the statements were not analysed. The analysis can be run again.";
    case "CONFIRMED":
      return `The statements bear out the income declared. ${rule}`;
    case "NOT_CONFIRMED":
      return `The statements do not bear out the income declared. ${rule}`;
    default:
      return rule;
  }
}

function factsOf(
  monthsAsked: number,
  analysis: StatementAnalysis,
): { label: string; value: string; testId: string }[] {
  const facts = [
    {
      label: "Declared monthly income",
      value: formatCentavos(analysis.declaredMonthlyIncomeCentavos),
      testId: "analysis-declared",
    },
  ];
  if (analysis.result === "UNAVAILABLE") return facts;
  return [
    {
      label: "Months covered",
      value:
        analysis.monthsCovered === null
          ? "—"
          : `${analysis.monthsCovered} of ${monthsAsked}`,
      testId: "analysis-months",
    },
    {
      label: "Average monthly income in the statements",
      value:
        analysis.averageMonthlyIncomeCentavos === null
          ? "—"
          : formatCentavos(analysis.averageMonthlyIncomeCentavos),
      testId: "analysis-average",
    },
    ...facts,
    {
      label: "Account",
      value: analysis.accountReference
        ? `Savings account ending ${accountEnding(analysis.accountReference)}`
        : "—",
      testId: "analysis-account",
    },
    {
      label: "Analysed",
      value: `${formatDateTime(analysis.analysedAt)}, by ${analysis.provider?.provider ?? "an unnamed service"}`,
      testId: "analysis-when",
    },
  ];
}

export const STATEMENT_PROBLEMS = [
  "refused",
  "unavailable",
  "failed",
  "unreachable",
] as const;
export type StatementProblem = (typeof STATEMENT_PROBLEMS)[number];

/**
 * What the page says after asking for statements, or running the analysis
 * again, did not go through. Nothing is said when it did: the page shows
 * the request, or the analysis, from what the application now holds.
 */
export function statementNotice(
  result: string | undefined,
): { tone: "bad"; text: string } | null {
  switch (result) {
    case "refused":
      return {
        tone: "bad",
        text: "The request was not taken: the application has changed, or it is not one this can be done for. This page shows the application as it is now.",
      };
    case "unavailable":
      return {
        tone: "bad",
        text: "The customer profile service still gave no answer, so the statements were not analysed. Nothing was recorded, and the analysis can be run again.",
      };
    case "failed":
      return {
        tone: "bad",
        text: "The lending service failed. This page shows the application as it is now.",
      };
    case "unreachable":
      return {
        tone: "bad",
        text: "The lending service could not be reached, so nothing was done. Try again.",
      };
    default:
      return null;
  }
}
