import type { StaffRole } from '../auth/staff';

export interface DemoUser {
  username: string;
  fullName: string;
  role: StaffRole;
  /** Integer centavos. Approvers only. */
  authorityLimitCentavos: number | null;
}

/**
 * The seeded staff. All synthetic. Names follow the PRD's flows.
 *
 * Two approvers on purpose: a personal loan can be at most ₱500,000, so
 * Rina Aquino's ₱1,000,000 limit (from the PRD's F2 flow) can never be
 * exceeded. Ben Castro's ₱250,000 limit can, which makes "cases above the
 * limit are blocked or escalated" something the system can actually show.
 *
 * Two loan operations users on purpose: whoever submits a booking cannot
 * also check it, so a maker and a checker must both exist.
 */
export const DEMO_USERS: readonly DemoUser[] = [
  {
    username: 'paolo.tan',
    fullName: 'Paolo Tan',
    role: 'LOAN_OFFICER',
    authorityLimitCentavos: null,
  },
  {
    username: 'rina.aquino',
    fullName: 'Rina Aquino',
    role: 'APPROVER',
    authorityLimitCentavos: 100_000_000,
  },
  {
    username: 'ben.castro',
    fullName: 'Ben Castro',
    role: 'APPROVER',
    authorityLimitCentavos: 25_000_000,
  },
  {
    username: 'marco.bautista',
    fullName: 'Marco Bautista',
    role: 'LOAN_OPS',
    authorityLimitCentavos: null,
  },
  {
    username: 'ella.reyes',
    fullName: 'Ella Reyes',
    role: 'LOAN_OPS_SUPERVISOR',
    authorityLimitCentavos: null,
  },
];
