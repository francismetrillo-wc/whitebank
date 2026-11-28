import type { DecisionRecordEntity } from './decision-record.entity';
import type { DecisionInputs, DecisionResult } from './policy/policy.types';

/** A decision record, as the API returns it. */
export interface DecisionView extends DecisionResult {
  id: string;
  /** 1 for the application's first decision. */
  sequence: number;
  /** ISO 8601, UTC. */
  decidedAt: string;
  /** True when a simulated service was asked. */
  simulated: boolean;
  /** Everything the policy was given, as it was. */
  inputs: DecisionInputs;
}

export const toDecisionView = (record: DecisionRecordEntity): DecisionView => ({
  id: record.id,
  sequence: record.sequence,
  decidedAt: record.decidedAt.toISOString(),
  simulated: record.simulated,
  ...record.result,
  inputs: record.inputs,
});

/** What a replay reports. Nothing is stored by a replay. */
export interface ReplayView {
  recordId: string;
  /** The version the record was made under, which is the one the replay ran. */
  policyVersion: string;
  /** True when the replay's result equals the stored one in every part. */
  matches: boolean;
  stored: DecisionResult;
  replayed: DecisionResult;
}

/**
 * The sentence the case history carries for a decision: which policy, what
 * it decided, the score if there was one, and each reason in words.
 */
export function decisionSummary(result: DecisionResult): string {
  const decided = {
    APPROVE: 'approved the application automatically',
    REFER: 'referred the application for review',
    DECLINE: 'declined the application',
  }[result.outcome];
  const scored =
    result.score === null
      ? 'No score was calculated.'
      : `Score ${result.score}, grade ${result.grade}.`;
  return [
    `Policy ${result.policyVersion} ${decided}.`,
    scored,
    ...result.reasons.map((reason) => reason.text),
  ].join(' ');
}

/**
 * What the history says a person asked for. "Again" only when there is a
 * decision already: an application whose decision did not run has none.
 */
export const runRequestedSummary = (decisionsSoFar: number): string =>
  decisionsSoFar === 0
    ? 'Asked for the decision to be run.'
    : 'Asked for the decision to be run again.';
