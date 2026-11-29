#!/usr/bin/env node
/**
 * Runs every layer of automated tests against the current working tree and
 * writes what happened to docs/qa/automation-test-report.md.
 *
 *   pnpm qa
 *
 * The report is built only from the result files the test runners write
 * during this run. Old result files are deleted first, a layer that did not
 * run is reported as not run, and the exit code is non-zero unless every
 * layer ran and every test passed. Nobody edits the report by hand.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const resultsDir = join(repoRoot, "qa", "results");
const reportPath = join(repoRoot, "docs", "qa", "automation-test-report.md");
const reportRelative = relative(repoRoot, reportPath);
const resultFile = (name) => join(resultsDir, `${name}.json`);

/**
 * The run, in order. A step with `needs` is not run when the step it needs
 * failed, and is reported as not run.
 *
 * kind: "check"       pass or fail on the exit code
 *       "setup"       brings up something later steps need
 *       "jest"        writes a Jest-format JSON result (Vitest writes the same format)
 *       "playwright"  writes a Playwright JSON result
 *
 * Steps that name the same `together` are run at the same time. Only the
 * two browser layers do: edition 1.0 and edition 2.0 are separate systems
 * with a database, an API, a console and simulated services each, and
 * running them side by side takes about half as long. One test of edition
 * 2.0 reaches into edition 1.0, to show that the two share no
 * application: it reads edition 1.0's list and saves one draft there. A
 * draft asks no simulated service and no test of edition 1.0 counts every
 * application, so it disturbs none of them. Inside each, tests
 * still run one at a time, because they share that system's data and its
 * one-call failure switches. Set QA_BROWSER_RUNS=serial to run the two one
 * after the other, on a machine too small for both.
 */
const steps = [
  {
    id: "static",
    kind: "check",
    layer: "Static checks",
    tool: "ESLint, TypeScript",
    proves: "Lint and type checks pass for every package",
    command: ["pnpm", ["exec", "turbo", "run", "lint"]],
  },
  {
    id: "api-unit",
    kind: "jest",
    layer: "API unit",
    tool: "Jest",
    proves: "Rules and helpers behave correctly in isolation",
    command: [
      "pnpm",
      ["--filter", "@whitebank/api", "exec", "jest", "--json", `--outputFile=${resultFile("api-unit")}`],
    ],
  },
  {
    id: "console-unit",
    kind: "jest",
    layer: "Console unit",
    tool: "Vitest",
    proves: "The console's own logic: formatting and its API client",
    command: [
      "pnpm",
      ["--filter", "@whitebank/backoffice", "exec", "vitest", "run", "--reporter=json", `--outputFile=${resultFile("console-unit")}`],
    ],
  },
  // Edition 2.0: the systems simulated outside lending (ADR-005), each a
  // package of its own, each tested through its own HTTP interface.
  ...[
    ["sim-kit", "@whitebank/sim-kit", "Outside services: shared kit", "The server, the one-call failure control and the file store every simulated service is built from"],
    ["sim-customer-profile", "@whitebank/sim-customer-profile", "Outside services: customer profile", "Profiles, accounts, and a credit made once for each key"],
    ["sim-fraud-check", "@whitebank/sim-fraud-check", "Outside services: fraud check", "The simulated fraud check answers, and can be made to fail once"],
    ["sim-e-signature", "@whitebank/sim-e-signature", "Outside services: e-signature", "An envelope prepared once for each key, signed once, by its own signer only"],
    ["sim-loan-service", "@whitebank/sim-loan-service", "Borrower's app: loan microservice", "It relays to lending and decides nothing, and reports a service that fails as it failed"],
    ["sim-borrower-app", "@whitebank/sim-borrower-app", "Borrower's app: the page", "The page's own logic, what it is served, and that no credential is in it"],
  ].map(([id, name, layer, proves]) => ({
    id,
    kind: "jest",
    layer,
    tool: "Vitest",
    proves,
    command: [
      "pnpm",
      ["--filter", name, "exec", "vitest", "run", "--reporter=json", `--outputFile=${resultFile(id)}`],
    ],
  })),
  {
    id: "database",
    kind: "setup",
    layer: "Start PostgreSQL",
    command: ["docker", ["compose", "up", "-d", "--wait", "db"]],
  },
  {
    id: "api-http",
    kind: "jest",
    layer: "API over HTTP",
    tool: "Jest, supertest",
    needs: "database",
    proves: "Real requests against a real PostgreSQL get the right answer",
    command: [
      "pnpm",
      ["--filter", "@whitebank/api", "exec", "jest", "--config", "./test/jest-e2e.json", "--json", `--outputFile=${resultFile("api-http")}`],
    ],
  },
  {
    id: "stack",
    kind: "setup",
    layer: "Build and start the whole system in containers",
    needs: "database",
    command: ["docker", ["compose", "up", "--build", "-d", "--wait"]],
  },
  {
    id: "system-edition-1",
    kind: "playwright",
    layer: "System: edition 1.0",
    tool: "Playwright, Chromium",
    needs: "stack",
    together: "browser",
    proves: "Edition 1.0 works the way a reviewer runs it: a browser and HTTP calls against the Docker Compose stack, at desktop and at phone size",
    command: [
      "pnpm",
      ["--filter", "@whitebank/qa", "exec", "playwright", "test", "--project=desktop", "--project=phone"],
    ],
    env: { QA_BROWSER_RUN: "edition-1" },
    result: resultFile("playwright-edition-1"),
  },
  {
    id: "system-edition-2",
    kind: "playwright",
    layer: "System: edition 2.0",
    tool: "Playwright, Chromium",
    needs: "stack",
    together: "browser",
    proves: "Edition 2.0 works the way a reviewer runs it: the borrower's app and the staff console in a browser against the Docker Compose stack, at desktop and at phone size",
    command: [
      "pnpm",
      ["--filter", "@whitebank/qa", "exec", "playwright", "test", "--project=v2-desktop", "--project=v2-phone"],
    ],
    env: { QA_BROWSER_RUN: "edition-2" },
    result: resultFile("playwright-edition-2"),
  },
];

// ---------------------------------------------------------------------------
// Running commands
// ---------------------------------------------------------------------------

const stripAnsi = (text) => text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, "");

const environmentFor = (step) => ({
  ...process.env,
  FORCE_COLOR: "0",
  NEXT_TELEMETRY_DISABLED: "1",
  TURBO_TELEMETRY_DISABLED: "1",
  ...(step.env ?? {}),
});

function execute(step) {
  const [command, args] = step.command;
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: environmentFor(step),
  });
  return {
    exitCode: result.status ?? 1,
    output: stripAnsi(`${result.stdout ?? ""}${result.stderr ?? ""}${result.error ? `\n${result.error.message}` : ""}`),
    seconds: Math.round((Date.now() - started) / 1000),
  };
}

/** As `execute`, without holding the script still, so that two can run at once. */
function executeBeside(step) {
  const [command, args] = step.command;
  const started = Date.now();
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(command, args, { cwd: repoRoot, env: environmentFor(step) });
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    const done = (exitCode, extra = "") =>
      resolve({
        exitCode,
        output: stripAnsi(`${output}${extra}`),
        seconds: Math.round((Date.now() - started) / 1000),
      });
    child.once("error", (error) => done(1, `\n${error.message}`));
    child.once("close", (code) => done(code ?? 1));
  });
}

function capture(command, args) {
  const result = spawnSync(command, args, { cwd: repoRoot, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "";
}

// ---------------------------------------------------------------------------
// Reading the runners' result files
// ---------------------------------------------------------------------------

/** Jest and Vitest: one entry per test, with the describe blocks in the title. */
function readJestFormat(path) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  return data.testResults.flatMap((file) =>
    file.assertionResults.map((test) => ({
      file: relative(repoRoot, file.name),
      title: [...(test.ancestorTitles ?? []), test.title].join(" › "),
      status: test.status === "passed" ? "passed" : test.status === "failed" ? "failed" : "skipped",
      failure: firstLines((test.failureMessages ?? []).join("\n")),
    })),
  );
}

/** Playwright: suites nest; each spec has one test per browser project. */
function readPlaywrightFormat(path) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const tests = [];
  const walk = (suite, titles) => {
    // The top-level suite of each file is named after the file itself.
    const here = suite.title && suite.title !== suite.file ? [...titles, suite.title] : titles;
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const lastRun = test.results?.at(-1);
        tests.push({
          file: `qa/tests/${spec.file}`,
          title: `[${test.projectName}] ${[...here, spec.title].join(" › ")}`,
          // "expected" means the test did what it was written to do. Anything else, including flaky, is not a pass.
          status: test.status === "expected" ? "passed" : test.status === "skipped" ? "skipped" : "failed",
          failure: firstLines(lastRun?.error?.message ?? ""),
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, here);
  };
  for (const suite of data.suites ?? []) walk(suite, []);
  return tests;
}

function firstLines(text, count = 4) {
  return stripAnsi(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, count)
    .join(" / ");
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

rmSync(resultsDir, { recursive: true, force: true });
mkdirSync(resultsDir, { recursive: true });

const outcomes = new Map();

/** Why a step is not run, when the step it needs failed; otherwise nothing. */
function blockedBy(step) {
  const needed = step.needs ? outcomes.get(step.needs) : undefined;
  if (!needed || needed.ok) return null;
  return steps.find((candidate) => candidate.id === step.needs).layer;
}

/** What a step that ran came to: its tests, and whether all is well. */
function settle(step, run) {
  let tests = [];
  let problem = "";
  const isTestLayer = step.kind === "jest" || step.kind === "playwright";
  if (isTestLayer) {
    const file = step.result ?? resultFile(step.id);
    if (existsSync(file)) {
      tests = step.kind === "jest" ? readJestFormat(file) : readPlaywrightFormat(file);
      if (tests.length === 0) problem = "The runner reported no tests.";
    } else {
      problem = `The runner stopped before writing its results (exit code ${run.exitCode}).`;
    }
  } else if (run.exitCode !== 0) {
    problem = `Exit code ${run.exitCode}.`;
  }

  const failed = tests.filter((test) => test.status === "failed").length;
  const ok = run.exitCode === 0 && !problem && failed === 0;
  outcomes.set(step.id, {
    ran: !isTestLayer || tests.length > 0,
    ok,
    tests,
    problem,
    seconds: run.seconds,
    // Kept only when something went wrong, to explain it in the report.
    outputTail: ok ? "" : run.output.trim().split("\n").slice(-25).join("\n"),
  });
  return ok ? `ok (${run.seconds}s)` : `FAILED (${run.seconds}s)`;
}

const besideEachOther = process.env.QA_BROWSER_RUNS !== "serial";

for (let index = 0; index < steps.length; ) {
  // The steps to run now: one, or every step that runs together with it.
  const first = steps[index];
  const batch =
    first.together && besideEachOther
      ? steps.filter((step) => step.together === first.together)
      : [first];
  index += batch.length;

  const running = [];
  for (const step of batch) {
    const blocker = blockedBy(step);
    if (blocker) {
      outcomes.set(step.id, { ran: false, ok: false, tests: [], problem: `Not run, because "${blocker}" failed.` });
      console.log(`-  ${step.layer}: not run ("${blocker}" failed)`);
    } else {
      running.push(step);
    }
  }

  if (running.length === 1) {
    const [step] = running;
    process.stdout.write(`>  ${step.layer} ... `);
    console.log(settle(step, execute(step)));
  } else if (running.length > 1) {
    console.log(`>  ${running.map((step) => step.layer).join(" and ")}, side by side ...`);
    const runs = await Promise.all(running.map((step) => executeBeside(step)));
    running.forEach((step, at) => console.log(`   ${step.layer} ... ${settle(step, runs[at])}`));
  }
}

// ---------------------------------------------------------------------------
// The verdict
// ---------------------------------------------------------------------------

const reported = steps.filter((step) => step.kind !== "setup");
const allTests = reported.flatMap((step) => outcomes.get(step.id).tests);
const count = (status) => allTests.filter((test) => test.status === status).length;
const totals = { total: allTests.length, passed: count("passed"), failed: count("failed"), skipped: count("skipped") };

const anyFailed = totals.failed > 0 || steps.some((step) => {
  const outcome = outcomes.get(step.id);
  return outcome.ran !== false && !outcome.ok;
});
const anyNotRun = steps.some((step) => outcomes.get(step.id).ran === false);

let verdict = "PASSED";
if (anyFailed) verdict = "FAILED";
else if (anyNotRun || totals.skipped > 0) verdict = "INCOMPLETE";

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

const cell = (text) => String(text).replaceAll("|", "\\|");

function codeUnderTest() {
  const commit = capture("git", ["rev-parse", "--short", "HEAD"]) || "unknown";
  const branch = capture("git", ["branch", "--show-current"]) || "detached";
  // The report itself changes on every run, so it does not count as a change to the code.
  const changes = capture("git", ["status", "--porcelain", "--untracked-files=all"])
    .split("\n")
    .filter((line) => line.trim() && !line.endsWith(reportRelative));
  const state = changes.length === 0
    ? "no uncommitted changes"
    : `plus ${changes.length} uncommitted ${changes.length === 1 ? "file" : "files"} (new or changed) in the working tree`;
  return `branch \`${branch}\`, commit \`${commit}\`, ${state}`;
}

function toolchain() {
  const playwright = JSON.parse(
    readFileSync(join(repoRoot, "qa", "node_modules", "@playwright", "test", "package.json"), "utf8"),
  ).version;
  return `Node ${process.version.slice(1)}, pnpm ${capture("pnpm", ["--version"])}, Playwright ${playwright}`;
}

function headline() {
  if (verdict === "PASSED") return `**Result: PASSED.** All ${totals.total} automated tests passed, and the static checks are clean.`;
  if (verdict === "FAILED") return `**Result: FAILED.** ${totals.failed} of ${totals.total} automated tests failed, or a check did not pass. See Problems below.`;
  return `**Result: INCOMPLETE.** ${totals.passed} of ${totals.total} tests passed, but part of the run did not happen or tests were skipped. See Problems below.`;
}

function summaryRow(step) {
  const outcome = outcomes.get(step.id);
  if (step.kind === "check") {
    return `| ${step.layer} | ${cell(step.proves)} | ${step.tool} | n/a | ${outcome.ok ? "passed" : "FAILED"} |`;
  }
  if (outcome.ran === false) {
    return `| ${step.layer} | ${cell(step.proves)} | ${step.tool} | 0 | NOT RUN |`;
  }
  const passed = outcome.tests.filter((test) => test.status === "passed").length;
  const result = outcome.ok && passed === outcome.tests.length ? `${passed} passed` : `${passed} passed, ${outcome.tests.length - passed} not passed`;
  return `| ${step.layer} | ${cell(step.proves)} | ${step.tool} | ${outcome.tests.length} | ${result} |`;
}

function testSection(step) {
  const outcome = outcomes.get(step.id);
  if (step.kind === "check" || outcome.tests.length === 0) return "";
  const rows = outcome.tests.map((test) => {
    const result = test.status === "passed" ? "PASS" : test.status === "failed" ? "FAIL" : "SKIP";
    return `| ${result} | ${cell(test.title)} | \`${test.file}\` |`;
  });
  return [`### ${step.layer}`, "", "| Result | Test | File |", "|---|---|---|", ...rows, ""].join("\n");
}

function problems() {
  const lines = [];
  for (const step of steps) {
    const outcome = outcomes.get(step.id);
    if (outcome.ok) continue;
    lines.push(`### ${step.layer}`, "");
    if (outcome.problem) lines.push(outcome.problem, "");
    for (const test of outcome.tests.filter((candidate) => candidate.status !== "passed")) {
      lines.push(`- ${test.status === "failed" ? "FAIL" : "SKIP"}: ${test.title}${test.failure ? `: ${test.failure}` : ""}`);
    }
    if (outcome.outputTail) lines.push("", "```", outcome.outputTail, "```");
    lines.push("");
  }
  return lines.length ? ["## Problems", "", ...lines].join("\n") : "";
}

const runAt = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Manila",
}).format(new Date());

const report = [
  "# Automation test report",
  "",
  headline(),
  "",
  "| | |",
  "|---|---|",
  `| Run at | ${runAt} (Philippine time) |`,
  `| Code under test | ${codeUnderTest()} |`,
  "| System under test | The Docker Compose stack built from this code: PostgreSQL, the API and the staff console |",
  `| Toolchain | ${toolchain()} |`,
  "| Command | `pnpm qa` |",
  "",
  "## Summary",
  "",
  "| Layer | What it proves | Tool | Tests | Result |",
  "|---|---|---|---|---|",
  ...reported.map(summaryRow),
  `| **Total** | | | **${totals.total}** | **${totals.passed} passed, ${totals.failed} failed, ${totals.skipped} skipped** |`,
  "",
  problems(),
  "## Every test",
  "",
  ...reported.map(testSection).filter(Boolean),
  "## How to reproduce",
  "",
  "With Docker running, from the repository root:",
  "",
  "```bash",
  "pnpm install",
  "pnpm qa:install   # once per machine: downloads the browser Playwright drives",
  "pnpm qa",
  "```",
  "",
  "Browser traces and screenshots of any failure are kept in `qa/results/`.",
  "",
  "_Generated by `qa/scripts/run.mjs` from the result files the test runners wrote during this run. Do not edit by hand: run `pnpm qa` again._",
  "",
]
  .filter((line) => line !== null)
  .join("\n")
  .replace(/\n{3,}/g, "\n\n");

mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, report);

console.log(`\n${verdict}: ${totals.passed} of ${totals.total} tests passed. Report written to ${reportRelative}`);
process.exit(verdict === "PASSED" ? 0 : 1);
