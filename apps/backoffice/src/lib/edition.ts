import type { SystemStatus } from "./api";

/**
 * What the header says about the edition: "Edition 2.0" in an edition 2.0
 * system, and nothing in edition 1.0, whose header is as it always was
 * (ADR-005 R4). An API that cannot be reached, or does not say, gets no
 * mark either: the console never claims an edition it was not told.
 */
export function editionMark(status: SystemStatus): string | null {
  return status.reachable && status.health.edition === "2.0"
    ? "Edition 2.0"
    : null;
}
