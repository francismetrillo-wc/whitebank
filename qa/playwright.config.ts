import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * System-level QA: a real browser and real HTTP calls against the running
 * Docker Compose stack, which is the same thing a reviewer runs.
 *
 * Start the stack and run everything with `pnpm qa` from the repository root.
 * To point the tests at another copy of the system, set the variables below.
 */
const consoleUrl = process.env.QA_CONSOLE_URL ?? "http://localhost:3000";
// The second system, edition 2.0, with the borrower's journey (ADR-005).
const consoleV2Url = process.env.QA_CONSOLE_V2_URL ?? "http://localhost:4000";
/** The tests of edition 2.0: the borrower's app, and the console beside it. */
const EDITION_TWO = /.*\.v2\.spec\.ts/;
const resultsDir = path.join(__dirname, "results");
/**
 * `pnpm qa` runs the two editions' tests at the same time, as two runs of
 * this configuration. Each then names itself here, so that the two keep
 * their results, traces and pictures apart. A run by hand names nothing
 * and uses the plain names.
 */
const run = process.env.QA_BROWSER_RUN ? `-${process.env.QA_BROWSER_RUN}` : "";

export default defineConfig({
  testDir: "./tests",
  outputDir: path.join(resultsDir, `artifacts${run}`),

  // A QA run has to mean something: no retry that hides a flaky test,
  // and no `test.only` left behind that silently skips the rest.
  retries: 0,
  forbidOnly: true,

  // Journeys share one database, so tests run one at a time, in order.
  fullyParallel: false,
  workers: 1,

  reporter: [
    ["list"],
    ["json", { outputFile: path.join(resultsDir, `playwright${run}.json`) }],
    ["html", { outputFolder: path.join(resultsDir, `html${run}`), open: "never" }],
  ],

  // A journey is many pages, each loaded from the real system.
  timeout: 120_000,

  use: {
    baseURL: consoleUrl,
    trace: "retain-on-failure",
    // A picture of where each test ended, passed or failed.
    screenshot: "on",
    // To watch a run: `pnpm --filter @whitebank/qa system-test:watch`. Each
    // action is then slowed by QA_SLOW_MO milliseconds so that it can be
    // followed.
    launchOptions: { slowMo: Number(process.env.QA_SLOW_MO ?? 0) },
  },

  projects: [
    // Every test of edition 1.0, in a desktop browser.
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: EDITION_TWO,
    },
    // The console tests again at phone size: the brief asks for a responsive application.
    {
      name: "phone",
      use: { ...devices["Pixel 7"] },
      testMatch: /.*\.ui\.spec\.ts/,
    },
    // Edition 2.0: the borrower's app and the staff console of the second
    // system, in a desktop browser and again at phone size.
    {
      name: "v2-desktop",
      use: { ...devices["Desktop Chrome"], baseURL: consoleV2Url },
      testMatch: EDITION_TWO,
    },
    {
      name: "v2-phone",
      use: { ...devices["Pixel 7"], baseURL: consoleV2Url },
      testMatch: EDITION_TWO,
    },
  ],
});
