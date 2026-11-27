import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, demoHints, roleLabel, STAFF_ROLES } from "./staff";

describe("roleLabel", () => {
  it("names every role in plain words", () => {
    expect(STAFF_ROLES.map(roleLabel)).toEqual([
      "Loan officer",
      "Approver",
      "Loan operations",
      "Loan operations supervisor",
    ]);
  });
});

describe("demoHints", () => {
  it("offers the five seeded accounts and the password where a hint is configured", () => {
    const hints = demoHints("whitebank-demo");

    expect(hints?.password).toBe("whitebank-demo");
    expect(hints?.accounts.map((account) => account.username)).toEqual([
      "paolo.tan",
      "rina.aquino",
      "ben.castro",
      "marco.bautista",
      "ella.reyes",
    ]);
  });

  it("shows nothing where no hint is configured", () => {
    expect(demoHints(undefined)).toBeNull();
    expect(demoHints("")).toBeNull();
    expect(demoHints("   ")).toBeNull();
  });

  it("lists a maker and a checker for bookings, and two approvers", () => {
    const roles = DEMO_ACCOUNTS.map((account) => account.role);

    expect(roles.filter((role) => role === "APPROVER")).toHaveLength(2);
    expect(roles).toContain("LOAN_OPS");
    expect(roles).toContain("LOAN_OPS_SUPERVISOR");
  });
});
