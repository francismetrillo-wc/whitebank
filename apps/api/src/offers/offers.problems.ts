import { PROBLEM_TYPES, ProblemException } from '../common/problem-details';
import type { ChecklistLine } from './offer-rules';

/** The refusals of the offer, the acceptance and the checklist (ADR-002 R6). */

/**
 * The agreement is not signed by the application's customer, as the
 * e-signature service tells it. Lending records an acceptance on that
 * service's word and on nobody else's (ADR-005 R9).
 */
export const agreementNotSigned = () =>
  new ProblemException(
    422,
    PROBLEM_TYPES.agreementNotSigned,
    'Agreement not signed',
    'The loan agreement has not been signed by the customer. The offer is still waiting.',
  );

/**
 * An act that needs an outside service's answer in order to be recorded at
 * all, that got none, and that stored nothing (ADR-005 R11). It is safe to
 * repeat. This is the one use of status 503.
 */
export const serviceUnavailable = (service: string) =>
  new ProblemException(
    503,
    PROBLEM_TYPES.serviceUnavailable,
    'Service unavailable',
    `The ${service} gave no answer that could be used. Nothing was recorded, and the request can be sent again.`,
  );

/**
 * The application is approved, and its pre-booking checklist is not
 * passed. Each line not met is listed, with why.
 */
export const checklistNotPassed = (lines: readonly ChecklistLine[]) =>
  new ProblemException(
    422,
    PROBLEM_TYPES.checklistNotPassed,
    'Pre-booking checklist not passed',
    'The application cannot be booked until every line of its pre-booking checklist is met.',
    lines
      .filter((line) => !line.met)
      .map((line) => ({ field: line.id, messages: [line.detail] })),
  );
