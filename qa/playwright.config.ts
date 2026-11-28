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
const resultsDir = path.join(__dirname, "results");

export default defineConfig({
  testDir: "./tests",
  outputDir: path.join(resultsDir, "artifacts"),

  // A QA run has to mean something: no retry that hides a flaky test,
  // and no `test.only` left behind that silently skips the rest.
  retries: 0,
  forbidOnly: true,

  // Journeys share one database, so tests run one at a time, in order.
  fullyParallel: false,
  workers: 1,

  reporter: [
    ["list"],
    ["json", { outputFile: path.join(resultsDir, "playwright.json") }],
    ["html", { outputFolder: path.join(resultsDir, "html"), open: "never" }],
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
    // Every test, in a desktop browser.
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // The console tests again at phone size: the brief asks for a responsive application.
    {
      name: "phone",
      use: { ...devices["Pixel 7"] },
      testMatch: /.*\.ui\.spec\.ts/,
    },
  ],
});
