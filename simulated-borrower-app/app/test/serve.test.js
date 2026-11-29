// @ts-check
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { server } from "../serve.js";

/**
 * The page as it is served: the files, where it may connect, and that no
 * credential is in anything a browser can fetch.
 */
let base = "";
beforeAll(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(null)));
  const address = server.address();
  base = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
});
afterAll(() => new Promise((resolve) => server.close(() => resolve(null))));

describe("the borrower's page, as served", () => {
  it("serves the page, which says that it is a simulation and not a real banking app", async () => {
    const response = await fetch(`${base}/`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/text\/html/);
    expect(html).toMatch(/Simulation\./);
    expect(html).toMatch(/not a real banking app/);
  });

  it.each(["/styles.css", "/app.js", "/logic.js", "/api.js", "/views.js", "/config.js", "/health"])(
    "serves %s",
    async (path) => {
      expect((await fetch(base + path)).status).toBe(200);
    },
  );

  it("says in its health answer that no application was asked to be prepared, when none was", async () => {
    expect(await (await fetch(`${base}/health`)).json()).toEqual({
      status: "ok",
      service: "borrower's app (simulated)",
      preparedApplication: "not asked",
    });
  });

  it("serves nothing else: not its own server, its tests or a path outside it", async () => {
    for (const path of ["/serve.js", "/prepare.js", "/package.json", "/test/logic.test.js", "/../loan-service/src/main.js", "/src/app.js"]) {
      expect((await fetch(base + path)).status).toBe(404);
    }
    expect((await fetch(`${base}/`, { method: "POST" })).status).toBe(405);
  });

  it("may connect to the loan microservice and to nothing else", async () => {
    const policy = (await fetch(`${base}/`)).headers.get("content-security-policy");

    expect(policy).toContain("connect-src http://localhost:4003");
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("script-src 'self'");
    expect(policy).not.toMatch(/4001|3001|4004|4005|4006|unsafe-inline|\*/);
  });

  it("is told one address, the loan microservice's, and no credential", async () => {
    const config = await (await fetch(`${base}/config.js`)).text();

    expect(config).toContain('"loanServiceUrl":"http://localhost:4003"');
    expect(config).not.toMatch(/key|token|secret|password|bearer/i);
    // Nor anything of the application prepared at start (prepare.js).
    expect(config).not.toMatch(/prepare|loan-service:|CUS-/i);
  });

  it("holds no credential and no address of lending in anything a browser can fetch", () => {
    const folders = ["../public/", "../src/"].map((folder) =>
      fileURLToPath(new URL(folder, import.meta.url)),
    );
    const everything = folders
      .flatMap((folder) =>
        readdirSync(folder).map((file) => readFileSync(folder + file, "utf8")),
      )
      .join("\n");

    expect(everything).not.toMatch(/CHANNEL_API_KEY|Authorization|Bearer /);
    expect(everything).not.toMatch(/\/api\/channel|:4001|:3001|:4004|:4005|:4006/);
  });
});
