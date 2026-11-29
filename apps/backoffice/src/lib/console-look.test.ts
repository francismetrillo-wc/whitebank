import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES } from "./applications";
import { initials, STAGES, stagesFor, statusTone } from "./console-look";

/** Spec: openspec/specs/console-look. */
describe("statusTone", () => {
  /** "The tone of each status". */
  it.each([
    ["AUTO_APPROVED", "good"],
    ["APPROVED", "good"],
    ["BOOKED", "good"],
    ["REFERRED", "waiting"],
    ["STATEMENTS_REQUESTED", "waiting"],
    ["RECOMMENDED", "waiting"],
    ["ESCALATED", "waiting"],
    ["READY_FOR_BOOKING", "moving"],
    ["BOOKING_PENDING_CHECK", "moving"],
    ["DECLINED", "bad"],
    ["BOOKING_FAILED", "bad"],
    ["DRAFT", "plain"],
    ["SUBMITTED", "plain"],
  ])("gives %s the tone %s", (status, tone) => {
    expect(statusTone(status)).toBe(tone);
  });

  it("has a tone for every status an application can have", () => {
    const toned = APPLICATION_STATUSES.map((status) => statusTone(status));
    expect(toned).toHaveLength(13);
    expect(new Set(toned)).toEqual(
      new Set(["good", "waiting", "moving", "bad", "plain"]),
    );
  });

  /** "A status the console does not know". */
  it.each(["ON_HOLD", "", "toString", "constructor", "__proto__"])(
    "gives the status %j the plain tone",
    (status) => {
      expect(statusTone(status)).toBe("plain");
    },
  );
});

describe("stagesFor", () => {
  const at = (status: string, outcome: string | null = null) =>
    stagesFor({ status, decision: outcome ? { outcome } : null });
  const states = (status: string, outcome: string | null = null) =>
    at(status, outcome).map((stage) => stage.state);

  it("has seven stages, in the order an application moves through them", () => {
    expect(at("REFERRED").map((stage) => stage.name)).toEqual([
      "Application",
      "Decision",
      "Review",
      "Approval",
      "Offer",
      "Booking",
      "Released",
    ]);
    expect(STAGES).toHaveLength(7);
  });

  /** "The stage of each status". */
  it.each([
    ["SUBMITTED", "Decision"],
    ["REFERRED", "Review"],
    // Spec: statement-request. Waiting for statements is part of the review.
    ["STATEMENTS_REQUESTED", "Review"],
    ["RECOMMENDED", "Approval"],
    ["ESCALATED", "Approval"],
    ["AUTO_APPROVED", "Offer"],
    ["APPROVED", "Offer"],
    ["READY_FOR_BOOKING", "Booking"],
    ["BOOKING_PENDING_CHECK", "Booking"],
    ["BOOKED", "Released"],
  ])(
    "puts %s at %s, with what is before it passed and what is after it ahead",
    (status, name) => {
      const stages = at(status);
      const index = STAGES.indexOf(name as (typeof STAGES)[number]);
      expect(stages[index]).toEqual({ name, state: "current" });
      expect(stages.slice(0, index).every((s) => s.state === "passed")).toBe(
        true,
      );
      expect(stages.slice(index + 1).every((s) => s.state === "ahead")).toBe(
        true,
      );
    },
  );

  /** "Where a declined application stopped". */
  it("stops an application the policy declined at Decision", () => {
    expect(states("DECLINED", "DECLINE")).toEqual([
      "passed",
      "stopped",
      "ahead",
      "ahead",
      "ahead",
      "ahead",
      "ahead",
    ]);
  });

  it("stops an application an approver declined at Approval", () => {
    // Its latest decision referred it; a person declined it afterwards.
    expect(states("DECLINED", "REFER")).toEqual([
      "passed",
      "passed",
      "passed",
      "stopped",
      "ahead",
      "ahead",
      "ahead",
    ]);
  });

  it("stops a declined application with no decision on record at Approval, and passes nothing later", () => {
    const stages = at("DECLINED");
    expect(stages[3]).toEqual({ name: "Approval", state: "stopped" });
    expect(stages.slice(4).every((s) => s.state === "ahead")).toBe(true);
  });

  /** "A failed booking". */
  it("marks Booking as stopped when the booking failed", () => {
    expect(states("BOOKING_FAILED")).toEqual([
      "passed",
      "passed",
      "passed",
      "passed",
      "passed",
      "stopped",
      "ahead",
    ]);
  });

  /** "A status the console does not know has no stages". */
  it.each(["ON_HOLD", "", "toString", "constructor"])(
    "has no stages for the status %j",
    (status) => {
      expect(at(status)).toEqual([]);
    },
  );

  it("has no stages for a draft: the page says so only once it is submitted", () => {
    expect(at("DRAFT")).toEqual([]);
  });

  it("never marks two stages as the present one", () => {
    for (const status of APPLICATION_STATUSES) {
      const present = at(status, "REFER").filter(
        (s) => s.state === "current" || s.state === "stopped",
      );
      expect(present.length).toBeLessThanOrEqual(1);
    }
  });
});

describe("initials", () => {
  it.each([
    ["Maria Santos", "MS"],
    ["Marco Bautista", "MB"],
    ["Ana Maria De La Cruz", "AC"],
    ["Cher", "C"],
    ["  ella   reyes ", "ER"],
    ["", ""],
  ])("of %j are %j", (name, letters) => {
    expect(initials(name)).toBe(letters);
  });
});
