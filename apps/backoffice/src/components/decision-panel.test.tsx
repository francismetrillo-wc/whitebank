// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HistoryEntry } from "@/lib/applications";
import {
  bureauOutageReferral,
  joelReferral,
  mariaApproval,
  ramonDecline,
} from "@/test-support/decisions";
import { CaseHistory } from "./case-history";
import { DecisionPanel } from "./decision-panel";

// A link is an anchor here: the test is about what the page says, not about
// how Next.js moves between pages.
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
    "data-testid": testId,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
    "data-testid"?: string;
  }) => (
    <a href={href} className={className} data-testid={testId}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

const text = (testId: string) => screen.getByTestId(testId).textContent;

/** Spec: openspec/specs/credit-decision/spec.md, "Console decision view". */
describe("DecisionPanel", () => {
  /** Scenario: An approval in the console. */
  it("shows Maria Santos's approval: the outcome, 742, grade A, policy v1, Simulated and the make-up of the score", () => {
    render(<DecisionPanel decision={mariaApproval} replayHref="/replay-me" />);

    expect(text("decision-outcome")).toBe("Approved automatically");
    expect(text("decision-score")).toBe("Score 742, grade A");
    expect(text("decision-policy")).toBe("Policy v1");
    expect(text("decision-simulated")).toBe("Simulated");
    const parts = within(screen.getByTestId("score-parts"))
      .getAllByRole("row")
      .map((row) => row.textContent);
    expect(parts).toEqual([
      "Base350",
      "Credit bureau file+235",
      "Debt to income+87",
      "Years with the employer+70",
      "Missed payment in the last 12 months0",
    ]);
    // An approval has no reasons, so no empty list is drawn for them.
    expect(screen.queryByTestId("decision-reasons")).toBeNull();
    expect(screen.queryByTestId("decision-missing")).toBeNull();
    expect(screen.getByTestId("decision").textContent).toContain(
      "The answers came from simulated-credit-bureau and simulated-screening; no real provider was asked.",
    );
  });

  it("lists every rule with what it looked at and its result", () => {
    render(<DecisionPanel decision={mariaApproval} replayHref="/replay-me" />);

    const rules = screen.getAllByTestId("decision-rule").map((row) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    );
    expect(rules).toHaveLength(8);
    expect(rules[0]).toEqual(["Knockout", "31 years", "Passed"]);
    expect(rules[7]).toEqual([
      "Referral trigger",
      "₱150,000.00 against a limit of ₱300,000.00",
      "Not triggered",
    ]);
    expect(screen.getByText("Age 21 to 65")).toBeTruthy();
  });

  /** Scenario: A referral in the console. */
  it("shows Joel Reyes's referral: 612, grade C, both reasons and the recommended terms", () => {
    render(<DecisionPanel decision={joelReferral} replayHref="/replay-me" />);

    expect(text("decision-outcome")).toBe("Referred for review");
    expect(text("decision-score")).toBe("Score 612, grade C");
    const reasons = within(screen.getByTestId("decision-reasons"))
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(reasons).toEqual([
      "R-THIN-FILEThin credit bureau file.",
      "R-SCORE-BANDThe score is in the referral band, 600 to 699.",
    ]);
    expect(text("decision-terms")).toContain("₱100,000.00 over 36 months");
    expect(text("decision-terms")).toContain("1.60% a month (grade C)");
  });

  /** Scenario: A decline in the console. */
  it("shows Ramon Cruz's decline: the reason, and that no score was calculated", () => {
    render(<DecisionPanel decision={ramonDecline} replayHref="/replay-me" />);

    expect(text("decision-outcome")).toBe("Declined");
    expect(text("decision-score")).toBe("No score was calculated.");
    expect(screen.queryByTestId("score-parts")).toBeNull();
    expect(screen.queryByTestId("decision-terms")).toBeNull();
    expect(text("decision-reasons")).toContain("Sanctions or watchlist match.");
  });

  it("says which service did not answer for a decision made without one", () => {
    render(
      <DecisionPanel decision={bureauOutageReferral} replayHref="/replay-me" />,
    );

    expect(text("decision-missing")).toBe(
      "The credit bureau did not answer: it was unavailable.",
    );
    expect(text("decision-reasons")).toContain(
      "The credit bureau did not answer.",
    );
  });

  /** Scenario: Replaying in the console. */
  it("offers to replay the decision, at the address the page gives it", () => {
    render(
      <DecisionPanel
        decision={mariaApproval}
        replayHref={`/applications/app-1?replay=${mariaApproval.id}`}
      />,
    );

    const link = screen.getByTestId("replay-link");
    expect(link.textContent).toBe("Replay this decision");
    expect(link.getAttribute("href")).toBe(
      `/applications/app-1?replay=${mariaApproval.id}`,
    );
  });
});

/** Spec: openspec/specs/case-history/spec.md, "The console shows the history". */
describe("CaseHistory", () => {
  const at = "2026-12-01T02:00:00.000Z";
  const paolo = {
    id: "u1",
    name: "Paolo Tan",
    role: "LOAN_OFFICER",
  } as const;
  const entries: HistoryEntry[] = [
    {
      sequence: 1,
      action: "APPLICATION_CREATED",
      actor: paolo,
      fromStatus: null,
      toStatus: "DRAFT",
      summary: "Created the application.",
      changes: [],
      simulated: false,
      occurredAt: at,
    },
    {
      sequence: 2,
      action: "APPLICATION_SUBMITTED",
      actor: paolo,
      fromStatus: "DRAFT",
      toStatus: "SUBMITTED",
      summary: "Submitted the application.",
      changes: [],
      simulated: false,
      occurredAt: at,
    },
    {
      sequence: 3,
      action: "DECISION_MADE",
      actor: { id: null, name: "System", role: null },
      fromStatus: "SUBMITTED",
      toStatus: "AUTO_APPROVED",
      summary:
        "Policy v1 approved the application automatically. Score 742, grade A.",
      changes: [],
      simulated: true,
      occurredAt: at,
    },
  ];

  it("lists the two entries by Paolo Tan, loan officer, then the decision by System, marked Simulated, each with its time in the Philippines", () => {
    render(<CaseHistory entries={entries} />);

    const shown = screen
      .getAllByTestId("history-entry")
      .map((entry) => entry.textContent ?? "");
    expect(shown).toHaveLength(3);
    for (const entry of shown.slice(0, 2)) {
      expect(entry).toContain("Paolo Tan");
      expect(entry).toContain("Loan officer");
      expect(entry).not.toContain("Simulated");
    }
    expect(shown[0]).toContain("Created the application.");
    expect(shown[1]).toContain("Submitted the application.");
    expect(shown[2]).toContain(
      "Policy v1 approved the application automatically. Score 742, grade A.",
    );
    expect(shown[2]).toContain("System");
    expect(shown[2]).toContain("Simulated");
    // The system has a name and no role: "System" is said once.
    expect(shown[2].match(/System/g)).toHaveLength(1);
    for (const entry of shown) {
      expect(entry).toMatch(/Dec 1, 2026, 10:00:00\sAM/);
    }
  });
});
