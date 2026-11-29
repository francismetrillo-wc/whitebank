import type { Role } from '../auth/staff';

/**
 * What happened. Each change that adds something to a case adds its actions
 * here. They are stored as text, so adding one needs no migration.
 */
export const CASE_ACTIONS = [
  'APPLICATION_CREATED',
  'APPLICATION_UPDATED',
  'APPLICATION_SUBMITTED',
  // Edition 2.0: an application that arrived from the borrower's app,
  // complete, in one step.
  'APPLICATION_RECEIVED',
  'DECISION_MADE',
  'DECISION_RERUN_REQUESTED',
  'RECOMMENDATION_MADE',
  'APPLICATION_APPROVED',
  'APPLICATION_DECLINED',
  'APPLICATION_RETURNED',
  'APPLICATION_ESCALATED',
  'BOOKING_SUBMITTED',
  'BOOKING_CHECKED',
  'BOOKING_RETRIED',
  'LOAN_BOOKED',
  'BOOKING_FAILED',
  // Edition 2.0: the offer to the borrower, and what follows from it.
  'OFFER_PREPARED',
  'OFFER_NOT_PREPARED',
  'OFFER_PREPARATION_REQUESTED',
  'OFFER_ACCEPTED',
  'CHECKLIST_PASSED',
  // Edition 2.0: a referred applicant's bank statements.
  'STATEMENTS_REQUESTED',
  'STATEMENTS_RECEIVED',
  'STATEMENT_ANALYSIS_RECORDED',
  'STATEMENT_ANALYSIS_UNAVAILABLE',
] as const;
export type CaseAction = (typeof CASE_ACTIONS)[number];

/** A value an entry can record as changed. */
export type RecordedValue = number | boolean | string | null;

/** One value that an action changed, with what it was and what it became. */
export interface FieldChange {
  field: string;
  before: RecordedValue;
  after: RecordedValue;
}

/** One entry of a case's history, as the API returns it. */
export interface HistoryEntryView {
  /** Rises with every entry made, across all cases. The order of events. */
  sequence: number;
  action: CaseAction;
  actor: {
    /** Null when the system acted, not a person. */
    id: string | null;
    /** As it was when they acted. */
    name: string;
    role: Role | null;
  };
  fromStatus: string | null;
  toStatus: string;
  summary: string;
  changes: FieldChange[];
  /** True when the entry rests on a simulated service. */
  simulated: boolean;
  /** ISO 8601, UTC. */
  occurredAt: string;
}
