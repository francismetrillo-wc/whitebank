import { describe, expect, it } from "vitest";
import {
  applicationActions,
  describeHistoryEntry,
  type HistoryEntry,
  moneyOrDash,
  statusLabel,
  tenorOrDash,
} from "./applications";

describe("statusLabel", () => {
  it.each([
    ["DRAFT", "Draft"],
    ["SUBMITTED", "Submitted, not yet decided"],
    ["AUTO_APPROVED", "Approved automatically"],
    ["REFERRED", "Referred for review"],
    ["DECLINED", "Declined"],
    ["RECOMMENDED", "Recommended, awaiting approval"],
    ["ESCALATED", "Escalated to a higher authority"],
    ["APPROVED", "Approved"],
    ["BOOKING_PENDING_CHECK", "Awaiting booking check"],
    ["BOOKING_FAILED", "Booking failed"],
    ["BOOKED", "Booked"],
    ["STATEMENTS_REQUESTED", "Bank statements requested"],
  ])("shows %s as %s", (status, label) => {
    expect(statusLabel(status)).toBe(label);
  });

  it("shows a status it does not know yet as it is, not as nothing", () => {
    expect(statusLabel("ARCHIVED")).toBe("ARCHIVED");
  });
});

/** Spec: "A submitted application is read-only". */
describe("applicationActions", () => {
  it("offers a draft both saving and submitting", () => {
    expect(applicationActions("DRAFT")).toEqual({
      canEdit: true,
      canSubmit: true,
    });
  });

  it.each([
    "SUBMITTED",
    "AUTO_APPROVED",
    "REFERRED",
    "DECLINED",
    "RECOMMENDED",
    "ESCALATED",
    "APPROVED",
  ])(
    "offers a %s application neither",
    (status) => {
      expect(applicationActions(status)).toEqual({
        canEdit: false,
        canSubmit: false,
      });
    },
  );

  it("offers nothing for a status it does not know", () => {
    expect(applicationActions("ARCHIVED")).toEqual({
      canEdit: false,
      canSubmit: false,
    });
  });
});

describe("amounts and tenors not yet entered", () => {
  it("shows a dash for an empty amount and pesos for an entered one", () => {
    expect(moneyOrDash(null)).toBe("—");
    expect(moneyOrDash(15_000_000)).toBe("₱150,000.00");
    expect(moneyOrDash(0)).toBe("₱0.00");
  });

  it("shows a dash for an empty tenor and months for an entered one", () => {
    expect(tenorOrDash(null)).toBe("—");
    expect(tenorOrDash(24)).toBe("24 months");
    expect(tenorOrDash(1)).toBe("1 month");
  });
});

/** Spec: "The console shows the history". */
describe("describeHistoryEntry", () => {
  const entry: HistoryEntry = {
    sequence: 7,
    action: "APPLICATION_SUBMITTED",
    actor: { id: "u1", name: "Paolo Tan", role: "LOAN_OFFICER" },
    fromStatus: "DRAFT",
    toStatus: "SUBMITTED",
    summary: "Submitted the application.",
    changes: [],
    simulated: false,
    // 02:30 UTC is 10:30 in the morning in the Philippines.
    occurredAt: "2026-12-01T02:30:00.000Z",
  };

  it("gives the name, the role as staff read it, the summary and Philippine time", () => {
    const described = describeHistoryEntry(entry);

    expect(described.who).toBe("Paolo Tan");
    expect(described.role).toBe("Loan officer");
    expect(described.summary).toBe("Submitted the application.");
    expect(described.when).toContain("Dec 1, 2026");
    expect(described.when).toMatch(/10:30:00\sAM/);
    // What a person did is not marked simulated.
    expect(described.simulated).toBe(false);
  });

  it("shows a decision as the system's: the name System, no role, marked simulated", () => {
    const described = describeHistoryEntry({
      ...entry,
      action: "DECISION_MADE",
      actor: { id: null, name: "System", role: null },
      summary:
        "Policy v1 approved the application automatically. Score 742, grade A.",
      simulated: true,
    });

    expect(described.who).toBe("System");
    expect(described.role).toBeNull();
    expect(described.simulated).toBe(true);
    expect(described.summary).toBe(
      "Policy v1 approved the application automatically. Score 742, grade A.",
    );
  });

  it("does not mark an entry simulated unless the API says so", () => {
    // An entry as an older API would send it, with no such field at all.
    const older: Partial<HistoryEntry> = { ...entry };
    delete older.simulated;

    expect(describeHistoryEntry(older as HistoryEntry).simulated).toBe(false);
  });
});
