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

const { prepareOfferAction } = await import("./offer-actions");

/** An application id, as the API issues them. */
const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";

beforeEach(() => {
  callApiAsUser.mockReset();
  redirect.mockClear();
});

/**
 * Spec: openspec/changes/add-borrower-journey/specs/borrower-offer,
 * "Console offer, documents and checklist".
 */
describe("prepareOfferAction", () => {
  /** Scenario: Preparing an offer in the console. */
  it("asks the API to prepare the offer, sending nothing, then shows the application", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "AUTO_APPROVED" });

    await expect(prepareOfferAction(APP)).rejects.toThrow(
      `/applications/${APP}`,
    );

    // The address says nothing: the page shows the offer, or why there is none.
    expect(redirect).toHaveBeenCalledWith(`/applications/${APP}`);
    expect(callApiAsUser).toHaveBeenCalledTimes(1);
    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/offer`,
      {
        method: "POST",
      },
    );
  });

  /** Scenario: A refused preparation is explained. */
  it("shows the application, saying the request was refused, when it already has an offer", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "/problems/wrong-state",
        title: "Wrong state",
        status: 409,
      }),
    );

    await expect(prepareOfferAction(APP)).rejects.toThrow(
      `/applications/${APP}?offer=refused`,
    );
  });

  it("does not say the offer was prepared when the service fails, or cannot be reached", async () => {
    callApiAsUser.mockRejectedValue(
      new ApiProblem({
        type: "about:blank",
        title: "Server error",
        status: 500,
      }),
    );
    await expect(prepareOfferAction(APP)).rejects.toThrow(
      `/applications/${APP}?offer=failed`,
    );

    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));
    await expect(prepareOfferAction(APP)).rejects.toThrow(
      `/applications/${APP}?offer=unreachable`,
    );
  });

  it("goes back to the application, which says what is the matter, when it is not found or not this role's to do", async () => {
    for (const [status, type] of [
      [404, "/problems/not-found"],
      [403, "/problems/not-permitted"],
    ] as const) {
      callApiAsUser.mockRejectedValue(
        new ApiProblem({ type, title: "Refused", status }),
      );
      await expect(prepareOfferAction(APP)).rejects.toThrow(
        new RegExp(`/applications/${APP}$`),
      );
    }
  });

  it("asks nothing of the API for something that is not an application id", async () => {
    await expect(prepareOfferAction("../../simulation")).rejects.toThrow(
      "/applications",
    );
    expect(callApiAsUser).not.toHaveBeenCalled();
  });
});
