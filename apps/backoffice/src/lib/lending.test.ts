import { beforeEach, describe, expect, it, vi } from "vitest";
import { bureauOutageReferral, mariaApproval } from "@/test-support/decisions";
import { ApiProblem } from "./problems";

const callApiAsUser = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("./session", () => ({ callApiAsUser }));

const {
  applicationApiPath,
  getApplication,
  listApplications,
  listDecisions,
  listSimulatorSettings,
  loadForPage,
  replayForPage,
  simulatorSettingsForNotice,
} = await import("./lending");

const problem = (status: number, type: string) =>
  new ApiProblem({ type, title: "x", status });

beforeEach(() => {
  vi.clearAllMocks();
});

/** Spec: "A role without access is told so". */
describe("loadForPage", () => {
  it("hands the page what the API returned", async () => {
    const applications = [{ reference: "APP-000001" }];

    expect(await loadForPage(() => Promise.resolve(applications))).toEqual({
      state: "loaded",
      data: applications,
    });
  });

  it("tells the page its role may not see this, and gives it no data", async () => {
    const loaded = await loadForPage(() =>
      Promise.reject(problem(403, "/problems/not-permitted")),
    );

    expect(loaded).toEqual({ state: "not-permitted" });
    expect(loaded).not.toHaveProperty("data");
  });

  it.each([
    [404, "/problems/not-found"],
    [400, "/problems/validation-failed"],
  ])("tells the page there is no such thing for a %d", async (status, type) => {
    const loaded = await loadForPage(() =>
      Promise.reject(problem(status, type)),
    );

    expect(loaded).toEqual({ state: "not-found" });
  });

  it.each([
    ["a rate limit", problem(429, "/problems/rate-limited")],
    ["a server failure", problem(500, "about:blank")],
    ["an unreachable API", new TypeError("fetch failed")],
    ["the redirect to sign-in", new Error("NEXT_REDIRECT")],
  ])(
    "passes %s on, and does not call it a role problem",
    async (_label, failure) => {
      await expect(loadForPage(() => Promise.reject(failure))).rejects.toBe(
        failure,
      );
    },
  );
});

describe("what the pages read", () => {
  it("asks the API as the signed-in user", async () => {
    callApiAsUser.mockResolvedValue([]);

    await listApplications();

    expect(callApiAsUser).toHaveBeenCalledWith("/api/applications");
  });

  it("asks for an application by its id", async () => {
    callApiAsUser.mockResolvedValue({});
    const id = "a7a3e776-f516-411b-afbb-c3db348cadc2";

    await getApplication(id);

    expect(callApiAsUser).toHaveBeenCalledWith(`/api/applications/${id}`);
  });
});

describe("applicationApiPath", () => {
  it("builds the path for an id the API could have issued", () => {
    expect(applicationApiPath("A7A3E776-F516-411B-AFBB-C3DB348CADC2")).toBe(
      "/api/applications/A7A3E776-F516-411B-AFBB-C3DB348CADC2",
    );
  });

  it.each([
    "..",
    ".",
    "../auth/me",
    "..%2Fauth%2Fme",
    "not-an-id",
    "",
    "a7a3e776-f516-411b-afbb-c3db348cadc2/submit",
    "a7a3e776-f516-411b-afbb-c3db348cadc2?x=1",
    " a7a3e776-f516-411b-afbb-c3db348cadc2",
  ])("answers %j as not found, and builds no path from it", (id) => {
    let thrown: unknown;
    try {
      applicationApiPath(id);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(ApiProblem);
    expect((thrown as ApiProblem).problem).toMatchObject({
      type: "/problems/not-found",
      status: 404,
    });
  });

  it("means an address that is not an id never reaches the API", async () => {
    const loaded = await loadForPage(() => getApplication(".."));

    expect(loaded).toEqual({ state: "not-found" });
    expect(callApiAsUser).not.toHaveBeenCalled();
  });
});

describe("listDecisions", () => {
  it("asks for the records of the application", async () => {
    callApiAsUser.mockResolvedValue([]);
    const id = "a7a3e776-f516-411b-afbb-c3db348cadc2";

    await listDecisions(id);

    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/applications/${id}/decisions`,
    );
  });

  it("builds no path from an address that is not an id", async () => {
    await expect(listDecisions("../auth/me")).rejects.toBeInstanceOf(
      ApiProblem,
    );
    expect(callApiAsUser).not.toHaveBeenCalled();
  });
});

/** Spec: credit-decision, "Console decision view". */
describe("replayForPage", () => {
  const decisions = [bureauOutageReferral, mariaApproval];
  const matching = {
    recordId: mariaApproval.id,
    policyVersion: "v1",
    matches: true,
  };

  /** Scenario: Replaying in the console. */
  it("asks the API to replay the record, and hands the page its answer", async () => {
    callApiAsUser.mockResolvedValue(matching);

    const outcome = await replayForPage(decisions, mariaApproval.id);

    expect(callApiAsUser).toHaveBeenCalledWith(
      `/api/decisions/${mariaApproval.id}/replay`,
      { method: "POST" },
    );
    expect(outcome).toEqual({
      state: "replayed",
      decision: mariaApproval,
      replay: matching,
    });
  });

  /** Scenario: A replay that cannot be made is explained. */
  it.each([
    "55555555-5555-4555-8555-555555555555",
    "not-an-id",
    "..",
    `${mariaApproval.id}/../../auth/me`,
    "",
  ])(
    "answers %j as not found without asking the API: it is not one of this application's records",
    async (recordId) => {
      expect(await replayForPage(decisions, recordId)).toEqual({
        state: "not-found",
      });
      expect(callApiAsUser).not.toHaveBeenCalled();
    },
  );

  it("says not found when the API no longer has the record", async () => {
    callApiAsUser.mockRejectedValue(problem(404, "/problems/not-found"));

    expect(await replayForPage(decisions, mariaApproval.id)).toEqual({
      state: "not-found",
    });
  });

  it("says the replay could not be made when the API does not answer", async () => {
    callApiAsUser.mockRejectedValue(new TypeError("fetch failed"));

    expect(await replayForPage(decisions, mariaApproval.id)).toEqual({
      state: "unavailable",
    });
  });

  it.each([
    ["a refusal for the role", problem(403, "/problems/not-permitted")],
    ["a server failure", problem(500, "about:blank")],
    ["the redirect to sign-in", new Error("NEXT_REDIRECT")],
  ])("passes %s on", async (_label, failure) => {
    callApiAsUser.mockRejectedValue(failure);

    await expect(replayForPage(decisions, mariaApproval.id)).rejects.toBe(
      failure,
    );
  });
});

/** Spec: simulated-services, "Console simulation controls". */
describe("the simulation settings", () => {
  const armed = [
    { service: "CREDIT_BUREAU", nextCall: "OUTAGE" },
    { service: "SCREENING", nextCall: "OK" },
  ];

  it("are read from the API as the signed-in user", async () => {
    callApiAsUser.mockResolvedValue(armed);

    expect(await listSimulatorSettings()).toEqual(armed);
    expect(callApiAsUser).toHaveBeenCalledWith("/api/simulation");
  });

  it("reach the notice as they are", async () => {
    callApiAsUser.mockResolvedValue(armed);

    expect(await simulatorSettingsForNotice()).toEqual(armed);
  });

  it.each([
    ["a refusal", problem(403, "/problems/not-permitted")],
    ["a server failure", problem(500, "about:blank")],
    ["an unreachable API", new TypeError("fetch failed")],
  ])(
    "leave the page without a notice, and standing, after %s",
    async (_label, failure) => {
      callApiAsUser.mockRejectedValue(failure);

      expect(await simulatorSettingsForNotice()).toEqual([]);
    },
  );

  it("do not swallow the redirect to sign-in", async () => {
    const redirected = new Error("NEXT_REDIRECT");
    callApiAsUser.mockRejectedValue(redirected);

    await expect(simulatorSettingsForNotice()).rejects.toBe(redirected);
  });
});
