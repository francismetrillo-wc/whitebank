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

const { bookingAction } = await import("./booking-actions");

/** An application id, as the API issues them. */
const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";
const PAGE = `/applications/${APP}`;

const problem = (status: number, type: string) =>
  new ApiProblem({ type, title: "Refused", status } as never);

beforeEach(() => {
  vi.clearAllMocks();
});

/**
 * Spec: openspec/changes/add-booking/specs/booking/spec.md, "Console
 * bookings".
 */
describe("bookingAction", () => {
  /** Scenario: Booking in the console. */
  it.each([
    ["submit", "booking"],
    ["check", "booking/check"],
    ["retry", "booking/retry"],
  ])(
    "sends %s to the API's own route, carrying nothing, then shows the application",
    async (act, route) => {
      callApiAsUser.mockResolvedValue({ id: APP });

      await expect(bookingAction(APP, act)).rejects.toThrow(PAGE);

      expect(callApiAsUser).toHaveBeenCalledTimes(1);
      expect(callApiAsUser).toHaveBeenCalledWith(
        `/api/applications/${APP}/${route}`,
        { method: "POST" },
      );
      // The address says nothing about the act: the page shows its result.
      expect(redirect).toHaveBeenCalledWith(PAGE);
    },
  );

  /** Scenario: A failed booking in the console. */
  it("shows the application without a notice when the booking failed: the API answered with the application, and the page says what it holds", async () => {
    callApiAsUser.mockResolvedValue({ id: APP, status: "BOOKING_FAILED" });

    await expect(bookingAction(APP, "check")).rejects.toThrow(PAGE);

    expect(redirect).toHaveBeenCalledWith(PAGE);
  });

  /** Scenario: A refused booking act is explained. */
  it.each([
    [409, "/problems/wrong-state"],
    [403, "/problems/maker-checker"],
    [403, "/problems/not-permitted"],
    [400, "/problems/validation-failed"],
  ])(
    "says only that the act did not go through when the API refuses it with %i %s",
    async (status, type) => {
      callApiAsUser.mockRejectedValue(problem(status, type));

      await expect(bookingAction(APP, "check")).rejects.toThrow(
        `${PAGE}?booking=refused`,
      );

      // The reason is not in the address: the page reads it from the
      // application as the API then describes it.
      expect(redirect).toHaveBeenCalledWith(`${PAGE}?booking=refused`);
    },
  );

  it("says the API was asked too often when it answers 429, not that the application changed", async () => {
    callApiAsUser.mockRejectedValue(problem(429, "/problems/rate-limited"));

    await expect(bookingAction(APP, "check")).rejects.toThrow(
      `${PAGE}?booking=busy`,
    );
  });

  it("says the lending service failed when it answers 500", async () => {
    callApiAsUser.mockRejectedValue(problem(500, "about:blank"));

    await expect(bookingAction(APP, "retry")).rejects.toThrow(
      `${PAGE}?booking=failed`,
    );
  });

  it("says it is not known what happened when the lending service did not answer", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    await expect(bookingAction(APP, "check")).rejects.toThrow(
      `${PAGE}?booking=unreachable`,
    );
  });

  it("leaves a 404 to the application's own page, which says nothing was found", async () => {
    callApiAsUser.mockRejectedValue(problem(404, "/problems/not-found"));

    await expect(bookingAction(APP, "submit")).rejects.toThrow(PAGE);

    expect(redirect).toHaveBeenCalledWith(PAGE);
  });

  /** Scenario: A booking page that is not offered. */
  it.each(["approve", "", "check/../../auth/me", "CHECK"])(
    "does not send %j as an act: it comes back from the browser, and is not trusted",
    async (act) => {
      await expect(bookingAction(APP, act)).rejects.toThrow(PAGE);

      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it.each(["..", "not-an-id", "", `${APP}/../x`])(
    "does not send an id that is not one (%j), and has no application page to go back to",
    async (id) => {
      await expect(bookingAction(id, "check")).rejects.toThrow("/");

      expect(callApiAsUser).not.toHaveBeenCalled();
      expect(redirect).toHaveBeenCalledWith("/");
    },
  );

  it("does not swallow an error it does not understand", async () => {
    callApiAsUser.mockRejectedValue(new RangeError("something else"));

    await expect(bookingAction(APP, "check")).rejects.toThrow(RangeError);
  });

  it("never puts a value in the address that says the act worked", async () => {
    callApiAsUser.mockResolvedValue({});

    for (const act of ["submit", "check", "retry"]) {
      await expect(bookingAction(APP, act)).rejects.toThrow(Redirected);
    }

    for (const [path] of redirect.mock.calls) {
      expect(path).not.toMatch(/[?&]/);
    }
  });
});
