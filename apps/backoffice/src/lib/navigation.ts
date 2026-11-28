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
