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

## 2026-11-28 · Staff sign-in (change `add-staff-sign-in`)

**Task.** The base every later permission check stands on: seeded staff
users, sessions, and API access that is denied by default.

**Context given.** The change folder written first (proposal, design, spec
with scenarios, tasks), the agent guide, both ADRs, and the Next.js 16.4
bundled documentation on authentication, cookies, the request proxy and
error pages.

**What the AI produced.** API: the `users` and `sessions` migration, scrypt
password hashing, sign-in, sign-out and current-user endpoints, three global
guards (rate limit, authentication, roles), and idempotent seeding. Console:
the sign-in page and its server actions, the session cookie, the signed-in
frame, the redirect for visitors without a session, and an error page.

**Independent checks.** Each was run by a separate agent on a lower-cost
model (Sonnet), given the files and the rules but not the author's view.

1. *Proposal verifier, before any code.* **REJECT.** The first draft served
   the seeded user list to the sign-in page without a session. That made a
   third public route, against ADR-002 R1, and undid the care taken not to
   reveal which usernames exist. Correction: the endpoint was removed; the
   console now carries its own short list and shows it only where
   `DEMO_PASSWORD_HINT` is set. Second pass: **APPROVE**, with a request for
   a scenario on unknown request fields (added) and a note that the ADR
   edit needs the engineer's confirmation.
2. *Spec review and code review of the implementation.* The spec review
   raised two blocking findings and the code review one. Two of those three
   were the same defect, so there were two distinct blocking defects, and
   seven smaller findings. All nine were fixed before commit:
   - **Blocking: the API reference was reachable without a session.** Swagger
     is served outside the guards. It is now mounted only in the local
     environment and is 404 elsewhere, with tests for both.
   - **Blocking: this log had no entry for the change.**
   - The eight-hour session lifetime had no real test. Added, with the clock
     replaced: expiry is exactly eight hours, accepted one millisecond
     before, refused at the moment of expiry.
   - Password hashing ran on the API's only request thread, so a burst of
     sign-in attempts could have stalled every other request. It is now
     asynchronous.
   - A controller marked public would have opened a role-restricted route
     inside it. `@Public()` now counts only on the route itself and never
     alongside roles; two probe tests prove it fails closed.
   - Sign-out removed the cookie even when the API had not ended the session.
     It now keeps the cookie and reports the failure.
   - Page content could be sent before the session was checked. Every console
     page is now wrapped in that check.
   - The cookie's HTTPS-only flag depended on a request header. It is now on
     by default and switched off only by an explicit local setting.
   - Expired sessions were never deleted. They are now removed at sign-in.

**Verification.** 32 API unit tests, 38 HTTP-level tests against a real
PostgreSQL and 30 console unit tests pass; lint and build pass. Against the
running containers, a throwaway script walked the console scenarios by
submitting the forms as a browser without JavaScript would: 10 of 11 checks
passed (redirect without a session, demo hints, sign-in, the HttpOnly
cookie, name and role shown, an approver's limit, sign-out, and the old
session refused afterwards). The check that did not pass is the
wrong-password message: the page stayed on sign-in and set no cookie, but
the message was not in the returned page (see "Not verified"). A forged
session cookie produced no page content and a redirect to sign-in.

**Not verified.** Three things have not been seen in a real browser: the
wrong-password message (the action returns it, which is unit-tested, but
the browser's script draws it, and the scripted walk runs no script), the
error page after a failed sign-out, and the sign-in page with demo hints
switched off (unit-tested only). Browser automation is paused by decision.

**Other corrections during the work.** The linter refused untyped return
values in a new test, which led to typed helper functions. Stale generated
types from an earlier dev run broke the console build until the build
folder was cleared.

**Whose decision.** The engineer's: the order of work, pausing QA
automation, and running QA on a lower-cost model. Awaiting the engineer's
confirmation: the two amendments to ADR-002 (R1: what makes a route public,
and the API reference being local-only; R6: 400 and 429 added). An ADR binds
every change, so its author should not be the only one to alter it. The
second approver's ₱250,000 limit comes from the plan the engineer approved.

---

## 2026-11-28 · Second independent check of staff sign-in, before commit

**Task.** Confirm that the nine review findings above are really closed, and
look once more for a way past the access control.

**How.** Two fresh agents on Sonnet, read-only, in parallel (about 198,000
tokens and a little over two minutes together). One was given the nine findings
and asked to show, for each, the code that closes it and the test that would
fail if it reopened. The other was told to read the access-control code as
an attacker and was not shown the earlier findings.

**Result.** No blocking finding from either. Both confirmed the nine closed.
Between them they raised ten smaller points; one of those turned out to be a
real defect when run.

**What changed because of it.**

- *A crafted username returned a server error.* The attacking reviewer traced
  it from the code and said it could not run it. It was run here against the
  containers before anything was changed: a username containing the NUL
  character passed the DTO and failed inside the database query, as a 500
  with a stack trace in the log, for a caller with no session.
- *A second defect of the same kind, which neither reviewer reported.*
  Probing around the first one showed that a body nested 2,000 levels deep
  (about 4 kB) exhausts the validation library's stack: also a 500. One
  check now refuses both with a 400, for every route, before any DTO is
  built. Verified in the containers at 10, 2,000 and 45,000 levels, with no
  error logged.
- *The environment defaulted to `local`*, which is the value that serves the
  API reference without a session. Both reviewers raised it. `APP_ENV` is
  now required; the built image was started without it and refused to boot.
- *A route marked public inside a role-restricted controller was public.*
  The reviewer could not tell whether that was intended. It was not: it now
  fails closed like the other contradictions, with a probe test.
- *Three fixes had no test that would fail if they were undone:* the
  cookie's HTTPS-only flag, the redirect when the API refuses a session, and
  the rule that no page renders first. Eighteen console tests added.
  Synchronous password hashing is now a lint error, and the rule was seen to
  fire on a probe file.
- *Seeded user ids across a restart were unverified.* The restart test now
  compares them. They do not change.
- *The compose file would be unsafe on a shared host* (known password, shown
  on the sign-in page, API reference served). Its ports are now published on
  127.0.0.1 only.
- *Two documents were wrong or unclear:* the design note still described two
  guards and the old public rule, and this log's count of blocking findings
  could be read two ways and did not name the walk check that failed. Both
  corrected above.

**Suggestions not taken.** Making the compose file refuse to start without a
`DEMO_PASSWORD`, and switching the demo hints off by default: the local run
has to stay one command for a reviewer, and with the ports on 127.0.0.1 the
exposure the reviewer described is gone. Ending existing sessions when the
demo password changes: recorded as a limitation in the design note instead.

**Verification.** 54 API unit tests, 42 HTTP-level tests against a real
PostgreSQL and 48 console unit tests pass; lint and build pass. Containers
rebuilt and probed as described. The scripted walk gives the same 10 of 11.

**Not verified.** Unchanged from the entry above: the wrong-password message
as drawn by a browser, the error page after a failed sign-out, and the
sign-in page with demo hints off. An attempt to call the sign-in action the
way the page's script does, without a browser, did not reproduce the
script's request format and proved nothing either way.

**Whose decision.** The AI's proposals, for the engineer to confirm with the
rest of the ADR-002 R1 amendment: that a role rule on a controller cancels a
public marker, and that the environment has no default.

---

## Tools and limitations

- Two multi-agent background runs were started on 27 November (design inputs
  for a detailed plan; hosting research). Both stopped on a usage limit
  before returning results. None of their output was used.
- The QA agent run of 28 November used the session's main model. QA agent
  runs after that date use Sonnet.
