import { describe, expect, it } from "vitest";
import type { ApiHealth } from "./api";
import { editionMark } from "./edition";

/**
 * Spec: openspec/changes/add-borrower-journey/specs/system-editions, "The
 * console says when it is edition 2.0".
 */
const health = (edition?: string): ApiHealth => ({
  status: "ok",
  environment: "local",
  edition,
  database: "up",
  externalServices: "simulated",
  checkedAt: "2026-12-01T02:00:00.000Z",
});

describe("the edition mark in the header", () => {
  it("reads 'Edition 2.0' in an edition 2.0 system", () => {
    expect(editionMark({ reachable: true, health: health("2.0") })).toBe(
      "Edition 2.0",
    );
  });

  it("is absent in an edition 1.0 system", () => {
    expect(editionMark({ reachable: true, health: health("1.0") })).toBeNull();
  });

  it("is absent when the API does not state an edition, or cannot be reached", () => {
    expect(editionMark({ reachable: true, health: health() })).toBeNull();
    expect(
      editionMark({ reachable: false, reason: "The API did not answer." }),
    ).toBeNull();
  });
});
