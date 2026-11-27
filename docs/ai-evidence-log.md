# AI evidence log

A running record of how AI assistance was used on this build. One entry per
meaningful piece of AI-produced work: the task, the context given, what was
produced, how it was verified, what was corrected or rejected, and which
decisions were the engineer's.

Tool: Claude Code (Claude is the only AI tool used).

Entries are written when the work happens. Nothing here is reconstructed
afterwards.

> To complete by the engineer: this log starts with the build session of
> 27 November 2026. Anything done with AI assistance before that session (for
> example the first-pass plan) needs its own entry.

---

## 2026-11-27 · Reading the brief and correcting a wrong assumption about hosting

**Task.** Read the four challenge documents and establish what must be built.

**Context given.** The Program Mechanics, the PRD, the Workflow Port Kit and
the prototype, as files.

**What the AI produced.** A summary of the obligations and constraints, and a
list of places where the prototype falls short of the brief (permissions
enforced only by hiding buttons, no repayment schedule, floating-point money,
a booking retry with no checks).

**Limitation.** The prototype is a 290 KB single file. The assistant read its
first 700 lines directly; the rest was read by two sub-agents, whose reports
it relayed.

**Correction by the engineer.** After the organisers confirmed that no dev
environment would be provided, the assistant proposed three environments,
including a self-hosted demo, and began researching hosting providers. The
engineer asked whether any document actually requires hosting.

**Verification.** A full-text search of all four documents for every mention
of deployment, hosting or an environment. Result: the Mechanics mentions
deployment five times and every mention refers to the environment the
organisers were going to provide; the Port Kit never mentions it; the PRD and
the prototype only describe hosting of the real product. "Runnable
application" is a separate minimum requirement.

**Outcome.** Hosting was removed from the required path. The requirement
became: the application runs from a fresh clone with one command. A hosted
copy is optional.

**Whose decision.** The engineer's question exposed the unsupported
assumption. The assistant proposed the revised scope after the check; the
engineer then instructed it to proceed with the build.

---

## 2026-11-27 · Risk check: package versions before scaffolding

**Task.** Scaffold the repository on the reference stack.

**Risk check by the AI.** Before running any generator, the assistant queried
the package registry. The default versions had moved past the reference
stack: NestJS 12.6, TypeORM 1.1, TypeScript 7.0, ESLint 10.15, pnpm 12. A
scaffold run with default versions would have left the required stack
without any warning.

**Action.** Every generator and install was pinned to the reference majors.

**Verification.** After installing, the versions actually resolved were
printed from `node_modules`: NestJS 11.2.12, TypeORM 0.3.31, TypeScript 5.9.3,
ESLint 9.39.5, Next.js 16.4.6, React 19.3.0, Tailwind CSS 4.3.3, pnpm 9.15.9,
Node 22.23.5.

---

## 2026-11-27 · Walking skeleton (AI-generated code)

**Task.** A running system with no lending logic: API with a health check
backed by PostgreSQL, a console page that shows it, containers, CI.

**Context given.** The approved plan, the Port Kit, and the documentation
bundled with Next.js 16.4 (`node_modules/next/dist/docs`).

**What the AI produced.** Environment validation, the RFC 9457 error format,
the database and migration set-up, the health endpoint, the console status
page and formatting helpers, two Dockerfiles, the compose file, the CI
workflow, the agent guide, two ADRs and the review skills.

**Verification.**
- 11 API unit tests and 2 HTTP-level tests against a real PostgreSQL 16.
- 6 console unit tests. Lint and build for all three packages.
- `docker compose up --build`, then checked over HTTP: the health response,
  a 404 answered as `application/problem+json`, the API reference, and the
  rendered console page showing API, database, environment and "simulated".
- `pnpm dev` started and queried the same way.

**Corrections made during the work.**
1. The environment-validation tests failed with `Reflect.getMetadata is not a
   function`: the generated module relied on NestJS having loaded
   `reflect-metadata` first. Fixed by importing it in that module.
2. The HTTP-level tests failed because the test set-up used `PORT=0`, which
   the validator correctly rejected. The test set-up was wrong, not the
   validator; the line was removed.
3. The Next.js 16.4 template differed from what the model expected: Cache
   Components is on by default and data fetches must stream inside
   `Suspense`. The assistant read the bundled documentation before writing
   page code and kept the framework defaults.
4. The template downloaded a font from Google at build time. Replaced with
   system fonts so that a build needs no network beyond the package registry.

**Not verified.** The CI workflow has not run yet: it runs for the first time
when the branch is pushed.

**Whose decision.** Pending: the engineer reviews this diff before it is
committed.

---

## 2026-11-27 · QA automation gate, required before the first commit

**Decision by the engineer.** Before anything was committed, the engineer
required four things: QA automation tests, a document proving the automation
passed, a QA agent and a QA skill.

**What the AI produced.**
- A Playwright suite in `qa/tests` that drives a browser, at desktop and
  phone size, and makes HTTP calls against the Docker Compose stack.
- `pnpm qa`, which runs five layers (static checks, API unit, console unit,
  API over HTTP, system) and writes `docs/qa/automation-test-report.md` from
  the result files the runners produce. It deletes old result files first,
  reports a layer that did not run as not run, and exits non-zero unless
  every test passed.
- The `qa` skill, the `qa-tester` agent, and a CI job that runs the same command.
- Six more console unit tests, for the API client's failure paths.

**Verification.** The gate was run, and it failed first: 38 of 41 tests
passed and three browser-level tests did not. Each failure was investigated
from the Playwright error before anything was changed.
1. Two failures had one cause, a defect in the tests. The loading
   placeholder and the loaded status card shared a test id, and while the
   status streams in both are in the document, so the locator matched two
   elements. Fixed by giving the placeholder its own id and making every test
   wait until the loaded card is visible. The investigation also showed that
   the earlier text assertions could pass on content that was still hidden;
   they now assert visibility.
2. One failure was a wrong assumption in a test: the API reference page is a
   shell whose title is filled in by script, so the title is not in its HTML.
   The assertion was replaced by a stronger one that reads the OpenAPI
   document and checks its title and that `/api/health` is described.

No product defect was found, and no test was skipped, retried or loosened.
The second run passed: 44 of 44.

**Whose decision.** The requirement, and that it must be met before the first
commit, were the engineer's. Playwright, the five-layer structure and the
report format were proposed by the assistant and are for the engineer to
review in the diff.

---

## 2026-11-28 · Independent QA agent: a defect found, then QA paused by the engineer

**Task.** One independent agent was asked to check the foundation against the
claims in the README and the agent guide, and to try to make the new QA gate
report a pass when something was wrong. It was given the code, not the
assistant's opinion of it.

**What the agent did before it was stopped.**
- Planted a deliberately skipped test to see whether the gate would still
  report a pass. The gate reported INCOMPLETE, 44 of 45. The agent then
  removed the probe.
- Added three HTTP-level test files: the API refuses to start with a bad
  environment; `synchronize` is off and the migration runner runs on the real
  connection; requests refused before a route is reached get a 4xx problem
  document.
- **Found a product defect.** A request body over the size limit was answered
  with 500 instead of 413. Cause: the error filter written earlier by the
  assistant treated the body parser's error as unknown, because it is not a
  NestJS exception, although it carries its own status.

**Correction.** The filter now honours a 4xx status carried by a foreign
error, without using that error's message, and still treats a foreign 5xx as
unknown. Two unit tests were added and the agent's HTTP test passes. The three
test files were read by the assistant before being kept.

**Limitation.** The agent was stopped before it reported, on the engineer's
instruction below, so it produced no verdict. The full QA pass was also not
run again after the fix, because QA automation had been paused by then: the
last full pass on record (PASSED, 44 of 44, on 27 November) predates the three
added test files and the fix, and the last report written (FAILED, 49 of 50)
shows the defect before it was fixed. Neither describes the committed code,
so no report is committed. After the fix, lint, the unit tests and the
HTTP-level tests pass.

**Decisions by the engineer (28 November).**
1. QA automation testing is to run on a lower-cost model (Sonnet), not on the
   most capable one. The `qa-tester` agent is now configured that way.
2. All QA automation is paused while the application is built, and restarts
   once everything is built, as one full pass.
3. The work now is building the application.

Unit tests and HTTP-level API tests continue to be written with each slice;
the assistant told the engineer it reads the pause as covering the browser
tests, the QA agent and the full `pnpm qa` pass.

---

## Tools and limitations

- Two multi-agent background runs were started on 27 November (design inputs
  for a detailed plan; hosting research). Both stopped on a usage limit
  before returning results. None of their output was used.
- The QA agent run of 28 November used the session's main model. QA agent
  runs after that date use Sonnet.
