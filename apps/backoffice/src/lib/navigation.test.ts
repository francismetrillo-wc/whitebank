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
