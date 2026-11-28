import { describe, expect, it } from "vitest";
import { navigationFor, workFor } from "./navigation";
import { STAFF_ROLES } from "./staff";

const SIMULATION = { href: "/simulation", label: "Simulation" };

describe("navigationFor", () => {
  it("offers a loan officer the applications, then Simulation", () => {
    expect(navigationFor("LOAN_OFFICER")).toEqual([
      { href: "/applications", label: "Applications" },
      SIMULATION,
    ]);
  });

  /** Spec: referral-review, "Each role is offered its own work". */
  it("offers an approver the approvals, then Simulation, and not the applications", () => {
    expect(navigationFor("APPROVER")).toEqual([
      { href: "/approvals", label: "Approvals" },
      SIMULATION,
    ]);
  });

  /** Spec: booking, "Each loan operations role is offered Bookings". */
  it.each(["LOAN_OPS", "LOAN_OPS_SUPERVISOR"] as const)(
    "offers %s the bookings, then Simulation, and neither the applications nor the approvals",
    (role) => {
      expect(navigationFor(role)).toEqual([
        { href: "/bookings", label: "Bookings" },
        SIMULATION,
      ]);
      expect(workFor(role)).toEqual([{ href: "/bookings", label: "Bookings" }]);
    },
  );

  it.each(["LOAN_OFFICER", "APPROVER"] as const)(
    "does not offer %s the bookings",
    (role) => {
      expect(
        navigationFor(role).some((link) => link.href === "/bookings"),
      ).toBe(false);
    },
  );

  it("gives every role some work of its own", () => {
    for (const role of STAFF_ROLES) {
      expect(workFor(role).length).toBeGreaterThan(0);
    }
  });

  it("does not offer a loan officer the approvals", () => {
    expect(
      navigationFor("LOAN_OFFICER").some((link) => link.href === "/approvals"),
    ).toBe(false);
  });

  it.each(["APPROVER", "LOAN_OPS", "LOAN_OPS_SUPERVISOR"] as const)(
    "does not offer %s the applications",
    (role) => {
      expect(
        navigationFor(role).some((link) => link.href === "/applications"),
      ).toBe(false);
    },
  );

  /** Spec: simulated-services, "Console simulation controls" (every signed-in user). */
  it("offers every role the simulation page", () => {
    for (const role of STAFF_ROLES) {
      expect(navigationFor(role)).toContainEqual(SIMULATION);
    }
  });
});

describe("workFor", () => {
  it("is a role's own work, without the demonstration controls", () => {
    expect(workFor("LOAN_OFFICER")).toEqual([
      { href: "/applications", label: "Applications" },
    ]);
    for (const role of STAFF_ROLES) {
      expect(workFor(role)).not.toContainEqual(SIMULATION);
    }
  });
});
