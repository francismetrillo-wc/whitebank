import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProblem } from "@/lib/problems";

// The actions' collaborators are replaced: the API (called as the signed-in
// user) and Next.js's redirect, which works by throwing.
const callApiAsUser = vi.fn();
class Redirected extends Error {}
const redirect = vi.fn((path: string) => {
  throw new Redirected(path);
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ callApiAsUser }));
vi.mock("next/navigation", () => ({ redirect }));

const { requestStatementsAction, runStatementAnalysisAction } =
  await import("./statement-actions");

/** An application id, as the API issues them. */
const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";
const PAGE = `/applications/${APP}`;
const refusal = (status: number, type: string) =>
  new ApiProblem({ type, title: "Refused", status });

beforeEach(() => {
  callApiAsUser.mockReset();
  redirect.mockClear();
});

/** Spec: openspec/specs/statement-request. */
describe.each([
  ["requestStatementsAction", requestStatementsAction, "statement-request"],
  [
    "runStatementAnalysisAction",
    runStatementAnalysisAction,
    "statement-analysis",
  ],
] as const)("%s", (_name, action, route) => {
  it("asks the API, sending nothing, then shows the application with nothing claimed in the address", async () => {
    callApiAsUser.mockResolvedValue({ id: APP });

    await expect(action(APP)).rejects.toThrow(PAGE);

    expect(redirect).toHaveBeenCalledWith(PAGE);
    expect(callApiAsUser).toHaveBeenCalledTimes(1);
    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${APP}/${route}`,
      { method: "POST" },
    );
  });

  it("says the request was not taken when the application has changed", async () => {
    callApiAsUser.mockRejectedValue(refusal(409, "/problems/wrong-state"));

    await expect(action(APP)).rejects.toThrow(`${PAGE}?statements=refused`);
  });

  it("says the service gave no answer, and nothing was recorded, on a 503 of that kind", async () => {
    callApiAsUser.mockRejectedValue(
      refusal(503, "/problems/service-unavailable"),
    );

    await expect(action(APP)).rejects.toThrow(`${PAGE}?statements=unavailable`);
  });

  it("says the lending service failed on any other failure of its own", async () => {
    callApiAsUser.mockRejectedValue(refusal(500, "about:blank"));

    await expect(action(APP)).rejects.toThrow(`${PAGE}?statements=failed`);
  });

  it("says the lending service could not be reached", async () => {
    callApiAsUser.mockRejectedValue(
      Object.assign(new TypeError("fetch failed"), {
        cause: { code: "ECONNREFUSED" },
      }),
    );

    await expect(action(APP)).rejects.toThrow(`${PAGE}?statements=unreachable`);
  });

  it.each([
    [403, "/problems/not-permitted"],
    [404, "/problems/not-found"],
  ])(
    "shows the application's page, which says so itself, on a %i",
    async (status, type) => {
      callApiAsUser.mockRejectedValue(refusal(status, type));

      await expect(action(APP)).rejects.toThrow(PAGE);
      expect(redirect).toHaveBeenCalledWith(PAGE);
    },
  );

  it.each(["..", "not-an-id", "", `${APP}/../offer`])(
    "asks the API nothing for the id %j, which is not shaped like one",
    async (id) => {
      await expect(action(id)).rejects.toThrow("/applications");

      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it("does not hide a failure it does not know", async () => {
    callApiAsUser.mockRejectedValue(new Error("something else"));

    await expect(action(APP)).rejects.toThrow("something else");
  });
});
