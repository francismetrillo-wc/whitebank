import type { Request } from 'express';

/** The staff roles of this release. A user has exactly one. */
export const STAFF_ROLES = [
  'LOAN_OFFICER',
  'APPROVER',
  'LOAN_OPS',
  'LOAN_OPS_SUPERVISOR',
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/**
 * The signed-in user, as every controller and service receives it. Rules
 * that compare people (maker-checker) compare `id`, never `role` (ADR-002 R3).
 */
export interface AuthenticatedUser {
  id: string;
  username: string;
  fullName: string;
  role: StaffRole;
  /** Integer centavos. Set for approvers only; null for every other role. */
  authorityLimitCentavos: number | null;
}

/** A request after the authentication guard has accepted it. */
export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
  sessionToken: string;
}
