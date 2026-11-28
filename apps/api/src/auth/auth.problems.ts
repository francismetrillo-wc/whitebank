import { PROBLEM_TYPES, ProblemException } from '../common/problem-details';

/** No session, or one that is unknown or expired. */
export const notSignedIn = () =>
  new ProblemException(
    401,
    PROBLEM_TYPES.notSignedIn,
    'Not signed in',
    'Sign in to continue.',
  );

/** Deliberately the same for a wrong password and an unknown username. */
export const invalidCredentials = () =>
  new ProblemException(
    401,
    PROBLEM_TYPES.invalidCredentials,
    'Invalid credentials',
    'The username or password is not correct.',
  );

export const notPermitted = (detail: string) =>
  new ProblemException(
    403,
    PROBLEM_TYPES.notPermitted,
    'Not permitted',
    detail,
  );

export const rateLimited = () =>
  new ProblemException(
    429,
    PROBLEM_TYPES.rateLimited,
    'Too many requests',
    'Too many requests in a short time. Wait a minute and try again.',
  );
