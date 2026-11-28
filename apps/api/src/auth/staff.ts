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
 * The one role that is not staff: the borrower's app, in edition 2.0. It is
 * kept out of STAFF_ROLES on purpose, so that a route open to "any staff
 * member" does not admit it (ADR-005 R5).
 */
export const CHANNEL_ROLE = 'CHANNEL_APP';
export const CHANNEL_USERNAME = 'whitebank.app';
export const CHANNEL_FULL_NAME = 'WhiteBank app (simulated)';

/** Every role a caller can have. */
export type Role = StaffRole | typeof CHANNEL_ROLE;

/**
 * The signed-in user, as every controller and service receives it. Rules
 * that compare people (maker-checker) compare `id`, never `role` (ADR-002 R3).
 */
export interface AuthenticatedUser {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  /** Integer centavos. Set for approvers only; null for every other role. */
  authorityLimitCentavos: number | null;
}

/** A request after the authentication guard has accepted it. */
export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
  sessionToken: string;
}
