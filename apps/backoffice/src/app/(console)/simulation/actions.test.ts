import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProblem } from "@/lib/problems";

// The action's collaborators are replaced: the API (called as the signed-in
// user) and Next.js's redirect, which works by throwing.
const callApiAsUser = vi.fn();
class Redirected extends Error {}
const redirect = vi.fn((path: string) => {
  throw new Redirected(path);
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ callApiAsUser }));
vi.mock("next/navigation", () => ({ redirect }));

const { setNextCallAction } = await import("./actions");

beforeEach(() => {
  vi.clearAllMocks();
});

/** Spec: openspec/specs/simulated-services/spec.md, "Console simulation controls". */
describe("setNextCallAction", () => {
  /** Scenario: Arming a failure in the console. */
  it("arms a credit bureau outage through the API, then shows the settings", async () => {
    callApiAsUser.mockResolvedValue({
      service: "CREDIT_BUREAU",
      nextCall: "OUTAGE",
    });

    await expect(setNextCallAction("CREDIT_BUREAU", "OUTAGE")).rejects.toThrow(
      "/simulation",
    );

    // The address says nothing about the change: the page shows the setting.
    expect(redirect).toHaveBeenCalledWith("/simulation");
    expect(callApiAsUser).toHaveBeenCalledTimes(1);
    expect(callApiAsUser).toHaveBeenCalledWith(
      "/api/simulation/CREDIT_BUREAU",
      {
        method: "PUT",
        body: { nextCall: "OUTAGE" },
      },
    );
  });

  it.each([
    ["SCREENING", "TIMEOUT"],
    ["SCREENING", "OK"],
    ["CREDIT_BUREAU", "OK"],
  ])("sets %s to %s", async (service, nextCall) => {
    callApiAsUser.mockResolvedValue({ service, nextCall });

    await expect(setNextCallAction(service, nextCall)).rejects.toThrow(
      "/simulation",
    );
    expect(redirect).toHaveBeenCalledWith("/simulation");

    expect(callApiAsUser).toHaveBeenCalledWith(`/api/simulation/${service}`, {
      method: "PUT",
      body: { nextCall },
    });
  });

  it.each([
    ["CORE_BANKING", "OUTAGE"],
    ["../auth/me", "OUTAGE"],
    ["CREDIT_BUREAU/../../auth/sign-out", "OK"],
    ["", "OUTAGE"],
    ["CREDIT_BUREAU", "EXPLODE"],
    ["CREDIT_BUREAU", ""],
  ])(
    "refuses service %j with behaviour %j from the browser without calling the API",
    async (service, nextCall) => {
      await expect(setNextCallAction(service, nextCall)).rejects.toThrow(
        "/simulation?set=refused",
      );

      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it("says the setting was not changed when the API refuses", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "/problems/rate-limited",
        title: "Too many requests",
        status: 429,
      }),
    );

    await expect(setNextCallAction("CREDIT_BUREAU", "OUTAGE")).rejects.toThrow(
      "/simulation?set=refused",
    );
  });

  it("says it does not know what happened when the API cannot be reached", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    await expect(setNextCallAction("CREDIT_BUREAU", "OUTAGE")).rejects.toThrow(
      "/simulation?set=unreachable",
    );
  });

  it("lets the redirect to sign-in through when the session has ended", async () => {
    callApiAsUser.mockRejectedValue(new Redirected("/sign-in"));

    await expect(setNextCallAction("CREDIT_BUREAU", "OUTAGE")).rejects.toThrow(
      "/sign-in",
    );
    expect(redirect).not.toHaveBeenCalled();
  });
});
