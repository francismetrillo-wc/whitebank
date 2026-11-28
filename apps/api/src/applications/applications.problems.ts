import {
  type FieldError,
  PROBLEM_TYPES,
  ProblemException,
} from '../common/problem-details';

/** The refusals of application capture (ADR-002 R6). */

export const applicationNotFound = () =>
  new ProblemException(
    404,
    PROBLEM_TYPES.notFound,
    'Not found',
    'There is no application with this id.',
  );

/** The application exists, but not in a status that allows the action. */
export const wrongState = (detail: string) =>
  new ProblemException(409, PROBLEM_TYPES.wrongState, 'Wrong state', detail);

export const isWrongState = (error: unknown): boolean =>
  error instanceof ProblemException &&
  error.problemType === PROBLEM_TYPES.wrongState;

export const outsideProductLimits = (fields: FieldError[]) =>
  new ProblemException(
    422,
    PROBLEM_TYPES.outsideProductLimits,
    'Outside the product limits',
    'The amount or the tenor is outside what this product allows.',
    fields,
  );

export const applicationIncomplete = (fields: FieldError[]) =>
  new ProblemException(
    422,
    PROBLEM_TYPES.applicationIncomplete,
    'Application incomplete',
    'The application cannot be submitted until every required item is given.',
    fields,
  );

export const unknownApplicant = () =>
  new ProblemException(
    422,
    PROBLEM_TYPES.unknownApplicant,
    'Unknown applicant',
    'There is no applicant with this id.',
    [
      {
        field: 'applicantId',
        messages: ['There is no applicant with this id.'],
      },
    ],
  );

export const unknownProduct = () =>
  new ProblemException(
    422,
    PROBLEM_TYPES.unknownProduct,
    'Unknown product',
    'There is no product with this code.',
    [
      {
        field: 'productCode',
        messages: ['There is no product with this code.'],
      },
    ],
  );

/** The app named a customer that no applicant is. */
export const unknownCustomer = () =>
  new ProblemException(
    422,
    PROBLEM_TYPES.unknownApplicant,
    'Unknown applicant',
    'There is no applicant with this customer reference.',
    [
      {
        field: 'customerReference',
        messages: ['There is no applicant with this customer reference.'],
      },
    ],
  );

export const customerNotFound = () =>
  new ProblemException(
    404,
    PROBLEM_TYPES.notFound,
    'Not found',
    'There is no customer with this reference.',
  );

/**
 * The app sent a safe-retry key that was already used for another
 * customer's application. A key is one request's, for one customer: to
 * answer with what it first made would hand one customer's application to
 * another. The refusal says nothing about that application.
 */
export const safeRetryKeyReused = () =>
  new ProblemException(
    409,
    PROBLEM_TYPES.safeRetryKeyReused,
    'Safe-retry key already used',
    'This safe-retry key was already used for another customer. Send a new key.',
    [
      {
        field: 'Idempotency-Key',
        messages: [
          'This safe-retry key was already used for another customer. Send a new key.',
        ],
      },
    ],
  );
