/**
 * Staff roles and the seeded demo accounts, as the console presents them.
 * No server-only code here: the sign-in form uses this in the browser.
 */

export const STAFF_ROLES = [
  "LOAN_OFFICER",
  "APPROVER",
  "LOAN_OPS",
  "LOAN_OPS_SUPERVISOR",
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** The signed-in user, as returned by the API. */
export interface StaffUser {
  id: string;
  username: string;
  fullName: string;
  role: StaffRole;
  /** Integer centavos. Approvers only. */
  authorityLimitCentavos: number | null;
}

const ROLE_LABELS: Record<StaffRole, string> = {
  LOAN_OFFICER: "Loan officer",
  APPROVER: "Approver",
  LOAN_OPS: "Loan operations",
  LOAN_OPS_SUPERVISOR: "Loan operations supervisor",
};

export function roleLabel(role: StaffRole): string {
  return ROLE_LABELS[role];
}

export interface DemoAccount {
  username: string;
  fullName: string;
  role: StaffRole;
}

/**
 * The seeded users, for the sign-in page's demo hints only. The API does not
 * publish a user list (its only public routes are sign-in and the health
 * check), so the console carries this short copy. It grants nothing: signing
 * in still needs the password, and the API decides what each role may do.
 */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { username: "paolo.tan", fullName: "Paolo Tan", role: "LOAN_OFFICER" },
  { username: "rina.aquino", fullName: "Rina Aquino", role: "APPROVER" },
  { username: "ben.castro", fullName: "Ben Castro", role: "APPROVER" },
  { username: "marco.bautista", fullName: "Marco Bautista", role: "LOAN_OPS" },
  {
    username: "ella.reyes",
    fullName: "Ella Reyes",
    role: "LOAN_OPS_SUPERVISOR",
  },
];

export interface DemoHints {
  accounts: readonly DemoAccount[];
  password: string;
}

/**
 * Demo hints are on only where a hint password is configured. Anywhere it is
 * not set (any shared or hosted copy), the sign-in page shows no accounts
 * and no password.
 */
export function demoHints(hintPassword: string | undefined): DemoHints | null {
  const password = hintPassword?.trim();
  return password ? { accounts: DEMO_ACCOUNTS, password } : null;
}
