import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProblem } from "@/lib/problems";

// The actions' collaborators are replaced: the API client, the session
// cookie helpers and Next.js's redirect (which works by throwing).
const callApi = vi.fn();
const readSessionToken = vi.fn<() => Promise<string | null>>();
const storeSessionToken = vi.fn();
const clearSessionToken = vi.fn();
class Redirected extends Error {}
const redirect = vi.fn((path: string) => {
  throw new Redirected(path);
});

vi.mock("@/lib/api", () => ({ callApi }));
vi.mock("@/lib/session", () => ({
  readSessionToken,
  storeSessionToken,
  clearSessionToken,
}));
vi.mock("next/navigation", () => ({ redirect }));

const { signInAction, signOutAction } = await import("./actions");

const problem = (status: number, type: string) =>
  new ApiProblem({ type, title: "x", status });

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("signInAction", () => {
  const previous = { error: null, username: "" };
  const credentials = form({ username: " paolo.tan ", password: "secret-pw" });

  it("stores the session and opens the console when the API accepts the credentials", async () => {
    callApi.mockResolvedValue({
      token: "issued-token",
      expiresAt: "2026-12-01T09:00:00.000Z",
      user: {},
    });

    await expect(signInAction(previous, credentials)).rejects.toThrow("/");

    expect(callApi).toHaveBeenCalledWith("/api/auth/sign-in", {
      method: "POST",
      body: { username: "paolo.tan", password: "secret-pw" },
    });
    expect(storeSessionToken).toHaveBeenCalledWith(
      "issued-token",
      new Date("2026-12-01T09:00:00.000Z"),
    );
  });

  it("says the credentials are not correct, keeps the username, and stores nothing", async () => {
    callApi.mockRejectedValue(problem(401, "/problems/invalid-credentials"));

    const state = await signInAction(previous, credentials);

    expect(state).toEqual({
      error: "The username or password is not correct.",
      username: "paolo.tan",
    });
    expect(storeSessionToken).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("never returns the password to the page", async () => {
    callApi.mockRejectedValue(problem(401, "/problems/invalid-credentials"));

    const state = await signInAction(previous, credentials);

    expect(JSON.stringify(state)).not.toContain("secret-pw");
  });

  it("reports the service as unavailable when the API cannot be reached", async () => {
    callApi.mockRejectedValue(new TypeError("fetch failed"));

    const state = await signInAction(previous, credentials);

    expect(state.error).toMatch(/did not answer/);
    expect(storeSessionToken).not.toHaveBeenCalled();
  });
});

describe("signOutAction", () => {
  it("ends the session at the API, removes the cookie and returns to sign-in", async () => {
    readSessionToken.mockResolvedValue("a-token");
    callApi.mockResolvedValue(null);

    await expect(signOutAction()).rejects.toThrow("/sign-in");

    expect(callApi).toHaveBeenCalledWith("/api/auth/sign-out", {
      method: "POST",
      token: "a-token",
    });
    expect(clearSessionToken).toHaveBeenCalled();
  });

  it("treats a session the API no longer knows as already signed out", async () => {
    readSessionToken.mockResolvedValue("an-expired-token");
    callApi.mockRejectedValue(problem(401, "/problems/not-signed-in"));

    await expect(signOutAction()).rejects.toThrow("/sign-in");

    expect(clearSessionToken).toHaveBeenCalled();
  });

  it("keeps the cookie and reports failure when the API did not confirm the sign-out", async () => {
    readSessionToken.mockResolvedValue("a-token");
    callApi.mockRejectedValue(problem(429, "/problems/rate-limited"));

    await expect(signOutAction()).rejects.toThrow(/did not complete/);

    // The session may still be alive on the server, so the user is not told otherwise.
    expect(clearSessionToken).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("keeps the cookie when the API cannot be reached", async () => {
    readSessionToken.mockResolvedValue("a-token");
    callApi.mockRejectedValue(new TypeError("fetch failed"));

    await expect(signOutAction()).rejects.toThrow(/did not complete/);

    expect(clearSessionToken).not.toHaveBeenCalled();
  });

  it("just returns to sign-in when there is no session at all", async () => {
    readSessionToken.mockResolvedValue(null);

    await expect(signOutAction()).rejects.toThrow("/sign-in");

    expect(callApi).not.toHaveBeenCalled();
  });
});
