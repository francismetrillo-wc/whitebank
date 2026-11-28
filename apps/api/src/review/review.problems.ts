import {
  type FieldError,
  PROBLEM_TYPES,
  ProblemException,
} from '../common/problem-details';

/** The refusals of a referral's review (ADR-002 R6). */

export const termsNotAllowed = (fields: FieldError[]) =>
  new ProblemException(
    422,
    PROBLEM_TYPES.termsNotAllowed,
    'Terms not allowed',
    'The recommended amount or tenor is outside what may be recommended.',
    fields,
  );

export const overrideReasonRequired = (fields: FieldError[]) =>
  new ProblemException(
    422,
    PROBLEM_TYPES.overrideReasonRequired,
    'A reason is required',
    "This recommendation differs from the system's, so it needs a reason code and a rationale.",
    fields,
  );

export const aboveAuthority = (detail: string) =>
  new ProblemException(
    403,
    PROBLEM_TYPES.aboveAuthority,
    'Above your authority',
    detail,
  );

export const makerChecker = (detail: string) =>
  new ProblemException(
    403,
    PROBLEM_TYPES.makerChecker,
    'Maker and checker must differ',
    detail,
  );
