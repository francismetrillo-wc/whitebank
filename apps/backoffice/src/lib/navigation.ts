import type { StaffRole } from "./staff";

export interface NavigationLink {
  href: string;
  label: string;
}

/**
 * The work each role is offered. This only decides which links are shown.
 * Opening a page by its address still asks the API, and the API refuses a
 * role that may not see it (ADR-002 R4).
 */
const WORK: Record<StaffRole, NavigationLink[]> = {
  LOAN_OFFICER: [{ href: "/applications", label: "Applications" }],
  APPROVER: [{ href: "/approvals", label: "Approvals" }],
  LOAN_OPS: [{ href: "/bookings", label: "Bookings" }],
  LOAN_OPS_SUPERVISOR: [{ href: "/bookings", label: "Bookings" }],
};

/** The demonstration controls, which every signed-in user may use. */
const SIMULATION: NavigationLink = { href: "/simulation", label: "Simulation" };

/** The pages a role does its work on. */
export function workFor(role: StaffRole): NavigationLink[] {
  return WORK[role];
}

/** Every link in the console's navigation for a role: its work, then Simulation. */
export function navigationFor(role: StaffRole): NavigationLink[] {
  return [...WORK[role], SIMULATION];
}

/** One link of the sidebar of edition 2.0. */
export interface SidebarLink extends NavigationLink {
  /** Names the picture drawn beside the link. */
  icon:
    | "queue"
    | "applications"
    | "new"
    | "approvals"
    | "signing"
    | "bookings"
    | "released"
    | "exceptions"
    | "simulation";
  /**
   * Set on a view of the role's own list: which list, and which view of it.
   * The sidebar counts that view's rows beside the link.
   */
  count?: { list: "applications" | "bookings"; view: string };
}

export interface NavigationGroup {
  title: string;
  links: SidebarLink[];
}

const DEMONSTRATION: NavigationGroup = {
  title: "Demonstration",
  links: [{ ...SIMULATION, icon: "simulation" }],
};

const BOOKING_GROUPS: NavigationGroup[] = [
  {
    title: "My work",
    links: [
      {
        href: "/bookings?view=queue",
        label: "Work queue",
        icon: "queue",
        count: { list: "bookings", view: "queue" },
      },
    ],
  },
  {
    title: "Closing and booking",
    links: [
      {
        href: "/bookings?view=signing",
        label: "Documents and signing",
        icon: "signing",
        count: { list: "bookings", view: "signing" },
      },
      { href: "/bookings", label: "Bookings", icon: "bookings" },
      {
        href: "/bookings?view=released",
        label: "Disbursements",
        icon: "released",
        count: { list: "bookings", view: "released" },
      },
      {
        href: "/bookings?view=exceptions",
        label: "Booking exceptions",
        icon: "exceptions",
        count: { list: "bookings", view: "exceptions" },
      },
    ],
  },
];

/**
 * The sidebar of edition 2.0, for a role: the links `navigationFor` gives
 * that role, under the same names, in the groups the prototype has, with
 * views of the role's own list beside them. A view is the list's page with
 * `?view=`, so it asks the API for nothing new and is refused as the list
 * is. Nothing here leads to a page this build does not have.
 */
const GROUPS: Record<StaffRole, NavigationGroup[]> = {
  LOAN_OFFICER: [
    {
      title: "My work",
      links: [
        {
          href: "/applications?view=queue",
          label: "Work queue",
          icon: "queue",
          count: { list: "applications", view: "queue" },
        },
      ],
    },
    {
      title: "Applications",
      links: [
        { href: "/applications", label: "Applications", icon: "applications" },
        { href: "/applications/new", label: "New application", icon: "new" },
      ],
    },
  ],
  APPROVER: [
    {
      title: "My work",
      links: [{ href: "/approvals", label: "Approvals", icon: "approvals" }],
    },
  ],
  LOAN_OPS: BOOKING_GROUPS,
  LOAN_OPS_SUPERVISOR: BOOKING_GROUPS,
};

export function navigationGroups(role: StaffRole): NavigationGroup[] {
  return [...GROUPS[role], DEMONSTRATION];
}

/**
 * Which link of the sidebar is the page at this address: the one whose
 * address and view are the same, or else the list an application's own
 * pages belong to. Null when the page is none of them (the start page).
 */
export function currentLink(
  groups: NavigationGroup[],
  pathname: string,
  view: string | null,
): string | null {
  const links = groups.flatMap((group) => group.links);
  const exact = links.find((link) => {
    const [path, query = ""] = link.href.split("?");
    const linkView = new URLSearchParams(query).get("view");
    return path === pathname && linkView === view;
  });
  if (exact) return exact.href;
  // A view the sidebar has no link for is still that list's page.
  const list = links.find((link) => link.href === pathname);
  if (list) return list.href;
  // An application's page, and the pages of its acts, belong to the first
  // list the role has: the one it reaches applications from.
  if (pathname.startsWith("/applications/")) {
    const home = links.find(
      (link) =>
        !link.href.includes("?") &&
        link.href !== "/applications/new" &&
        link.href !== SIMULATION.href,
    );
    return home?.href ?? null;
  }
  return null;
}

/** Where a page is, for the top bar: its group, then its own name. */
export function crumbsFor(
  groups: NavigationGroup[],
  pathname: string,
  view: string | null,
): string[] {
  if (pathname === "/") return ["Start"];
  const current = currentLink(groups, pathname, view);
  for (const group of groups) {
    const link = group.links.find((candidate) => candidate.href === current);
    if (!link) continue;
    // A group named as its one list is said once: "Applications", not
    // "Applications / Applications".
    const place =
      group.title === link.label ? [link.label] : [group.title, link.label];
    const isOwnPage = link.href.split("?")[0] === pathname;
    return isOwnPage ? place : [...place, "Application"];
  }
  return [];
}
