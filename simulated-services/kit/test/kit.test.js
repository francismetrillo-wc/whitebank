// @ts-check
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createService,
  createStore,
  HttpError,
  isCentavos,
  isKey,
  reference,
} from "../src/index.js";
import { started } from "../src/testing.js";

/** A service with one route that counts what it did. */
function counter() {
  const done = { count: 0 };
  const service = createService({
    name: "counting service",
    provider: "simulated-counter",
    holdMs: 3000,
    routes: [
      {
        method: "POST",
        path: "/things/:id",
        handle: ({ params, body }) => {
          if (params.id === "refused") throw new HttpError(422, "Not this one.");
          done.count += 1;
          return { status: 201, body: { id: params.id, given: body ?? null } };
        },
      },
      { method: "GET", path: "/things", handle: () => ({ body: { ...done } }) },
      {
        method: "GET",
        path: "/asked/:id",
        handle: ({ params, query }) => ({
          body: {
            id: params.id,
            colour: query.get("colour"),
            sizes: query.getAll("size"),
          },
        }),
      },
    ],
  });
  return { service, done };
}

/** @type {(() => Promise<void>)[]} */
const stops = [];
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()));
});
async function running() {
  const { service, done } = counter();
  const api = await started(service);
  stops.push(api.stop);
  return { api, done };
}

describe("a simulated service", () => {
  it("answers in JSON and says where the answer came from", async () => {
    const { api } = await running();
    const answer = await api.post("/things/a", { x: 1 });

    expect(answer.status).toBe(201);
    expect(answer.headers.get("content-type")).toMatch(/application\/json/);
    expect(answer.body).toEqual({
      id: "a",
      given: { x: 1 },
      provider: { provider: "simulated-counter", mode: "simulated" },
    });
  });

  it("hands a route what follows the question mark, apart from the path it is matched by", async () => {
    const { api } = await running();

    const asked = await api.get("/asked/a?colour=red&size=1&size=2");
    expect(asked.status).toBe(200);
    expect(asked.body).toMatchObject({
      id: "a",
      colour: "red",
      sizes: ["1", "2"],
    });

    // No query is no values, not a failure.
    expect((await api.get("/asked/b")).body).toMatchObject({
      id: "b",
      colour: null,
      sizes: [],
    });
  });

  it("answers its health with status 200 and its name", async () => {
    const { api } = await running();
    const health = await api.get("/health");

    expect(health.status).toBe(200);
    expect(health.body).toMatchObject({
      status: "ok",
      service: "counting service",
    });
  });

  it("refuses a route it does not have with 404, and a wrong method with 405", async () => {
    const { api } = await running();

    expect((await api.get("/nothing")).status).toBe(404);
    expect((await api.get("/things/a/more")).status).toBe(404);
    expect((await api.call("DELETE", "/things/a")).status).toBe(405);
    expect((await api.get("/things/a")).status).toBe(405);
  });

  it("refuses a body that is not JSON, or is over 10 kB, with 400, and does nothing", async () => {
    const { api, done } = await running();

    const notJson = await api.call("POST", "/things/a", undefined, {
      raw: "{not json",
    });
    const tooLarge = await api.post("/things/a", { text: "x".repeat(11 * 1024) });

    expect(notJson.status).toBe(400);
    expect(tooLarge.status).toBe(400);
    expect(done.count).toBe(0);
  });

  it("answers a refusal a route makes with that status", async () => {
    const { api } = await running();
    const answer = await api.post("/things/refused");

    expect(answer.status).toBe(422);
    expect(answer.body.error).toBe("Not this one.");
  });

  it("allows only the origin it was told to", async () => {
    const service = createService({
      name: "page's service",
      provider: "simulated-x",
      allowOrigin: "http://localhost:4002",
      routes: [],
    });
    const api = await started(service);
    stops.push(api.stop);

    const preflight = await api.call("OPTIONS", "/health", undefined, {
      headers: { Origin: "http://evil.example" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:4002",
    );
    // A service not told of any origin allows none.
    const { api: plain } = await running();
    expect(
      (await plain.get("/health")).headers.get("access-control-allow-origin"),
    ).toBeNull();
  });
});

describe("the failure control", () => {
  it("answers normally to begin with", async () => {
    const { api } = await running();

    expect((await api.get("/control")).body).toMatchObject({
      service: "counting service",
      nextCall: "OK",
    });
  });

  it("an outage answers 503 at once, does nothing, and is used up by one call", async () => {
    const { api, done } = await running();
    await api.setNextCall("OUTAGE");

    const first = await api.post("/things/a");
    const second = await api.post("/things/a");

    expect(first.status).toBe(503);
    expect(first.body.service).toBe("counting service");
    expect(second.status).toBe(201);
    expect(done.count).toBe(1);
    expect((await api.get("/control")).body.nextCall).toBe("OK");
  });

  it("a timeout does the work, gives no answer, and is used up by one call", async () => {
    const { api, done } = await running();
    await api.setNextCall("TIMEOUT");

    expect(await api.unanswered("POST", "/things/a")).toBe(true);
    expect(done.count).toBe(1);
    expect((await api.post("/things/b")).status).toBe(201);
    expect(done.count).toBe(2);
  });

  it("is not used up by health or by the control itself", async () => {
    const { api } = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.get("/health")).status).toBe(200);
    expect((await api.get("/control")).body.nextCall).toBe("OUTAGE");
    expect((await api.post("/things/a")).status).toBe(503);
  });

  it("is not used up by a GET marked as a read for a screen, which is answered normally", async () => {
    const { api } = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.getForDisplay("/health")).status).toBe(200);
    expect((await api.getForDisplay("/control")).body.nextCall).toBe("OUTAGE");
    // The mark is for a GET alone: a request that does something is a step.
    const marked = await api.call("POST", "/things/a", undefined, {
      headers: { "X-Read-For-Display": "1" },
    });
    expect(marked.status).toBe(503);
    expect((await api.get("/control")).body.nextCall).toBe("OK");
  });

  it("is not used up by a call to a route that does not exist", async () => {
    const { api } = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.get("/nothing")).status).toBe(404);
    expect((await api.get("/control")).body.nextCall).toBe("OUTAGE");
  });

  it("can be set back", async () => {
    const { api } = await running();
    await api.setNextCall("OUTAGE");
    await api.setNextCall("OK");

    expect((await api.post("/things/a")).status).toBe(201);
  });

  it("refuses a setting that is not one of the three, and keeps the one it had", async () => {
    const { api } = await running();
    await api.setNextCall("TIMEOUT");

    expect((await api.setNextCall("SLOW")).status).toBe(400);
    expect((await api.put("/control", {})).status).toBe(400);
    expect((await api.get("/control")).body.nextCall).toBe("TIMEOUT");
  });
});

describe("the file store", () => {
  it("keeps its state across a restart, and starts from the first state in an empty directory", () => {
    const dir = mkdtempSync(join(tmpdir(), "sim-kit-"));
    try {
      const options = { dir, file: "state.json", initial: () => ({ n: 1 }) };
      const first = createStore(options);
      expect(first.state).toEqual({ n: 1 });
      first.state.n = 2;
      first.save();

      expect(createStore(options).state).toEqual({ n: 2 });
      expect(JSON.parse(readFileSync(join(dir, "state.json"), "utf8"))).toEqual(
        { n: 2 },
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("starts from a file that was put there", () => {
    const dir = mkdtempSync(join(tmpdir(), "sim-kit-"));
    try {
      writeFileSync(join(dir, "state.json"), JSON.stringify({ n: 7 }));
      const store = createStore({
        dir,
        file: "state.json",
        initial: () => ({ n: 1 }),
      });
      expect(store.state).toEqual({ n: 7 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses to start over a state file that cannot be read, and names it", () => {
    const dir = mkdtempSync(join(tmpdir(), "sim-kit-"));
    try {
      writeFileSync(join(dir, "state.json"), '{"n": 7');
      expect(() =>
        createStore({ dir, file: "state.json", initial: () => ({ n: 1 }) }),
      ).toThrow(/state\.json cannot be read as JSON/);
      // The file is left as it was, for a person to look at.
      expect(readFileSync(join(dir, "state.json"), "utf8")).toBe('{"n": 7');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lives in memory when it is given no directory", () => {
    const store = createStore({ file: "x.json", initial: () => ({ n: 1 }) });
    store.state.n = 5;
    store.save();
    expect(
      createStore({ file: "x.json", initial: () => ({ n: 1 }) }).state,
    ).toEqual({ n: 1 });
  });
});

describe("values", () => {
  it("a key is 1 to 100 printable ASCII characters", () => {
    expect(isKey("k")).toBe(true);
    expect(isKey("k".repeat(100))).toBe(true);
    expect(isKey("with space")).toBe(true);
    expect(isKey("")).toBe(false);
    expect(isKey("k".repeat(101))).toBe(false);
    expect(isKey("é")).toBe(false);
    expect(isKey("line\nbreak")).toBe(false);
    expect(isKey(12)).toBe(false);
    expect(isKey(undefined)).toBe(false);
  });

  it("an amount is a whole number of centavos above zero", () => {
    expect(isCentavos(1)).toBe(true);
    expect(isCentavos(15_000_000)).toBe(true);
    expect(isCentavos(0)).toBe(false);
    expect(isCentavos(-100)).toBe(false);
    expect(isCentavos(100.5)).toBe(false);
    expect(isCentavos("100")).toBe(false);
    expect(isCentavos(2 ** 53)).toBe(false);
  });

  it("a reference is a prefix and six digits", () => {
    expect(reference("ENV", 12)).toBe("ENV-000012");
  });
});
