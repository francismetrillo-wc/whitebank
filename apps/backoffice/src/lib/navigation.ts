import type { StaffRole } from "./staff";

export interface NavigationLink {
  href: string;
  label: string;
}

/**
 * The pages each role is offered. This only decides which links are shown.
 * Opening a page by its address still asks the API, and the API refuses a
 * role that may not see it (ADR-002 R4).
 */
const LINKS: Record<StaffRole, NavigationLink[]> = {
  LOAN_OFFICER: [{ href: "/applications", label: "Applications" }],
  APPROVER: [],
  LOAN_OPS: [],
  LOAN_OPS_SUPERVISOR: [],
};

export function navigationFor(role: StaffRole): NavigationLink[] {
  return LINKS[role];
}
