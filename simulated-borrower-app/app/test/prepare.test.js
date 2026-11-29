// @ts-check
import { createServer } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { PATIENCE, PREPARED, prepare, prepareIfAsked } from "../prepare.js";
import { applicationOf } from "../src/logic.js";

/**
 * The application the stack starts with (spec: simulated-borrower-app,
 * "One application is prepared when the stack starts"), against a stand-in
 * for the loan microservice that answers what each test tells it to.
 */

/** @type {import("node:http").Server[]} */
const started = [];
afterEach(async () => {
  await Promise.all(
    started.splice(0).map((one) => new Promise((resolve) => one.close(() => resolve(null)))),
  );
});

/**
 * A loan microservice that answers each call with the next status given,
 * and the last one from then on.
 * @param {number[]} statuses
 */
async function loanService(statuses) {
  /** @type {{ method?: string, url?: string, key: unknown, type: unknown, body: unknown }[]} */
  const received = [];
  const server = createServer((request, response) => {
    /** @type {Buffer[]} */
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      received.push({
        method: request.method,
        url: request.url,
        key: request.headers["idempotency-key"],
        type: request.headers["content-type"],
        body: JSON.parse(Buffer.concat(chunks).toString() || "null"),
      });
      const status = statuses[Math.min(received.length, statuses.length) - 1];
      response
        .writeHead(status, { "Content-Type": "application/json" })
        .end(JSON.stringify({ application: { reference: "APP-000001" } }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(null)));
  started.push(server);
  const address = server.address();
  return {
    url: `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`,
    received,
  };
}

/** What a run logged, and a wait short enough for a test. */
function quietly() {
  /** @type {string[]} */
  const lines = [];
  return { lines, options: { waitMs: 1, log: (/** @type {string} */ line) => lines.push(line) } };
}

describe("the application prepared when the stack starts", () => {
  /** Scenario: What is sent. */
  it("sends Joel Reyes's application as the Apply screen would, once, with its own key", async () => {
    const service = await loanService([201]);
    const { lines, options } = quietly();

    const outcome = await prepare({ loanServiceUrl: service.url, ...options });

    expect(outcome).toBe("MADE");
    expect(service.received).toEqual([
      {
        method: "POST",
        url: "/customers/CUS-0002/applications",
        key: "prepared-f2-joel-reyes",
        type: "application/json",
        // Exactly what the page sends for these choices, and nothing the
        // page does not send: no income, no customer, no status.
        body: applicationOf({
          requestedAmountCentavos: 20_000_000,
          requestedTenorMonths: 36,
          consentCreditBureau: true,
          consentDataProcessing: true,
          consentTerms: true,
        }),
      },
    ]);
    expect(service.received[0].body).toEqual({
      requestedAmountCentavos: 20_000_000,
      requestedTenorMonths: 36,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });
    expect(lines).toEqual(["prepared application: made"]);
  });

  it("is ₱200,000 over 36 months for CUS-0002, and its key never changes", () => {
    expect(PREPARED).toEqual({
      customerReference: "CUS-0002",
      key: "prepared-f2-joel-reyes",
      chosen: {
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: 36,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
      },
    });
    expect(Object.isFrozen(PREPARED) && Object.isFrozen(PREPARED.chosen)).toBe(true);
  });

  it("takes an address written with a trailing slash", async () => {
    const service = await loanService([201]);

    await prepare({ loanServiceUrl: `${service.url}/`, ...quietly().options });

    expect(service.received[0].url).toBe("/customers/CUS-0002/applications");
  });

  /** Scenario: Already there. */
  it("sends once and makes nothing when lending already has it", async () => {
    const service = await loanService([200]);
    const { lines, options } = quietly();

    const outcome = await prepare({ loanServiceUrl: service.url, ...options });

    expect(outcome).toBe("ALREADY_THERE");
    expect(service.received).toHaveLength(1);
    expect(lines).toEqual(["prepared application: already there, nothing made"]);
  });

  /** Scenario: Not ready yet. */
  it("tries again while the loan service cannot be reached or fails, with the same key and body", async () => {
    const service = await loanService([503, 201]);
    const { lines, options } = quietly();
    let calls = 0;
    /** @type {typeof fetch} */
    const send = (input, init) => {
      calls += 1;
      // The first call finds nobody there.
      if (calls === 1) return Promise.reject(new TypeError("fetch failed"));
      return fetch(input, init);
    };

    const outcome = await prepare({ loanServiceUrl: service.url, send, ...options });

    expect(outcome).toBe("MADE");
    expect(calls).toBe(3);
    expect(service.received).toHaveLength(2);
    expect(service.received[1]).toEqual(service.received[0]);
    expect(service.received[0].key).toBe("prepared-f2-joel-reyes");
    expect(lines).toEqual(["prepared application: made"]);
  });

  /** Scenario: No answer, then already there. */
  it("stops waiting for an answer that never comes, and finds the application there on the next try", async () => {
    /** @type {unknown[]} */
    const keys = [];
    /** @type {import("node:http").ServerResponse[]} */
    const held = [];
    const server = createServer((request, response) => {
      request.resume();
      keys.push(request.headers["idempotency-key"]);
      // The first call is taken and never answered: the work was done.
      if (keys.length === 1) held.push(response);
      else response.writeHead(200, { "Content-Type": "application/json" }).end("{}");
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(null)));
    started.push(server);
    const address = server.address();
    const { lines, options } = quietly();

    const outcome = await prepare({
      loanServiceUrl: `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`,
      timeoutMs: 100,
      ...options,
    });
    for (const response of held) response.destroy();

    expect(outcome).toBe("ALREADY_THERE");
    expect(keys).toEqual(["prepared-f2-joel-reyes", "prepared-f2-joel-reyes"]);
    expect(lines).toEqual(["prepared application: already there, nothing made"]);
  });

  it("waits 20 seconds for an answer, 3 seconds between tries, and tries 10 times, unless told otherwise", async () => {
    expect(PATIENCE).toEqual({ tries: 10, waitMs: 3_000, timeoutMs: 20_000 });
    expect(Object.isFrozen(PATIENCE)).toBe(true);

    // Told nothing about patience, it is given its own clock and its own
    // pause to use, so that the test waits for neither and patches nothing
    // that other code shares.
    /** @type {number[]} */
    const deadlines = [];
    /** @type {number[]} */
    const pauses = [];
    let calls = 0;

    const outcome = await prepare({
      loanServiceUrl: "http://127.0.0.1:9",
      send: () => {
        calls += 1;
        return Promise.reject(new TypeError("fetch failed"));
      },
      log: () => undefined,
      deadline: (ms) => {
        deadlines.push(ms);
        return new AbortController().signal;
      },
      pause: (ms) => {
        pauses.push(ms);
        return Promise.resolve();
      },
    });

    expect(outcome).toBe("NOT_MADE");
    expect(calls).toBe(10);
    expect(deadlines).toEqual(Array(10).fill(20_000));
    // Between tries only: nothing is waited for after the last.
    expect(pauses).toEqual(Array(9).fill(3_000));
  });

  it("gives each try the deadline it was told, and the try ends when the deadline does", async () => {
    /** @type {(AbortSignal | null | undefined)[]} */
    const signals = [];
    /** @type {typeof fetch} */
    const send = (_input, init) => {
      signals.push(init?.signal);
      // Never answers: only the deadline ends the try.
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    };

    const outcome = await prepare({
      loanServiceUrl: "http://127.0.0.1:9",
      tries: 2,
      timeoutMs: 30,
      send,
      ...quietly().options,
    });

    expect(outcome).toBe("NOT_MADE");
    expect(signals).toHaveLength(2);
    expect(signals.every((signal) => signal?.aborted === true)).toBe(true);
  });

  /** Scenario: It gives up. */
  it("gives up after its tries when the loan service keeps failing, and throws nothing", async () => {
    const service = await loanService([503]);
    const { lines, options } = quietly();

    const outcome = await prepare({ loanServiceUrl: service.url, tries: 4, ...options });

    expect(outcome).toBe("NOT_MADE");
    expect(service.received).toHaveLength(4);
    expect(lines).toEqual([
      "prepared application: not made, the loan service answered 503",
    ]);
  });

  it("gives up when the loan service is never there, and throws nothing", async () => {
    const { lines, options } = quietly();
    let calls = 0;
    /** @type {typeof fetch} */
    const send = () => {
      calls += 1;
      return Promise.reject(new TypeError("fetch failed"));
    };

    const outcome = await prepare({
      loanServiceUrl: "http://127.0.0.1:9",
      tries: 3,
      send,
      ...options,
    });

    expect(outcome).toBe("NOT_MADE");
    expect(calls).toBe(3);
    expect(lines).toEqual([
      "prepared application: not made, the loan service could not be reached",
    ]);
  });

  it.each([400, 404, 409, 422])(
    "does not try a refusal (%i) again",
    async (status) => {
      const service = await loanService([status]);
      const { lines, options } = quietly();

      const outcome = await prepare({ loanServiceUrl: service.url, ...options });

      expect(outcome).toBe("NOT_MADE");
      expect(service.received).toHaveLength(1);
      expect(lines).toEqual([
        `prepared application: not made, the loan service answered ${status}`,
      ]);
    },
  );

  /** Scenario: What is logged. */
  it("logs the outcome and nothing about the person", async () => {
    for (const statuses of [[201], [200], [422], [503]]) {
      const service = await loanService(statuses);
      const { lines, options } = quietly();

      await prepare({ loanServiceUrl: service.url, tries: 2, ...options });

      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/^prepared application: (made|already there|not made)/);
      expect(lines[0]).not.toMatch(/CUS-|Joel|Reyes|APP-|\d{5,}|key|200,000/i);
    }
  });

  /** Scenario: Not asked for. */
  it("sends nothing without the setting, or with it empty", async () => {
    let calls = 0;
    /** @type {typeof fetch} */
    const send = () => {
      calls += 1;
      return Promise.reject(new Error("nothing should be sent"));
    };

    expect(await prepareIfAsked({}, { send })).toBe("NOT_ASKED");
    expect(await prepareIfAsked({ PREPARE_LOAN_SERVICE_URL: "" }, { send })).toBe("NOT_ASKED");
    expect(calls).toBe(0);
  });

  it("sends to the address the setting gives", async () => {
    const service = await loanService([201]);

    const outcome = await prepareIfAsked(
      { PREPARE_LOAN_SERVICE_URL: service.url },
      quietly().options,
    );

    expect(outcome).toBe("MADE");
    expect(service.received).toHaveLength(1);
  });
});
