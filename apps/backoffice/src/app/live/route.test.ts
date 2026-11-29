import { beforeEach, describe, expect, it, vi } from "vitest";

// The session cookie and the call to the API are replaced, so these tests
// see exactly what the relay asks of each and what it answers.
const readSessionToken = vi.fn<() => Promise<string | null>>();
const openApiStream =
  vi.fn<
    (path: string, token: string, signal: AbortSignal) => Promise<Response>
  >();

vi.mock("@/lib/session", () => ({ readSessionToken }));
vi.mock("@/lib/api", () => ({ openApiStream }));

const { GET } = await import("./route");

/**
 * Spec: openspec/changes/add-live-console-updates/specs/live-updates, "The
 * console shows a change without being reloaded" (the relay).
 */
const asked = (signal?: AbortSignal) =>
  new Request("http://localhost:4000/live", { signal });
const stream = (text: string) =>
  new Response(text, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("the console's relay of the stream of changes", () => {
  it("passes the API's stream on as it is, asked for with the session's token", async () => {
    readSessionToken.mockResolvedValue("marcos-token");
    openApiStream.mockResolvedValue(stream("event: ready\ndata: {}\n\n"));

    const answer = await GET(asked());

    expect(openApiStream).toHaveBeenCalledWith(
      "/api/changes",
      "marcos-token",
      expect.any(AbortSignal),
    );
    expect(answer.status).toBe(200);
    expect(await answer.text()).toBe("event: ready\ndata: {}\n\n");
  });

  it("says it is an event stream that must not be stored or transformed on the way", async () => {
    readSessionToken.mockResolvedValue("marcos-token");
    openApiStream.mockResolvedValue(stream(""));

    const answer = await GET(asked());

    expect(answer.headers.get("content-type")).toBe(
      "text/event-stream; charset=utf-8",
    );
    expect(answer.headers.get("cache-control")).toBe("no-cache, no-transform");
  });

  it("never passes the token on to the browser", async () => {
    readSessionToken.mockResolvedValue("marcos-token");
    openApiStream.mockResolvedValue(stream("event: ready\ndata: {}\n\n"));

    const answer = await GET(asked());

    expect(JSON.stringify([...answer.headers])).not.toContain("marcos-token");
    expect(await answer.text()).not.toContain("marcos-token");
  });

  it("ends the API's stream when the browser's request ends: the two share one signal", async () => {
    readSessionToken.mockResolvedValue("marcos-token");
    openApiStream.mockResolvedValue(stream(""));
    const browser = new AbortController();

    await GET(asked(browser.signal));
    const [, , given] = openApiStream.mock.calls[0];
    expect(given.aborted).toBe(false);
    browser.abort();

    expect(given.aborted).toBe(true);
  });

  it("with no session: 401 and no body, and the API is not asked", async () => {
    readSessionToken.mockResolvedValue(null);

    const answer = await GET(asked());

    expect(answer.status).toBe(401);
    expect(await answer.text()).toBe("");
    expect(openApiStream).not.toHaveBeenCalled();
  });

  it.each([
    [401, "a session the API no longer accepts"],
    [403, "a caller the API does not admit"],
    [404, "an edition 1.0 system, which has no stream"],
  ])("passes on the API's %i (%s) as a status with no body", async (status) => {
    readSessionToken.mockResolvedValue("a-token");
    openApiStream.mockResolvedValue(
      new Response(JSON.stringify({ type: "/problems/x", detail: "why" }), {
        status,
      }),
    );

    const answer = await GET(asked());

    expect(answer.status).toBe(status);
    expect(await answer.text()).toBe("");
  });

  it.each([500, 503, 418])(
    "answers 502 with no body when the API answers %i",
    async (status) => {
      readSessionToken.mockResolvedValue("a-token");
      openApiStream.mockResolvedValue(new Response("oops", { status }));

      const answer = await GET(asked());

      expect(answer.status).toBe(502);
      expect(await answer.text()).toBe("");
    },
  );

  it("answers 502 when the API cannot be reached", async () => {
    readSessionToken.mockResolvedValue("a-token");
    openApiStream.mockRejectedValue(new TypeError("fetch failed"));

    const answer = await GET(asked());

    expect(answer.status).toBe(502);
    expect(await answer.text()).toBe("");
  });
});
