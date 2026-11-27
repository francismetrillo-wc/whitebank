/**
 * The API reports every failure as an RFC 9457 problem document. This is the
 * console's copy of that shape, and the place where a problem becomes a
 * sentence for staff.
 */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: { field: string; messages: string[] }[];
}

/** Thrown by the console's API client when the API answers with a problem. */
export class ApiProblem extends Error {
  constructor(readonly problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
    this.name = "ApiProblem";
  }
}

/** Builds a problem from whatever the API sent, even if it was not a problem document. */
export function toProblem(payload: unknown, status: number): ProblemDetails {
  if (
    typeof payload === "object" &&
    payload !== null &&
    typeof (payload as ProblemDetails).type === "string" &&
    typeof (payload as ProblemDetails).title === "string"
  ) {
    return { ...(payload as ProblemDetails), status };
  }
  return {
    type: "about:blank",
    title: "Unexpected response",
    status,
    detail: `The API answered ${status}.`,
  };
}

/** What the sign-in page says for each way sign-in can fail. */
export function signInMessage(problem: ProblemDetails): string {
  switch (problem.type) {
    case "/problems/invalid-credentials":
      return "The username or password is not correct.";
    case "/problems/rate-limited":
      return "Too many attempts. Wait a minute and try again.";
    case "/problems/validation-failed":
      return "Enter your username and password.";
    default:
      return "Sign-in is not available right now. Try again in a moment.";
  }
}
