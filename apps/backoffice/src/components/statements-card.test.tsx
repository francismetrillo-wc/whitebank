// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { StatementActions, StatementRequest } from "@/lib/statements";
import { StatementAnalysis, StatementsCard } from "./statements-card";

/**
 * Spec: openspec/specs/statement-request, "The console shows the request,
 * the wait and the analysis".
 */
const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";
const NOTHING: StatementActions = { canRequest: false, canRunAnalysis: false };
const waiting: StatementRequest = {
  months: 3,
  requestedBy: { id: "paolo-id", fullName: "Paolo Tan" },
  requestedAt: "2026-12-01T02:00:00.000Z",
  receivedAt: null,
  analysis: null,
};
const confirmed: StatementRequest = {
  ...waiting,
  receivedAt: "2026-12-01T04:00:00.000Z",
  analysis: {
    result: "CONFIRMED",
    monthsCovered: 3,
    averageMonthlyIncomeCentavos: 5_480_000,
    declaredMonthlyIncomeCentavos: 5_600_000,
    tolerancePercent: 10,
    policyVersion: "v2",
    accountReference: "SAV-10007356",
    provider: { provider: "simulated-customer-profile", mode: "simulated" },
    analysedAt: "2026-12-01T04:00:00.000Z",
  },
};
const notAvailable: StatementRequest = {
  ...confirmed,
  analysis: {
    ...confirmed.analysis!,
    result: "UNAVAILABLE",
    monthsCovered: null,
    averageMonthlyIncomeCentavos: null,
    accountReference: null,
    provider: null,
  },
};
const card = (
  statements: StatementRequest | null | undefined,
  statementActions: StatementActions | undefined = NOTHING,
) =>
  render(
    <StatementsCard
      application={{ id: APP, statements, statementActions }}
      runAnalysisAction={async () => {}}
    />,
  );
const text = (testId: string) => screen.getByTestId(testId).textContent;

afterEach(cleanup);

describe("StatementsCard", () => {
  it("draws nothing in edition 1.0, where an application carries no statements part", () => {
    expect(card(undefined, undefined).container.innerHTML).toBe("");
  });

  it("draws nothing when none were asked for and this user may not ask", () => {
    expect(card(null).container.innerHTML).toBe("");
  });

  it("offers a loan officer the request, as a link to the page where it is confirmed", () => {
    card(null, { canRequest: true, canRunAnalysis: false });

    expect(text("no-statements")).toBe(
      "No bank statements have been asked for.",
    );
    expect(
      screen
        .getByRole("link", { name: "Request bank statements" })
        .getAttribute("href"),
    ).toBe(`/applications/${APP}/statements/request`);
    expect(screen.queryByTestId("run-analysis")).toBeNull();
  });

  it("shows a request that waits for the borrower, and offers nothing", () => {
    card(waiting);

    expect(text("statements-asked")).toContain(
      "Paolo Tan asked for the last 3 months of bank statements",
    );
    expect(text("statements-state")).toContain(
      "Waiting for the borrower to give them in the app.",
    );
    expect(screen.queryByTestId("statement-analysis")).toBeNull();
    expect(screen.queryByTestId("statement-actions")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows the analysis as the API returned it, marked as simulated", () => {
    card(confirmed);

    expect(text("statements-state")).toContain("Received from the borrower");
    expect(text("analysis-result")).toBe("Income confirmed");
    expect(
      screen.getByTestId("analysis-result").getAttribute("data-tone"),
    ).toBe("good");
    expect(text("analysis-simulated")).toBe("Simulated");
    expect(text("analysis-months")).toContain("3 of 3");
    expect(text("analysis-average")).toContain("₱54,800.00");
    expect(text("analysis-declared")).toContain("₱56,000.00");
    expect(text("analysis-account")).toContain("ending 7356");
    expect(text("analysis-explanation")).toContain(
      "at most 10% above the statements' average (policy v2)",
    );
  });

  it("offers nothing the API did not: no request beside a request already made", () => {
    card(confirmed);

    expect(
      screen.queryByRole("link", { name: "Request bank statements" }),
    ).toBeNull();
    expect(screen.queryByTestId("run-analysis")).toBeNull();
  });

  it("does not say an analysis can be run again to a user the API says may not: the case has left review", () => {
    card(notAvailable, { canRequest: false, canRunAnalysis: false });

    expect(text("analysis-result")).toBe("Analysis not available");
    expect(text("analysis-explanation")).toContain(
      "so the statements were not analysed.",
    );
    expect(text("analysis-explanation")).not.toContain("run again");
    expect(screen.queryByTestId("run-analysis")).toBeNull();
  });

  it("says an analysis is not available, and offers to run it again to a user the API says may", () => {
    card(notAvailable, { canRequest: false, canRunAnalysis: true });

    expect(text("analysis-result")).toBe("Analysis not available");
    expect(text("analysis-explanation")).toContain(
      "The analysis can be run again.",
    );
    expect(screen.queryByTestId("analysis-simulated")).toBeNull();
    expect(screen.queryByTestId("analysis-average")).toBeNull();
    expect(
      within(screen.getByTestId("run-analysis")).getByRole("button", {
        name: "Run the analysis again",
      }),
    ).toBeTruthy();
  });

  it("does not offer to run it again to a user the API says may not", () => {
    card(notAvailable, NOTHING);

    expect(text("analysis-result")).toBe("Analysis not available");
    expect(screen.queryByTestId("run-analysis")).toBeNull();
  });
});

describe("StatementAnalysis", () => {
  it("draws nothing for statements that are not yet analysed", () => {
    const { container } = render(<StatementAnalysis statements={waiting} />);

    expect(container.innerHTML).toBe("");
  });

  it("says in words, and not by colour alone, that an income was not confirmed", () => {
    render(
      <StatementAnalysis
        statements={{
          ...confirmed,
          analysis: { ...confirmed.analysis!, result: "NOT_CONFIRMED" },
        }}
      />,
    );

    expect(text("analysis-result")).toBe("Income not confirmed");
    expect(text("analysis-explanation")).toContain(
      "The statements do not bear out the income declared.",
    );
  });
});
