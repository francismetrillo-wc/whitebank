// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiHealth, SystemStatus } from "@/lib/api";

const getSystemStatus = vi.fn<() => Promise<SystemStatus>>();
const getCurrentUser = vi.fn<() => Promise<unknown>>();
vi.mock("@/lib/system-status", () => ({
  systemStatusOnce: getSystemStatus,
}));
vi.mock("@/lib/session", () => ({ getCurrentUser }));
vi.mock("@/components/live-updates", () => ({
  LiveUpdates: () => <span data-testid="live-updates" />,
}));

const { LiveUpdatesForStaff } = await import("./live-updates-for-staff");
const { isEditionTwo } = await import("@/lib/edition");

/**
 * Spec: openspec/changes/add-live-console-updates/specs/live-updates,
 * "Nothing of this in edition 1.0".
 */
const health = (edition?: string): ApiHealth => ({
  status: "ok",
  environment: "local",
  edition,
  database: "up",
  externalServices: "simulated",
  checkedAt: "2026-12-01T02:00:00.000Z",
});
const drawn = async () => {
  const { container } = render(await LiveUpdatesForStaff());
  return container.querySelector('[data-testid="live-updates"]') !== null;
};

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ id: "marco" });
});
afterEach(cleanup);

describe("live updates are for edition 2.0", () => {
  it("are switched on when the API says it is edition 2.0", async () => {
    getSystemStatus.mockResolvedValue({
      reachable: true,
      health: health("2.0"),
    });

    expect(await drawn()).toBe(true);
  });

  it.each<[string, SystemStatus]>([
    ["edition 1.0", { reachable: true, health: health("1.0") }],
    ["an API that states no edition", { reachable: true, health: health() }],
    ["an API that cannot be reached", { reachable: false, reason: "down" }],
  ])("are not rendered at all in %s", async (_what, status) => {
    getSystemStatus.mockResolvedValue(status);

    expect(await drawn()).toBe(false);
  });

  it("ask who is signed in first, so that nobody without a session listens", async () => {
    getCurrentUser.mockRejectedValue(new Error("sent to sign in"));
    getSystemStatus.mockResolvedValue({
      reachable: true,
      health: health("2.0"),
    });

    await expect(LiveUpdatesForStaff()).rejects.toThrow("sent to sign in");
    expect(getSystemStatus).not.toHaveBeenCalled();
  });

  it("the console never claims an edition the API did not state", () => {
    expect(isEditionTwo({ reachable: true, health: health("2.0") })).toBe(true);
    expect(isEditionTwo({ reachable: true, health: health("1.0") })).toBe(
      false,
    );
    expect(isEditionTwo({ reachable: true, health: health() })).toBe(false);
    expect(isEditionTwo({ reachable: false, reason: "down" })).toBe(false);
  });
});
