import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSystemStatus } from "./api";

// `connection()` only marks the render as request-time; there is no request in a unit test.
vi.mock("next/server", () => ({
  connection: () => Promise.resolve(),
}));
// "server-only" exists to break a browser build that imports this file. A unit test is neither.
vi.mock("server-only", () => ({}));

const health = {
  status: "ok",
  environment: "test",
  database: "up",
  externalServices: "simulated",
  checkedAt: "2026-11-27T16:30:00.000Z",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("getSystemStatus", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("API_INTERNAL_URL", "http://api:3001");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });

  it("returns the API's health when the API answers", async () => {
    fetchMock.mockResolvedValue(jsonResponse(health));

    await expect(getSystemStatus()).resolves.toEqual({
      reachable: true,
      health,
    });
  });

  it("calls the health endpoint of the configured API, ignoring a trailing slash", async () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:3001/");
    fetchMock.mockResolvedValue(jsonResponse(health));

    await getSystemStatus();

    expect(fetchMock.mock.calls[0][0]).toBe("http://api:3001/api/health");
  });

  it("reports the API as unreachable when the request fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(getSystemStatus()).resolves.toEqual({
      reachable: false,
      reason: "The API did not answer.",
    });
  });

  it("shows the reason the API gives in its problem document", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          type: "about:blank",
          title: "Service Unavailable",
          status: 503,
          detail: "The database is not reachable.",
        },
        503,
      ),
    );

    await expect(getSystemStatus()).resolves.toEqual({
      reachable: false,
      reason: "The database is not reachable.",
    });
  });

  it("falls back to the status code when the error body is not a problem document", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));

    await expect(getSystemStatus()).resolves.toEqual({
      reachable: false,
      reason: "The API answered 502.",
    });
  });

  it("fails loudly, naming the variable, when the API address is not configured", async () => {
    vi.stubEnv("API_INTERNAL_URL", "");

    await expect(getSystemStatus()).rejects.toThrow(/API_INTERNAL_URL/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
