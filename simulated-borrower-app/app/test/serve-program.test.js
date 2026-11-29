// @ts-check
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

/**
 * The page's server run as a program, as the stack runs it (spec:
 * simulated-borrower-app, "The page is served all the same"). The other
 * tests import the server; only here is its start-up, where the
 * preparation is called, run at all.
 */

/** @type {(() => Promise<unknown> | void)[]} */
const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

/** A port nobody listens on, found by listening and letting go. */
async function freePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", () => resolve(null)));
  const address = probe.address();
  await new Promise((resolve) => probe.close(() => resolve(null)));
  return typeof address === "object" && address ? address.port : 0;
}

/** A loan microservice that answers every call with one status. @param {number} status */
async function loanService(status) {
  /** @type {{ url?: string, key: unknown }[]} */
  const received = [];
  const server = createServer((request, response) => {
    request.resume();
    received.push({ url: request.url, key: request.headers["idempotency-key"] });
    response.writeHead(status, { "Content-Type": "application/json" }).end("{}");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(null)));
  cleanups.push(() => new Promise((resolve) => server.close(() => resolve(null))));
  const address = server.address();
  return {
    url: `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`,
    received,
  };
}

/**
 * Starts serve.js with the settings given, and waits for a line it logs.
 * @param {Record<string, string>} env
 */
async function program(env) {
  const port = await freePort();
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL("../serve.js", import.meta.url))],
    {
      env: { PATH: process.env.PATH ?? "", HOST: "127.0.0.1", PORT: String(port), ...env },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  cleanups.push(
    () =>
      new Promise((resolve) => {
        if (child.exitCode !== null) return resolve(null);
        child.once("exit", () => resolve(null));
        child.kill("SIGTERM");
      }),
  );
  /** @param {RegExp} line */
  const logged = async (line) => {
    const until = Date.now() + 10_000;
    while (!line.test(output)) {
      if (child.exitCode !== null) throw new Error(`the server stopped (${child.exitCode}): ${output}`);
      if (Date.now() > until) throw new Error(`never logged ${line}: ${output}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  };
  await logged(/listening on/);
  return { base: `http://127.0.0.1:${port}`, child, logged, output: () => output };
}

/**
 * What the health answer says became of the prepared application. It
 * answers 200 whatever that is.
 * @param {string} base
 */
async function prepared(base) {
  const response = await fetch(`${base}/health`);
  expect(response.status).toBe(200);
  const health = await response.json();
  expect(Object.keys(health).sort()).toEqual(["preparedApplication", "service", "status"]);
  return health.preparedApplication;
}

describe("the page's server, run as a program", () => {
  it("sends the one prepared application when the setting names a loan microservice", async () => {
    const service = await loanService(201);

    const running = await program({ PREPARE_LOAN_SERVICE_URL: service.url });
    await running.logged(/prepared application: made/);

    expect(service.received).toEqual([
      { url: "/customers/CUS-0002/applications", key: "prepared-f2-joel-reyes" },
    ]);
    expect(await prepared(running.base)).toBe("made");
  });

  /** Scenario: The health answer says what became of it. */
  it("says in its health answer that the application was already there", async () => {
    const service = await loanService(200);

    const running = await program({ PREPARE_LOAN_SERVICE_URL: service.url });
    await running.logged(/prepared application: already there/);

    expect(await prepared(running.base)).toBe("already there");
  });

  it("goes on serving the page when the application could not be made", async () => {
    const service = await loanService(422);

    const running = await program({ PREPARE_LOAN_SERVICE_URL: service.url });
    await running.logged(/prepared application: not made, the loan service answered 422/);

    expect(running.child.exitCode).toBeNull();
    expect(await prepared(running.base)).toBe("not made");
    const page = await fetch(`${running.base}/`);
    expect(page.status).toBe(200);
    expect(await page.text()).toMatch(/Simulation\./);
    expect(service.received).toHaveLength(1);
  });

  it("serves the page while the preparation is still trying", async () => {
    // Nobody listens there: the first try fails and the next is seconds away.
    const nowhere = `http://127.0.0.1:${await freePort()}`;

    const running = await program({ PREPARE_LOAN_SERVICE_URL: nowhere });

    expect(await prepared(running.base)).toBe("pending");
    expect((await fetch(`${running.base}/`)).status).toBe(200);
    expect(running.output()).not.toMatch(/prepared application/);
  });

  it("sends nothing and says nothing of it without the setting", async () => {
    const running = await program({});

    expect(await prepared(running.base)).toBe("not asked");
    // Long enough for a call to a local address to have been made.
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(running.output()).not.toMatch(/prepared application/);
  });
});
