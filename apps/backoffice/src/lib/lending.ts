import "server-only";
import type {
  Applicant,
  Application,
  ApplicationSummary,
  Product,
} from "./applications";
import { ApiProblem } from "./problems";
import { callApiAsUser } from "./session";

/**
 * What the console's pages read from the lending API. Every call goes
 * through callApiAsUser: it carries the signed-in user's session, and the
 * API decides whether that user may see what was asked for.
 */

export const listProducts = () => callApiAsUser<Product[]>("/api/products");

export const listApplicants = () =>
  callApiAsUser<Applicant[]>("/api/applicants");

export const listApplications = () =>
  callApiAsUser<ApplicationSummary[]>("/api/applications");

/** The shape of an id the API issues (a UUID). */
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The API's path for one application.
 *
 * The id comes from an address or from the browser, so it is not trusted.
 * Anything that is not shaped like an id is answered as "not found" here
 * and never becomes part of a path: an id of ".." would otherwise turn
 * `/api/applications/../submit` into a different route.
 */
export function applicationApiPath(id: string): string {
  if (!ID.test(id)) {
    throw new ApiProblem({
      type: "/problems/not-found",
      title: "Not found",
      status: 404,
      detail: "There is no application with this id.",
    });
  }
  return `/api/applications/${id}`;
}

export async function getApplication(id: string): Promise<Application> {
  return callApiAsUser<Application>(applicationApiPath(id));
}

/**
 * How a page's request to the API ended: with what it asked for, or with
 * one of the two answers a page shows as a notice.
 */
export type Loaded<T> =
  | { state: "loaded"; data: T }
  | { state: "not-permitted" }
  | { state: "not-found" };

/**
 * Runs a page's request to the API and sorts out how it ended.
 *
 * - The API says this role may not see it (403): the page is told so and
 *   gets no data. The decision is the API's; the console only reports it.
 * - The API says there is no such thing, or the address is not a valid id
 *   (404, 400): the page is told it was not found.
 * - Anything else is thrown on, to the error page.
 *
 * Both notices are drawn by the page itself, on the server, so they are in
 * the page whether or not a script runs in the browser.
 */
export async function loadForPage<T>(
  load: () => Promise<T>,
): Promise<Loaded<T>> {
  try {
    return { state: "loaded", data: await load() };
  } catch (error) {
    if (error instanceof ApiProblem) {
      const { status } = error.problem;
      if (status === 403) return { state: "not-permitted" };
      if (status === 404 || status === 400) return { state: "not-found" };
    }
    throw error;
  }
}
