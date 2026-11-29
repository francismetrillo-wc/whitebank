import { describe, expect, it } from "vitest";
import {
  describeStatements,
  resultTone,
  resultWords,
  type StatementAnalysis,
  statementNotice,
  type StatementRequest,
  statementRequestHref,
} from "./statements";

/** Spec: openspec/specs/statement-request, the console's requirement. */
const analysis = (
  overrides: Partial<StatementAnalysis> = {},
): StatementAnalysis => ({
  result: "CONFIRMED",
  monthsCovered: 3,
  averageMonthlyIncomeCentavos: 5_480_000,
  declaredMonthlyIncomeCentavos: 5_600_000,
  tolerancePercent: 10,
  policyVersion: "v2",
  accountReference: "SAV-10007356",
  provider: { provider: "simulated-customer-profile", mode: "simulated" },
  analysedAt: "2026-12-01T04:00:00.000Z",
  ...overrides,
});
const request = (
  overrides: Partial<StatementRequest> = {},
): StatementRequest => ({
  months: 3,
  requestedBy: { id: "paolo-id", fullName: "Paolo Tan" },
  requestedAt: "2026-12-01T02:00:00.000Z",
  receivedAt: "2026-12-01T04:00:00.000Z",
  analysis: analysis(),
  ...overrides,
});
const notAvailable = analysis({
  result: "UNAVAILABLE",
  monthsCovered: null,
  averageMonthlyIncomeCentavos: null,
  accountReference: null,
  provider: null,
});
const facts = (statements: StatementRequest) =>
  Object.fromEntries(
    describeStatements(statements).analysis!.facts.map((fact) => [
      fact.testId,
      `${fact.label}: ${fact.value}`,
    ]),
  );

describe("the words for an analysis", () => {
  /** Scenario: The words for an analysis. */
  it.each([
    ["CONFIRMED", "Income confirmed", "good"],
    ["NOT_CONFIRMED", "Income not confirmed", "bad"],
    ["UNAVAILABLE", "Analysis not available", "waiting"],
  ])("%s reads %j, in the %s tone", (result, words, tone) => {
    expect(resultWords(result)).toBe(words);
    expect(resultTone(result)).toBe(tone);
  });

  it("shows a result the console does not know as it is, in the plain tone", () => {
    expect(resultWords("ON_HOLD")).toBe("ON_HOLD");
    expect(resultTone("ON_HOLD")).toBe("plain");
  });
});

describe("describeStatements", () => {
  it("says who asked, for how many months and when, and that the request went through the app", () => {
    expect(describeStatements(request()).asked).toBe(
      "Paolo Tan asked for the last 3 months of bank statements on Dec 1, 2026, 10:00:00 AM, through the WhiteBank app (simulated).",
    );
  });

  it("says that it waits for the borrower, and has no analysis, until the statements arrive", () => {
    const waiting = describeStatements(
      request({ receivedAt: null, analysis: null }),
    );

    expect(waiting.state).toBe(
      "Waiting for the borrower to give them in the app. Nothing can be recommended until they arrive.",
    );
    expect(waiting.analysis).toBeNull();
  });

  it("says when they were received, and that no file is kept", () => {
    expect(describeStatements(request()).state).toBe(
      "Received from the borrower on Dec 1, 2026, 12:00:00 PM. No file is uploaded or kept: the statements are the bank's own records of the customer's account.",
    );
  });

  it("gives a confirmed analysis its figures as the API returned them, and that it is simulated", () => {
    const described = describeStatements(request());

    expect(described.analysis).toMatchObject({
      result: "Income confirmed",
      tone: "good",
      simulated: true,
      explanation:
        "The statements bear out the income declared. A declared income may be at most 10% above the statements' average (policy v2).",
    });
    expect(facts(request())).toEqual({
      "analysis-months": "Months covered: 3 of 3",
      "analysis-average":
        "Average monthly income in the statements: ₱54,800.00",
      "analysis-declared": "Declared monthly income: ₱56,000.00",
      "analysis-account": "Account: Savings account ending 7356",
      "analysis-when":
        "Analysed: Dec 1, 2026, 12:00:00 PM, by simulated-customer-profile",
    });
  });

  it("says an income was not confirmed, with the same figures", () => {
    const described = describeStatements(
      request({
        analysis: analysis({
          result: "NOT_CONFIRMED",
          monthsCovered: 2,
          averageMonthlyIncomeCentavos: 9_000_000,
        }),
      }),
    );

    expect(described.analysis).toMatchObject({
      result: "Income not confirmed",
      tone: "bad",
      explanation:
        "The statements do not bear out the income declared. A declared income may be at most 10% above the statements' average (policy v2).",
    });
    expect(described.analysis!.facts[0].value).toBe("2 of 3");
  });

  it("says an analysis is not available and can be run again, and shows no figure it does not have", () => {
    const described = describeStatements(request({ analysis: notAvailable }));

    expect(described.analysis).toMatchObject({
      result: "Analysis not available",
      tone: "waiting",
      simulated: false,
      explanation:
        "The customer profile service gave no answer that could be used, so the statements were not analysed. The analysis can be run again.",
    });
    expect(facts(request({ analysis: notAvailable }))).toEqual({
      "analysis-declared": "Declared monthly income: ₱56,000.00",
    });
  });

  it("uses the tolerance and the policy version the API returned, not ones of its own", () => {
    const described = describeStatements(
      request({
        analysis: analysis({ tolerancePercent: 5, policyVersion: "v3" }),
      }),
    );

    expect(described.analysis!.explanation).toContain(
      "at most 5% above the statements' average (policy v3)",
    );
  });

  it("does not call an analysis simulated when its provider says otherwise", () => {
    const described = describeStatements(
      request({
        analysis: analysis({ provider: { provider: "a-bank", mode: "live" } }),
      }),
    );

    expect(described.analysis!.simulated).toBe(false);
  });
});

describe("statementRequestHref", () => {
  it("is the page where asking is confirmed", () => {
    expect(statementRequestHref("a7a3e776")).toBe(
      "/applications/a7a3e776/statements/request",
    );
  });
});

describe("statementNotice", () => {
  it.each([
    ["refused", "The request was not taken: the application has changed"],
    ["unavailable", "The customer profile service still gave no answer"],
    ["failed", "The lending service failed."],
    ["unreachable", "The lending service could not be reached"],
  ])("says, for %s, what did not go through", (result, start) => {
    const notice = statementNotice(result);
    expect(notice?.tone).toBe("bad");
    expect(notice?.text.startsWith(start)).toBe(true);
  });

  it("says nothing was recorded when the service still gave no answer", () => {
    expect(statementNotice("unavailable")?.text).toContain(
      "Nothing was recorded, and the analysis can be run again.",
    );
  });

  it("says nothing for an address that claims an act, or anything else", () => {
    for (const claimed of [undefined, "", "requested", "confirmed", "1"]) {
      expect(statementNotice(claimed)).toBeNull();
    }
  });
});
