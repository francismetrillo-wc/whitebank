import "server-only";
import { connection } from "next/server";
import { ApiProblem, toProblem } from "./problems";

/**
 * Server-side access to the WhiteBank Lending API.
 *
 * The browser never calls the API directly. The Next.js server calls it over
 * the internal network, so the API address and the session token never reach
 * client-side code. Importing this file from a client component is a build
 * error ("server-only").
 */

/** Shape of GET /api/health. Kept in step with HealthResponse in apps/api. */
export interface ApiHealth {
  status: "ok";
  environment: string;
  /** Which build the API is: 1.0, or 2.0 with the borrower's journey. */
  edition?: string;
  database: "up";
  externalServices: string;
  checkedAt: string;
}

export type SystemStatus =
  | { reachable: true; health: ApiHealth }
  | { reachable: false; reason: string };

/**
 * Address of the API, read when a request arrives and not when the app is
 * built, so the same container image runs in any environment.
 */
async function apiBaseUrl(): Promise<string> {
  await connection();
  const url = process.env.API_INTERNAL_URL;
  if (!url) {
    throw new Error(
      "API_INTERNAL_URL is not set. Copy apps/backoffice/.env.example to apps/backoffice/.env.local.",
    );
  }
  return url.replace(/\/+$/, "");
}

export interface ApiCall {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
  /** The signed-in user's session token, sent as a bearer token. */
  token?: string | null;
}

/**
 * Calls the API and returns its JSON body, or null for an empty response.
 * Throws ApiProblem when the API answers with a problem document, so callers
 * decide what each refusal means for the user.
 */
export async function callApi<T>(path: string, call: ApiCall = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (call.body !== undefined) headers["Content-Type"] = "application/json";
  if (call.token) headers.Authorization = `Bearer ${call.token}`;

  const response = await fetch(`${await apiBaseUrl()}${path}`, {
    method: call.method ?? "GET",
    headers,
    body: call.body === undefined ? undefined : JSON.stringify(call.body),
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status === 204) return null as T;

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new ApiProblem(toProblem(payload, response.status));
  return payload as T;
}

/**
 * Opens the API's stream of changes as the signed-in user (edition 2.0).
 * The answer is returned as it is, unread: a stream when the API accepts
 * the session, a refusal otherwise. There is no time limit, since a stream
 * is meant to stay open; it is ended by `signal`, which the caller ties to
 * the browser's own request, so that a closed tab closes the API's stream.
 */
export async function openApiStream(
  path: string,
  token: string,
  signal: AbortSignal,
): Promise<Response> {
  return fetch(`${await apiBaseUrl()}${path}`, {
    headers: {
      Accept: "text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
    signal,
  });
}

export async function getSystemStatus(): Promise<SystemStatus> {
  // A missing address is a configuration error and is allowed to throw.
  const baseUrl = await apiBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/health`, {
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return { reachable: false, reason: "The API did not answer." };
  }

  if (!response.ok) {
    // The API reports failures as RFC 9457 problem documents.
    const problem = (await response.json().catch(() => null)) as {
      detail?: string;
    } | null;
    return {
      reachable: false,
      reason: problem?.detail ?? `The API answered ${response.status}.`,
    };
  }

  return { reachable: true, health: (await response.json()) as ApiHealth };
}
