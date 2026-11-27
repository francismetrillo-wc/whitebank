---
name: qa
description: Run QA on a change. Derives test cases from its spec scenarios, checks each one is automated at the right level, runs the full automation with `pnpm qa`, and regenerates the automation test report. Use after implementing a change, before code review and before any commit.
---
# QA

> **Paused while the application is being built** (the engineer's decision,
> 28 November 2026). QA automation restarts when every slice is built, as one
> full pass. Until then do not run this skill, the `qa-tester` agent or
> `pnpm qa`, and do not add tests under `qa/tests`, unless the engineer asks.
>
> **Model:** QA runs on a lower-cost model (Sonnet). The `qa-tester` agent is
> configured that way; do the same when running this skill through any agent.

Input: a change id under openspec/changes/<id>/, or "foundation" when there
is no change folder yet.

Do not edit application code (apps/*/src outside test files, packages/*/src).
You may add tests where a Scenario has none. List every file you touch.

## 1. Test cases from the spec
For every Scenario in the change's spec deltas, write one line:
Scenario name, level, the test that covers it (file and title), or MISSING.

For "foundation" there are no Scenarios. Use instead each claim the README
makes about running and configuring the system (the one-command run, the
three addresses, every row of the configuration table, the quality gate) and
each non-negotiable in AGENTS.md that the code can already break.

Pick the level by what the Scenario is about:

| Level | Where | Use it for |
|---|---|---|
| Unit | `apps/api/src/**/*.spec.ts` (Jest), `apps/backoffice/src/**/*.test.ts` (Vitest) | Pure rules and calculations: decision policy, schedule arithmetic, formatting |
| HTTP | `apps/api/test/*.e2e-spec.ts` (Jest, supertest, real PostgreSQL) | Everything the API must enforce: validation, permissions, authority limits, maker-checker, state changes, duplicates |
| System | `qa/tests/*.spec.ts` (Playwright against the Docker Compose stack) | A staff member's journey through the console, and the failure cases shown in the demo |

Rules for choosing:
- Every refusal is tested at the HTTP level, by calling the API directly. A
  rule proven only through the browser is a gap (ADR-002 R4).
- One system test per journey is enough. Do not repeat every rule in the browser.
- Name files `*.ui.spec.ts` (browser; also runs at phone size) or `*.api.spec.ts`.
- Find elements by role or by `data-testid`, never by CSS class or position.
- Wait for what the user sees (`toBeVisible`), not for time to pass.

## 2. Run
From the repository root, with Docker running:

```bash
pnpm qa
```

It runs lint, the unit tests, the HTTP-level tests, builds and starts the
Docker Compose stack, runs the browser tests against it, and writes
`docs/qa/automation-test-report.md`. First time on a machine: `pnpm qa:install`.

## 3. Read the result
- The first line of `docs/qa/automation-test-report.md` is the result:
  PASSED, FAILED or INCOMPLETE. Only PASSED counts.
- For a failure, read the Problems section, then `qa/results/` (traces and
  screenshots). `pnpm --filter @whitebank/qa exec playwright show-report results/html` opens the browser report.
- Classify each failure: product defect, test defect, or environment.
- Never weaken an assertion, skip a test, add a retry or edit the report to
  get a pass. A product defect is reported with the Scenario, the steps, what
  was expected and what happened. A test defect is fixed by making the test
  more precise, and the fix is explained.

## 4. Exploratory pass (ten minutes at most)
Try what the Scenarios do not say: empty and boundary values, the same action
twice, the wrong role, a refresh in the middle, the back button, a phone-size
window. Anything surprising is a finding. If it is a defect, it gets a test.

## Output
- Coverage: every Scenario with its level and test, or MISSING.
- Result: the first line of the report, with the counts.
- Findings: blocking or non-blocking, each with evidence (test name, file:line, or steps).
- Files added or changed.
- Verdict: PASS only when every Scenario is automated, the report says PASSED,
  and nothing blocking is open. Otherwise FAIL, or BLOCKED if the run could
  not happen (say why).
