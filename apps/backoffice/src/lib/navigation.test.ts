import { describe, expect, it } from "vitest";
import { navigationFor } from "./navigation";
import { STAFF_ROLES } from "./staff";

describe("navigationFor", () => {
  it("offers a loan officer the applications", () => {
    expect(navigationFor("LOAN_OFFICER")).toEqual([
      { href: "/applications", label: "Applications" },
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

  it("has an answer for every role", () => {
    for (const role of STAFF_ROLES) {
      expect(Array.isArray(navigationFor(role))).toBe(true);
    }
  });
});
