// @ts-check
import { createService, HttpError, isKey } from "@whitebank/sim-kit";

export const SIMULATED_FRAUD_CHECK = "simulated-fraud-check";

/**
 * A fraud check that is not one (ADR-005 R6). It answers "not flagged" for
 * every subject it is asked about, keeps nothing, and calls nothing.
 * Everything it returns says that it is simulated. What lending does with
 * a flag is lending's rule and is tested there; what this service adds to
 * the demonstration is a check that can be unavailable.
 *
 * @param {{ holdMs?: number }} [options]
 */
export function createFraudCheck({ holdMs } = {}) {
  return createService({
    name: "fraud check",
    provider: SIMULATED_FRAUD_CHECK,
    holdMs,
    routes: [
      {
        method: "POST",
        path: "/checks",
        handle: ({ body }) => {
          const subject = /** @type {Record<string, unknown>} */ (
            typeof body === "object" && body !== null ? body : {}
          );
          if (!isKey(subject.reference)) {
            throw new HttpError(
              400,
              "A check needs the reference of the person it is about.",
            );
          }
          return { body: { reference: subject.reference, flagged: false } };
        },
      },
    ],
  });
}
