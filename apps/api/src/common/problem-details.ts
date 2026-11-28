import { STATUS_CODES } from 'node:http';
import { BadRequestException, HttpException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

/**
 * Error body for every failed request, following RFC 9457 (Problem Details for
 * HTTP APIs). One shape for all errors means the staff console needs one error
 * handler, and tests can assert on a stable `type`.
 */
export interface ProblemDetails {
  /** URI reference naming the kind of problem. "about:blank" for plain HTTP errors. */
  type: string;
  /** Short summary that is the same for every occurrence of this type. */
  title: string;
  status: number;
  /** Explanation of this particular occurrence, safe to show to staff. */
  detail?: string;
  /** The request path that failed. */
  instance?: string;
  /**
   * Present when the problem concerns particular fields: one entry per field.
   * A malformed request (400) and a lending rule not met (422) both use it,
   * so a caller has one way to put a message next to a field.
   */
  errors?: FieldError[];
}

export interface FieldError {
  /** Dotted path of the field in the request body, for example "applicant.income". */
  field: string;
  messages: string[];
}

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

export const PROBLEM_TYPES = {
  blank: 'about:blank',
  validationFailed: '/problems/validation-failed',
  notSignedIn: '/problems/not-signed-in',
  invalidCredentials: '/problems/invalid-credentials',
  notPermitted: '/problems/not-permitted',
  rateLimited: '/problems/rate-limited',
  notFound: '/problems/not-found',
  wrongState: '/problems/wrong-state',
  outsideProductLimits: '/problems/outside-product-limits',
  applicationIncomplete: '/problems/application-incomplete',
  unknownApplicant: '/problems/unknown-applicant',
  unknownProduct: '/problems/unknown-product',
  termsNotAllowed: '/problems/terms-not-allowed',
  overrideReasonRequired: '/problems/override-reason-required',
  aboveAuthority: '/problems/above-authority',
  makerChecker: '/problems/maker-checker',
  safeRetryKeyReused: '/problems/safe-retry-key-reused',
  checklistNotPassed: '/problems/checklist-not-passed',
  agreementNotSigned: '/problems/agreement-not-signed',
  serviceUnavailable: '/problems/service-unavailable',
} as const;

/**
 * A refusal with its own stable problem type, so the console and the tests
 * can tell refusals apart without reading the text (ADR-002 R6).
 */
export class ProblemException extends HttpException {
  constructor(
    status: number,
    readonly problemType: string,
    readonly title: string,
    detail: string,
    /** The fields the refusal is about, when it is about particular fields. */
    readonly fieldErrors: FieldError[] = [],
  ) {
    super(detail, status);
  }
}

/** Thrown by the global validation pipe so the filter can list each bad field. */
export class RequestValidationException extends BadRequestException {
  constructor(readonly fieldErrors: FieldError[]) {
    super('One or more fields are missing or invalid.');
  }
}

/** Turns class-validator's nested error tree into a flat list of fields. */
export function toRequestValidationException(
  errors: ValidationError[],
): RequestValidationException {
  return new RequestValidationException(flattenValidationErrors(errors));
}

export function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): FieldError[] {
  return errors.flatMap((error) => {
    const field = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    const own: FieldError[] = error.constraints
      ? [{ field, messages: Object.values(error.constraints) }]
      : [];
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

/**
 * The 4xx status carried by an error that is not a NestJS HttpException, or
 * undefined. Only client errors are honoured: a foreign error claiming a 5xx
 * status is treated like any other unknown failure. The error's own message
 * is never used, because nothing guarantees it is safe to show.
 */
function clientErrorStatus(exception: unknown): number | undefined {
  if (typeof exception !== 'object' || exception === null) return undefined;
  const { status, statusCode } = exception as {
    status?: unknown;
    statusCode?: unknown;
  };
  const code = typeof statusCode === 'number' ? statusCode : status;
  return typeof code === 'number' &&
    Number.isInteger(code) &&
    code >= 400 &&
    code <= 499
    ? code
    : undefined;
}

/**
 * Maps anything thrown while handling a request to a problem document.
 * Unknown errors become a generic 500: their message may contain internals
 * (SQL, file paths) and is logged on the server, never sent to the caller.
 */
export function toProblemDetails(
  exception: unknown,
  instance: string,
): ProblemDetails {
  if (exception instanceof RequestValidationException) {
    return {
      type: PROBLEM_TYPES.validationFailed,
      title: 'The request is not valid',
      status: exception.getStatus(),
      detail: exception.message,
      instance,
      errors: exception.fieldErrors,
    };
  }

  if (exception instanceof ProblemException) {
    return {
      type: exception.problemType,
      title: exception.title,
      status: exception.getStatus(),
      detail: exception.message,
      instance,
      ...(exception.fieldErrors.length > 0
        ? { errors: exception.fieldErrors }
        : {}),
    };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return {
      type: PROBLEM_TYPES.blank,
      title: STATUS_CODES[status] ?? 'Error',
      status,
      detail: exception.message,
      instance,
    };
  }

  // Errors raised by middleware before any route runs, such as the body
  // parser refusing a body over the size limit (413). They carry the status
  // themselves and are the caller's mistake, so they must not become a 500.
  const clientStatus = clientErrorStatus(exception);
  if (clientStatus !== undefined) {
    return {
      type: PROBLEM_TYPES.blank,
      title: STATUS_CODES[clientStatus] ?? 'Error',
      status: clientStatus,
      instance,
    };
  }

  return {
    type: PROBLEM_TYPES.blank,
    title: STATUS_CODES[500] ?? 'Internal Server Error',
    status: 500,
    detail: 'An unexpected error occurred. The request was not completed.',
    instance,
  };
}
