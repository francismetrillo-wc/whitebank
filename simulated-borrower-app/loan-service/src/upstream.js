// @ts-check
import { HttpError } from "@whitebank/sim-kit";

/**
 * Calls another system and waits only so long.
 *
 * What comes back is the other system's own status and body, whatever they
 * are: a refusal is an answer, and it is the caller's to relay. Only three
 * things are not an answer, and each becomes a refusal that names the
 * system (ADR-005 R6, R7):
 *
 * - it answered 503, or could not be reached: 503;
 * - it gave no answer in time: 504;
 * - it failed in a way of its own (another 5xx, or not JSON): 502.
 *
 * @param {{
 *   name: string,
 *   url: string,
 *   method?: string,
 *   body?: unknown,
 *   headers?: Record<string, string>,
 *   waitMs: number,
 * }} call
 * @returns {Promise<{ status: number, body: any }>}
 */
export async function ask({ name, url, method = "GET", body, headers, waitMs }) {
  /** @type {Response} */
  let response;
  let text;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(waitMs),
    });
    text = await response.text();
  } catch (error) {
    // Told by its name alone: the deadline's error is made by the runtime,
    // and what it is an instance of depends on where it was made.
    if (/** @type {{ name?: unknown } | null} */ (error)?.name === "TimeoutError") {
      throw new HttpError(504, `The ${name} did not answer in time.`, {
        service: name,
      });
    }
    throw new HttpError(503, `The ${name} is unavailable.`, { service: name });
  }

  if (response.status === 503) {
    throw new HttpError(503, `The ${name} is unavailable.`, { service: name });
  }
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : undefined;
  } catch {
    parsed = null;
  }
  if (response.status >= 500 || parsed === null) {
    throw new HttpError(502, `The ${name} failed.`, { service: name });
  }
  return { status: response.status, body: parsed };
}
