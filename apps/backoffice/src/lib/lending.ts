import "server-only";
import { cache } from "react";
import type {
  Applicant,
  Application,
  ApplicationSummary,
  Product,
} from "./applications";
import type { BookingItem } from "./bookings";
import type { Decision, Replay, ReplayOutcome } from "./decisions";
import { ApiProblem } from "./problems";
import type { ApprovalItem, ReviewReason } from "./review";
import { callApiAsUser } from "./session";
import type { SimulatorSetting } from "./simulation";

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

/** Every decision record of an application, oldest first. */
export async function listDecisions(
  applicationId: string,
): Promise<Decision[]> {
  return callApiAsUser<Decision[]>(
    `${applicationApiPath(applicationId)}/decisions`,
  );
}

/** True when the API could not be reached at all, as opposed to refusing. */
function didNotAnswer(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (error instanceof Error && error.name === "TimeoutError")
  );
}

/**
 * Replays one of an application's decisions: the API runs the record's own
 * policy version on the record's own stored inputs and compares the results.
 * It stores nothing, so the page asks for it while it is being drawn.
 *
 * The record id comes from the page's address, so it is not trusted. Only a
 * record that belongs to this application is replayed: its id must be one of
 * the ids the API has just listed for the application. Anything else is
 * "not found", and never becomes part of a path.
 */
export async function replayForPage(
  decisions: Decision[],
  recordId: string,
): Promise<ReplayOutcome> {
  const decision = decisions.find((each) => each.id === recordId);
  if (!decision) return { state: "not-found" };
  try {
    const replay = await callApiAsUser<Replay>(
      `/api/decisions/${decision.id}/replay`,
      { method: "POST" },
    );
    return { state: "replayed", decision, replay };
  } catch (error) {
    if (error instanceof ApiProblem && error.problem.status === 404) {
      return { state: "not-found" };
    }
    if (didNotAnswer(error)) return { state: "unavailable" };
    throw error;
  }
}

/** The applications awaiting an approver. Approvers only; the API decides. */
export const listApprovals = () =>
  callApiAsUser<ApprovalItem[]>("/api/approvals");

/** The reasons a person may give for an override or a decline. */
export const listReviewReasons = () =>
  callApiAsUser<ReviewReason[]>("/api/review/reason-codes");

/**
 * The applications approved or further along towards being booked. Loan
 * operations only; the API decides.
 */
export const listBookings = () => callApiAsUser<BookingItem[]>("/api/bookings");

/** How each simulated service will answer its next call. Any signed-in user. */
export const listSimulatorSettings = () =>
  callApiAsUser<SimulatorSetting[]>("/api/simulation");

/**
 * The same, for the notice every page carries. A notice must never take a
 * page down with it: if the settings cannot be read, there is no notice.
 * Being sent to sign in is not swallowed; that is thrown on as it is.
 */
export async function simulatorSettingsForNotice(): Promise<
  SimulatorSetting[]
> {
  try {
    return await listSimulatorSettings();
  } catch (error) {
    if (error instanceof ApiProblem || didNotAnswer(error)) return [];
    throw error;
  }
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

/**
 * The two lists the sidebar of edition 2.0 counts, asked for once for a
 * request however many parts of the page read them: the sidebar and the
 * list's own page share one call to the API. Nothing is kept from one
 * request to the next.
 */
export const listApplicationsOnce = cache(listApplications);
export const listBookingsOnce = cache(listBookings);
