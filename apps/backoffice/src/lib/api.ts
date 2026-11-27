import { connection } from "next/server";

/**
 * Server-side access to the WhiteBank Lending API.
 *
 * The browser never calls the API directly. The Next.js server calls it over
 * the internal network, so the API address and (later) the session cookie
 * never have to be exposed to client-side code.
 */

/** Shape of GET /api/health. Kept in step with HealthResponse in apps/api. */
export interface ApiHealth {
  status: "ok";
  environment: string;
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
