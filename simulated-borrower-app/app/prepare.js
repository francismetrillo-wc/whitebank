// @ts-check
/**
 * Prepares the demonstration: one application, sent when the stack starts.
 *
 * The PRD's flow F2 begins with Joel Reyes's case already referred and in
 * the loan officer's queue. So that nobody has to apply as him first, the
 * page's server sends his application once, to the loan microservice, as
 * the page itself would: the same route, and the same body the Apply
 * screen builds. Lending receives and decides it like any other from the
 * app, and nothing in lending knows that a person did not press Apply.
 *
 * It is made once for a database. The safe-retry key is fixed, and lending
 * answers a key it has seen with the application first made, so a restart
 * makes no second one; after the data is reset, the next start makes it
 * again.
 *
 * Nothing here reaches a browser: this file is not among those the server
 * serves, and the address it is given is not in what the page is told.
 *
 *   PREPARE_LOAN_SERVICE_URL   where this server finds the loan
 *                              microservice. Unset: nothing is sent.
 */
import { applicationOf } from "./src/logic.js";

/** The one application: Joel Reyes, ₱200,000 over 36 months, as F2 has it. */
export const PREPARED = Object.freeze({
  customerReference: "CUS-0002",
  key: "prepared-f2-joel-reyes",
  chosen: Object.freeze({
    requestedAmountCentavos: 20_000_000,
    requestedTenorMonths: 36,
    consentCreditBureau: true,
    consentDataProcessing: true,
    consentTerms: true,
  }),
});

/** @typedef {"MADE" | "ALREADY_THERE" | "NOT_MADE"} Outcome */

/**
 * How patient the preparation is, unless told otherwise: how many tries,
 * how long between them, and how long it waits for each answer.
 */
export const PATIENCE = Object.freeze({
  tries: 10,
  waitMs: 3_000,
  timeoutMs: 20_000,
});

/**
 * Sends the prepared application, trying again while the loan microservice
 * cannot be reached or fails, and never throwing: the page is served
 * whether this works or not.
 *
 * Trying again is safe, because every try carries the same key. A 4xx is
 * a refusal, which the next try would only get again.
 *
 * @param {{
 *   loanServiceUrl: string,
 *   tries?: number,
 *   waitMs?: number,
 *   timeoutMs?: number,
 *   send?: typeof fetch,
 *   log?: (line: string) => void,
 *   pause?: (ms: number) => Promise<unknown>,
 *   deadline?: (ms: number) => AbortSignal,
 * }} options
 * @returns {Promise<Outcome>}
 */
export async function prepare({
  loanServiceUrl,
  tries = PATIENCE.tries,
  waitMs = PATIENCE.waitMs,
  timeoutMs = PATIENCE.timeoutMs,
  send = fetch,
  log = console.log,
  pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  deadline = (ms) => AbortSignal.timeout(ms),
}) {
  const url = `${loanServiceUrl.replace(/\/+$/, "")}/customers/${PREPARED.customerReference}/applications`;
  const body = JSON.stringify(applicationOf(PREPARED.chosen));
  /** @type {number | null} */
  let last = null;

  for (let attempt = 1; attempt <= tries; attempt += 1) {
    try {
      const response = await send(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": PREPARED.key,
        },
        body,
        signal: deadline(timeoutMs),
      });
      last = response.status;
      // The answer is not read: what was made is lending's to show.
      await response.arrayBuffer().catch(() => undefined);
    } catch {
      last = null;
    }
    if (last === 201) {
      log("prepared application: made");
      return "MADE";
    }
    if (last === 200) {
      log("prepared application: already there, nothing made");
      return "ALREADY_THERE";
    }
    if (last !== null && last < 500) break;
    if (attempt < tries) await pause(waitMs);
  }

  log(
    last === null
      ? "prepared application: not made, the loan service could not be reached"
      : `prepared application: not made, the loan service answered ${last}`,
  );
  return "NOT_MADE";
}

/**
 * Prepares when the setting asks for it, and does nothing when it does
 * not.
 * @param {Record<string, string | undefined>} env
 * @param {Omit<Parameters<typeof prepare>[0], "loanServiceUrl">} [options]
 * @returns {Promise<Outcome | "NOT_ASKED">}
 */
export async function prepareIfAsked(env, options = {}) {
  const loanServiceUrl = env.PREPARE_LOAN_SERVICE_URL;
  if (!loanServiceUrl) return "NOT_ASKED";
  return prepare({ ...options, loanServiceUrl });
}
