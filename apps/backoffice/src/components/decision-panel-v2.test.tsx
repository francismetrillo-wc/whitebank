// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Decision } from "@/lib/decisions";
import { mariaApproval } from "@/test-support/decisions";
import { DecisionPanel } from "./decision-panel";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    "data-testid": testId,
  }: {
    href: string;
    children: React.ReactNode;
    "data-testid"?: string;
  }) => (
    <a href={href} data-testid={testId}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);
const text = (testId: string) => screen.getByTestId(testId).textContent;
const rules = () =>
  within(screen.getByTestId("decision-rules"))
    .getAllByTestId("decision-rule")
    .map((row) => row.textContent ?? "");
const reasons = () =>
  within(screen.getByTestId("decision-reasons"))
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");

/** The two triggers policy v2 adds, as the API returns them. */
const fraudRule = (flagged = false) => ({
  id: "FRAUD_FLAG",
  kind: "TRIGGER" as const,
  name: "No flag from the fraud check",
  result: flagged ? ("TRIGGERED" as const) : ("NOT_TRIGGERED" as const),
  value: flagged ? "Flagged" : "Clear",
});
const incomeRule = (declared = "₱78,000.00", triggered = false) => ({
  id: "INCOME_MISMATCH",
  kind: "TRIGGER" as const,
  name: "Declared income at most 10% above the income on file",
  result: triggered ? ("TRIGGERED" as const) : ("NOT_TRIGGERED" as const),
  value: `${declared} declared against ₱78,000.00 on file`,
});

/** Maria Santos, referred under v2 for a declared income of ₱85,800.01. */
const incomeMismatch: Decision = {
  ...mariaApproval,
  policyVersion: "v2",
  outcome: "REFER",
  rules: [...mariaApproval.rules, fraudRule(), incomeRule("₱85,800.01", true)],
  reasons: [
    {
      code: "R-INCOME-MISMATCH",
      text: "Declared income is more than 10% above the income on file.",
    },
  ],
};

/** Maria Santos, referred under v2 because the fraud check did not answer. */
const fraudUnavailable: Decision = {
  ...mariaApproval,
  policyVersion: "v2",
  outcome: "REFER",
  complete: false,
  score: null,
  grade: null,
  scoreParts: [],
  recommendedTerms: null,
  pricing: null,
  rules: [
    ...mariaApproval.rules.map((rule) =>
      rule.kind === "TRIGGER"
        ? { ...rule, result: "NOT_EVALUATED" as const, value: null }
        : rule,
    ),
    { ...fraudRule(), result: "NOT_EVALUATED" as const, value: null },
    { ...incomeRule(), result: "NOT_EVALUATED" as const, value: null },
  ],
  reasons: [
    { code: "R-FRAUD-UNAVAILABLE", text: "The fraud check did not answer." },
  ],
};

/**
 * Spec: openspec/changes/add-borrower-journey/specs/credit-decision,
 * "Console decision view of version 2".
 */
describe("DecisionPanel, for a decision made under policy v2", () => {
  it("an income mismatch: referred, the code with its sentence, the rule triggered with both incomes, the fraud flag not triggered, and policy v2", () => {
    render(<DecisionPanel decision={incomeMismatch} replayHref="/replay-me" />);

    expect(text("decision-outcome")).toBe("Referred for review");
    expect(text("decision-policy")).toBe("Policy v2");
    expect(text("decision-score")).toBe("Score 742, grade A");
    expect(reasons()).toEqual([
      "R-INCOME-MISMATCHDeclared income is more than 10% above the income on file.",
    ]);

    const income = rules().find((row) => row.includes("Declared income"));
    expect(income).toContain(
      "Declared income at most 10% above the income on file",
    );
    expect(income).toContain("₱85,800.01 declared against ₱78,000.00 on file");
    expect(income).toContain("Triggered");
    const fraud = rules().find((row) => row.includes("fraud check"));
    expect(fraud).toContain("No flag from the fraud check");
    expect(fraud).toContain("Clear");
    expect(fraud).toContain("Not triggered");
  });

  it("a fraud check that did not answer: the code with its sentence, no score, and both new rules not evaluated", () => {
    render(
      <DecisionPanel decision={fraudUnavailable} replayHref="/replay-me" />,
    );

    expect(text("decision-policy")).toBe("Policy v2");
    expect(reasons()).toEqual([
      "R-FRAUD-UNAVAILABLEThe fraud check did not answer.",
    ]);
    expect(text("decision-score")).toBe("No score was calculated.");
    expect(screen.queryByTestId("score-parts")).toBeNull();
    for (const name of ["fraud check", "Declared income"]) {
      expect(rules().find((row) => row.includes(name))).toContain(
        "Not evaluated",
      );
    }
  });
});
