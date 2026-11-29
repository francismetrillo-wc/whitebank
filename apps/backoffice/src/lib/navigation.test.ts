import { describe, expect, it } from "vitest";
import {
  crumbsFor,
  currentLink,
  navigationFor,
  navigationGroups,
  workFor,
} from "./navigation";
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

/** Spec: openspec/specs/console-look, the sidebar of edition 2.0. */
describe("navigationGroups", () => {
  const labels = (role: (typeof STAFF_ROLES)[number]) =>
    navigationGroups(role).flatMap((group) =>
      group.links.map((link) => link.label),
    );
  const hrefs = (role: (typeof STAFF_ROLES)[number]) =>
    navigationGroups(role).flatMap((group) =>
      group.links.map((link) => link.href),
    );

  /** "Each role's links". */
  it("offers a loan officer the work queue, Applications, New application and Simulation", () => {
    expect(labels("LOAN_OFFICER")).toEqual([
      "Work queue",
      "Applications",
      "New application",
      "Simulation",
    ]);
  });

  it("offers an approver Approvals and Simulation", () => {
    expect(labels("APPROVER")).toEqual(["Approvals", "Simulation"]);
  });

  it.each(["LOAN_OPS", "LOAN_OPS_SUPERVISOR"] as const)(
    "offers %s the work queue, the four screens of closing and booking, and Simulation",
    (role) => {
      expect(labels(role)).toEqual([
        "Work queue",
        "Documents and signing",
        "Bookings",
        "Disbursements",
        "Booking exceptions",
        "Simulation",
      ]);
    },
  );

  it.each(STAFF_ROLES)(
    "offers %s every link it has in edition 1.0, under the same name and address",
    (role) => {
      const offered = navigationGroups(role).flatMap((group) => group.links);
      for (const link of navigationFor(role)) {
        expect(
          offered.some(
            (one) => one.href === link.href && one.label === link.label,
          ),
        ).toBe(true);
      }
    },
  );

  it("offers no role another role's list", () => {
    const lists = { "/applications": "LOAN_OFFICER", "/approvals": "APPROVER" };
    for (const role of STAFF_ROLES) {
      for (const href of hrefs(role)) {
        const path = href.split("?")[0];
        if (path === "/simulation") continue;
        if (path.startsWith("/applications")) expect(role).toBe("LOAN_OFFICER");
        else if (path === "/approvals") expect(role).toBe(lists[path]);
        else {
          expect(path).toBe("/bookings");
          expect(["LOAN_OPS", "LOAN_OPS_SUPERVISOR"]).toContain(role);
        }
      }
    }
  });

  it("leads only to pages this build has", () => {
    const pages = [
      "/applications",
      "/applications/new",
      "/approvals",
      "/bookings",
      "/simulation",
    ];
    for (const role of STAFF_ROLES) {
      for (const href of hrefs(role)) {
        expect(pages).toContain(href.split("?")[0]);
      }
    }
  });

  it("names a view only where its page has that view", () => {
    for (const role of STAFF_ROLES) {
      for (const link of navigationGroups(role).flatMap((g) => g.links)) {
        const view = new URLSearchParams(link.href.split("?")[1] ?? "").get(
          "view",
        );
        if (link.count) expect(link.count.view).toBe(view);
        if (view)
          expect(["queue", "signing", "released", "exceptions"]).toContain(
            view,
          );
      }
    }
  });

  it("puts Simulation last, under Demonstration, for every role", () => {
    for (const role of STAFF_ROLES) {
      const groups = navigationGroups(role);
      expect(groups[groups.length - 1]).toMatchObject({
        title: "Demonstration",
        links: [{ href: "/simulation", label: "Simulation" }],
      });
    }
  });
});

describe("currentLink", () => {
  const ops = navigationGroups("LOAN_OPS");
  const officer = navigationGroups("LOAN_OFFICER");

  it("is the list when the address names no view", () => {
    expect(currentLink(ops, "/bookings", null)).toBe("/bookings");
  });

  it("is the view when the address names one", () => {
    expect(currentLink(ops, "/bookings", "signing")).toBe(
      "/bookings?view=signing",
    );
    expect(currentLink(officer, "/applications", "queue")).toBe(
      "/applications?view=queue",
    );
  });

  it("is the list for a view the sidebar has no link for", () => {
    expect(currentLink(ops, "/bookings", "everything")).toBe("/bookings");
  });

  it("is the role's list on an application's page and the pages of its acts", () => {
    expect(currentLink(ops, "/applications/1234/booking/submit", null)).toBe(
      "/bookings",
    );
    expect(currentLink(officer, "/applications/1234", null)).toBe(
      "/applications",
    );
    expect(
      currentLink(navigationGroups("APPROVER"), "/applications/1234", null),
    ).toBe("/approvals");
  });

  it("is New application on the page that starts one", () => {
    expect(currentLink(officer, "/applications/new", null)).toBe(
      "/applications/new",
    );
  });

  it("is none on the start page", () => {
    expect(currentLink(ops, "/", null)).toBeNull();
  });
});

describe("crumbsFor", () => {
  const ops = navigationGroups("LOAN_OPS");
  const officer = navigationGroups("LOAN_OFFICER");

  it("gives a page's group, then its own name", () => {
    expect(crumbsFor(ops, "/bookings", null)).toEqual([
      "Closing and booking",
      "Bookings",
    ]);
    expect(crumbsFor(ops, "/bookings", "queue")).toEqual([
      "My work",
      "Work queue",
    ]);
    expect(crumbsFor(ops, "/simulation", null)).toEqual([
      "Demonstration",
      "Simulation",
    ]);
  });

  it("says a group named as its list once", () => {
    expect(crumbsFor(officer, "/applications", null)).toEqual(["Applications"]);
  });

  it("ends with Application on an application's page", () => {
    expect(crumbsFor(ops, "/applications/1234", null)).toEqual([
      "Closing and booking",
      "Bookings",
      "Application",
    ]);
    expect(crumbsFor(officer, "/applications/1234/recommend", null)).toEqual([
      "Applications",
      "Application",
    ]);
  });

  it("names the start page", () => {
    expect(crumbsFor(ops, "/", null)).toEqual(["Start"]);
  });
});
