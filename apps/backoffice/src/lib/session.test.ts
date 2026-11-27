import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProblem } from "./problems";

// The cookie store, the API client and Next.js's redirect (which works by
// throwing) are replaced, so these tests see exactly what this module asks
// of them.
const cookieStore = {
  get: vi.fn<(name: string) => { value: string } | undefined>(),
  set: vi.fn(),
  delete: vi.fn(),
};
const callApi = vi.fn();
class Redirected extends Error {}
const redirect = vi.fn((path: string) => {
  throw new Redirected(path);
});

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: () => Promise.resolve(cookieStore) }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("./api", () => ({ callApi }));

const {
  SESSION_COOKIE,
  callApiAsUser,
  clearSessionToken,
  getCurrentUser,
  readSessionToken,
  storeSessionToken,
} = await import("./session");

const problem = (status: number, type: string) =>
  new ApiProblem({ type, title: "x", status });

const signedInWith = (token: string | null) =>
  cookieStore.get.mockImplementation((name) =>
    token !== null && name === SESSION_COOKIE ? { value: token } : undefined,
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe("the session cookie", () => {
  const expiresAt = new Date("2026-12-01T09:00:00.000Z");
  const storedOptions = () =>
    cookieStore.set.mock.calls[0][2] as Record<string, unknown>;

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is unreadable by page scripts, same-site, and expires with the session", async () => {
    await storeSessionToken("issued-token", expiresAt);

    expect(cookieStore.set).toHaveBeenCalledWith(
      SESSION_COOKIE,
      "issued-token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        expires: expiresAt,
      }),
    );
  });

  it.each([
    ["not set", undefined],
    ["true", "true"],
    ["empty", ""],
    ["0", "0"],
    ["FALSE in capitals", "FALSE"],
  ])(
    "is HTTPS-only when SESSION_COOKIE_SECURE is %s",
    async (_label, value) => {
      vi.stubEnv("SESSION_COOKIE_SECURE", value);

      await storeSessionToken("issued-token", expiresAt);

      expect(storedOptions().secure).toBe(true);
    },
  );

  it("drops HTTPS-only for exactly SESSION_COOKIE_SECURE=false, the plain-HTTP local run", async () => {
    vi.stubEnv("SESSION_COOKIE_SECURE", "false");

    await storeSessionToken("issued-token", expiresAt);

    expect(storedOptions().secure).toBe(false);
  });

  it("is read back by name", async () => {
    signedInWith("a-token");
    expect(await readSessionToken()).toBe("a-token");

    signedInWith(null);
    expect(await readSessionToken()).toBeNull();
  });

  it("is removed by name", async () => {
    await clearSessionToken();

    expect(cookieStore.delete).toHaveBeenCalledWith(SESSION_COOKIE);
  });
});

describe("callApiAsUser", () => {
  it("sends the session token with the call and returns the API's answer", async () => {
    signedInWith("a-token");
    callApi.mockResolvedValue({ id: "case-1" });

    const result = await callApiAsUser("/api/cases/1", { method: "GET" });

    expect(result).toEqual({ id: "case-1" });
    expect(callApi).toHaveBeenCalledWith("/api/cases/1", {
      method: "GET",
      token: "a-token",
    });
  });

  it("goes to sign-in without calling the API when there is no session", async () => {
    signedInWith(null);

    await expect(callApiAsUser("/api/cases/1")).rejects.toThrow("/sign-in");

    expect(callApi).not.toHaveBeenCalled();
  });

  it("goes to sign-in when the API no longer accepts the session", async () => {
    signedInWith("a-forged-or-expired-token");
    callApi.mockRejectedValue(problem(401, "/problems/not-signed-in"));

    await expect(callApiAsUser("/api/cases/1")).rejects.toThrow("/sign-in");

    expect(redirect).toHaveBeenCalledWith("/sign-in");
  });

  it("passes any other refusal on to the page, and stays signed in", async () => {
    signedInWith("a-token");
    const refused = problem(403, "/problems/not-permitted");
    callApi.mockRejectedValue(refused);

    await expect(callApiAsUser("/api/cases/1")).rejects.toBe(refused);

    expect(redirect).not.toHaveBeenCalled();
  });

  it("passes on a failure to reach the API", async () => {
    signedInWith("a-token");
    const unreachable = new TypeError("fetch failed");
    callApi.mockRejectedValue(unreachable);

    await expect(callApiAsUser("/api/cases/1")).rejects.toBe(unreachable);

    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("getCurrentUser", () => {
  it("asks the API who the session belongs to", async () => {
    signedInWith("a-token");
    const user = { id: "u1", fullName: "Paolo Tan", role: "LOAN_OFFICER" };
    callApi.mockResolvedValue(user);

    expect(await getCurrentUser()).toEqual(user);
    expect(callApi).toHaveBeenCalledWith("/api/auth/me", { token: "a-token" });
  });
});
