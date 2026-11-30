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

## 2026-11-28 · Application capture: the proposal (change `add-application-capture`)

**Task.** Specify the second slice before any code: a loan officer creates,
edits and submits a Personal Loan application for a seeded applicant, and
every change is written to a permanent case history.

**Context given.** The approved build plan, the brief's required
capabilities, the PRD's requirement text, the prototype's product, personas
and capture form, both ADRs, the agent guide and the code already built.

**What the AI produced.** A proposal, a design note, two specs (17
requirements, 68 scenarios) and a task list in which every scenario is named
by the task that tests it. No code.

**Facts checked against the source documents while writing.**

- The PRD requirement IDs cited were checked against the PRD's own wording.
  One mapping inherited from an earlier draft was wrong and was corrected:
  LND-INT-006 is consent capture, not completeness.
- The prototype describes Nico Villareal as referred for a debt to income of
  43%, but its own income and obligation figures for him give 26%. His
  obligations on file are set to ₱30,100.00 so that the figure is 43%.
- The terms version, 3.2, is the one named on the prototype's consent form.

**Independent check.** The proposal verifier, a separate agent on Sonnet,
read-only, judged it three times (about 135,000 tokens in all).

1. **REJECT.** The proposal assumed "declared income must be more than
   zero", which is a refusal, and no scenario, status code or test covered
   it. It also listed ten smaller gaps: negatives and other malformed values
   unspecified, no unique constraints listed, claims about the tenant
   identifier and the terms version that nothing specified, and scenarios
   named by no task.
2. **REJECT again, for a defect the correction introduced.** The corrected
   spec gave the tenor the same upper bound as money (100,000,000,000) while
   the design said 1,200 months, and the tenor's bound had no scenario.
3. **APPROVE**, with seven notes. Four were applied (a shorter requirement,
   a negative tenor added to the malformed cases, one more assertion in the
   scripted walk, the pending decisions named in the evidence task). The
   others are recorded assumptions.

**Changed by the author during the revisions, beyond what was asked.**
Choosing an applicant and confirming a submission were client-side
behaviour in the first draft (a lookup and a dialog). They are now pages, so
the whole flow works the same without JavaScript and can be checked by
script while browser automation is paused.

**Whose decision.** The first design left out react-hook-form, which the
kit names together with Zod, and recommended keeping it out. The verifier
was asked to rule on that and found it an acceptable, documented and
reversible departure. The engineer was then asked and **overruled the AI's
recommendation**: the form uses react-hook-form with Zod, as the reference
stack words it. The design and tasks were changed to match, with a
component test added because that client-side behaviour cannot be seen by
the scripted walk.

Also the engineer's, the same day: to build this slice now with its
assumptions as written (not blocking a second application for the same
applicant, enforcing limits on drafts and not only at submission, letting
any loan officer change any draft); to archive the staff sign-in change
with its browser check still open; and that later slices may be built as
soon as the verifier approves their plan, while each commit, pull request
and archive still waits for the engineer.

---

## 2026-11-28 · Application capture: the implementation (change `add-application-capture`)

**Task.** Build the approved plan: applications from draft to submitted,
with a permanent case history, in the API and in the staff console.

**Context given.** The change folder (proposal, design, two specs, tasks),
the agent guide and both ADRs, the code already built, and the Next.js 16.4
guides bundled with the framework, read before any console page was
written: forms and Server Actions (`guides/forms.md`), pages and dynamic
routes (`file-conventions/page.md`, `dynamic-routes.md`), not-found and
forbidden handling (`not-found.md`, `functions/forbidden.md`), and component
testing with Vitest (`guides/testing/vitest.md`). The installed versions of
Zod and the react-hook-form resolver were probed with a short script before
being relied on, because their major versions are newer than the AI's
training.

**What the AI produced.** API: one migration (four tables, a sequence, the
trigger that makes history permanent), the `applications` and
`case-history` modules, the two lending rules as pure functions, seven
routes, the seeded product and applicants. Console: the applications list,
the two-step new-application pages, the application page, the confirmation
page, the form (react-hook-form with a Zod schema), three server actions.

**Verification.** 116 API unit tests, 133 HTTP-level tests against a real
PostgreSQL and 169 console tests pass (10 of them drive the form in a
simulated browser); lint and build pass. Against the rebuilt containers a
throwaway script walked every console scenario, submitting forms as a
browser without JavaScript would: **37 of 37 checks passed**. The README's
route table was compared with the API reference served by the running API
(11 routes, identical), and its applicant table with the seed data.

Two of those scenarios need care in reading. "An amount that is not a peso
amount is caught" and "An amount outside the limits is shown at the field"
are refusals, and without a script the server hands a refusal back as data
for the page's script, not as visible text (see item 4 below). The walk
asserts on that data. That the message is then drawn at its field is shown
by the simulated-browser tests of the form, not by the walk.

The walk's output, check by check, is in the next entry, from the final run
after the reviews.

**What the verification caught, and what changed.**

1. **A test that proved nothing.** The test for two simultaneous
   submissions passed. It was then run with the row lock removed from the
   service, and it still passed. A probe showed the race is real: without
   the lock, four simultaneous submissions of one application all succeeded
   and wrote four history entries; with it, exactly one. The first round
   had passed by luck of timing. The test now runs five rounds of four and
   was shown to fail without the lock.
2. **An address that is not an application showed an empty page** to a
   browser without a script, because the framework draws its not-found page
   in the browser. The page now draws its own notice on the server, as it
   does for a refused role. This notice is not in the spec's console
   scenarios: it is a small addition, for the engineer to accept.
3. **Two component tests failed, and the fault was in the tests.** They
   used a form action that never answered; React holds back later form
   actions while an earlier one is running, so every later test stalled.
   The tests now use an action that answers. The property is real in the
   product too, which is why the form's buttons are disabled while a
   request is on its way.
4. **Explained, not fixed: why the sign-in walk scores 10 of 11.** On a
   form post without JavaScript, the server's answer does carry the
   wrong-password message, but as data for the page's script, not as
   visible HTML. So a browser with JavaScript off sees no message when a
   form is refused, on sign-in and on the application form alike. The
   refusal itself still holds: nothing is saved. This is a limitation of
   the console, recorded here; the API is unaffected.

**Not verified.** Nothing has been seen in a real browser with JavaScript
on (task 5.8). The client-side checking added with react-hook-form is
covered by the simulated-browser test only. How the pages look, on a desktop
or a phone, is unseen. These wait for the engineer's hand check and the full
QA pass.

**Whose decision.** The engineer's: to build now, to use react-hook-form,
and the assumptions accepted with the plan. Awaiting the engineer: the
not-found notice above; the dependency versions pinned for this change
(`zod` `^4.6.7`, `react-hook-form` `^7.92.0`, `@hookform/resolvers`
`^7.0.9`, and for tests only `jsdom` `^31.0.1`, `@testing-library/react`
`^16.3.3`, `@testing-library/dom` `^10.4.2`, `@testing-library/user-event`
`^14.6.13`); and, as for every slice, the commit, the pull request and the
archive. Also awaiting the engineer, accepted with the plan but each one
theirs to change, are the ten assumptions of the proposal:

1. "Incomplete" is judged at submission; a draft needs only an applicant
   and a product.
2. The product's limits are enforced on a draft too, not only at submission.
3. Amounts are accepted to the centavo.
4. Declared income must be more than zero, and a zero is refused as soon as
   it is entered; obligations may be zero but must be stated.
5. A value that is not well formed is a 400; a rule not met is a 422; an
   amount or tenor of zero is a 422.
6. An applicant may have any number of applications: the prototype's block
   on a second open application is not built.
7. Any loan officer may change or submit any draft.
8. Two saves of one draft at the same moment: the later wins. Two
   submissions: exactly one succeeds.
9. The income and obligations on an applicant's record only pre-fill the
   form; the application stores what the officer declares.
10. Nico Villareal's obligations on file are ₱30,100.00, so that his debt
    to income is the 43% the prototype describes.

---

## 2026-11-28 · Independent reviews of application capture, before commit

**Task.** The two reviews the working method asks for, by agents that did
not write the code: a spec review (is every scenario really built and
really tested) and a code review (can it be broken).

**How.** Two fresh agents on Sonnet, read-only, in parallel: about 149,000
tokens and two and a half minutes for the spec review, about 83,000 tokens
and under a minute and a half for the code review. Each was told what to
attack and was not given the author's conclusions. The spec reviewer re-ran
the three test suites itself.

**Result.** No blocking finding from either. The spec reviewer found a test
that would fail if the behaviour were removed for every one of the 68
scenarios then in the specs. Between them they raised thirteen smaller
points. Four were defects in the product, listed first below; the rest were
gaps between the documents and the code.

**What changed because of them.**

- *Two quick presses sent the form twice.* The code reviewer reasoned it
  from the code and marked it unverified. A test was written first and it
  failed: two requests. A press that arrives while a check is running is
  now ignored, and the test was shown to fail again with that guard removed.
  On a new application the defect would have created two drafts.
- *An id of `..` altered the path the console calls.* It was not encoded, so
  `/api/applications/../submit` became another route. It reached nothing
  today. An id is now checked before any path is built from it.
- *The history could be emptied with one statement.* The trigger stopped
  changes and deletions, not `TRUNCATE`. A second trigger now refuses that
  too, and the wording that claimed more than the control delivers was
  corrected: the owner of the table can still switch the triggers off.
- *The confirmation page claimed "nothing was submitted, it is still a
  draft"* when a second confirmation was refused because the first had gone
  through. It now opens the application, and says the outcome is unknown
  when the API cannot be reached.
- *"Submit application" saves the form before asking for confirmation,* and
  no document said so. With an edited form, a save and its history entry
  exist before anything is confirmed, so the scenario "declining leaves the
  draft alone" was untrue as written. The behaviour is kept, because the
  confirmation must show what will be submitted, and the spec now states it.
- *A restart resets the seeded product and applicants,* which no document
  said either. It is now specified, tested and in the README.
- *The README's route table was checked only by hand.* A test now compares
  it, and the refusal types it names, with the API's own. It was shown to
  fail when a route is removed from the table.
- Smaller: a test for a save that changes nothing on a draft the limits
  have moved away from; two comments that claimed more than the code does;
  the design note now lists the small console details that are not
  scenarios.

**Suggestions not taken.** Refusing an amount or tenor of zero as malformed
(400): it stays a 422 with the limit named, as specified, and the code now
says why zero can never be within a limit. Seeding the product only when it
is missing: kept as a reset on every start, as explained above.

**Verification after the fixes.** 116 API unit tests, 140 HTTP-level tests
against a real PostgreSQL and 186 console tests pass; lint and build pass.
The migration's `down` was run on both local databases and removed every
table, the sequence and the function; `up` was then applied again from
scratch. The running API returned the seeded product and the five
applicants. The scripted walk against the rebuilt containers, with the
reviewers' cases added, check by check:

```text
-- Navigation is offered to a loan officer
PASS  a loan officer's start page links to Applications
-- Scenario: Choosing an applicant fills in what is on file
PASS  New application lists the five seeded applicants
PASS  the form opens for Maria Santos with income 78,000.00 and obligations 12,000.00 filled in  [income=78,000.00 obligations=12,000.00]
PASS  the amount and the tenor start empty, and no consent is ticked
-- Scenario: An amount that is not a peso amount is caught
PASS  nothing is saved and the amount field is told to enter an amount in pesos  [200]
PASS  no application was created
-- Scenario: An amount outside the limits is shown at the field
PASS  nothing is saved and the amount field says the amount must be between ₱20,000.00 and ₱500,000.00  [200]
PASS  what was typed is handed back, so the form does not lose it
PASS  no application was created
-- Scenario: Creating a draft in the console
PASS  saving the draft opens the application page  [303 /applications/<id>?saved=1]
PASS  it shows Maria Santos, Personal Loan, ₱150,000.00 over 24 months and the status Draft  [reference=APP-000001 amount=150,000.00 tenor=24]
PASS  the applications list shows its reference, applicant, amount, tenor and status  [APP-000001 Maria Santos ₱150,000.00 24 months Draft Nov 28, 2026, 2:17:59 AM]
-- Scenario: The console shows the history (creation)
PASS  the page lists the creation with Paolo Tan, Loan officer and a time
-- Changing the draft
PASS  Save changes returns to the application page  [303 /applications/<id>?saved=1]
PASS  the tenor is now 36, the amount is unchanged, and the page says the draft was saved
PASS  the history records the change with the old and new value
-- Scenario: Submitting asks for confirmation
PASS  Submit application goes to a confirmation, not straight to submission  [303 /applications/<id>/submit]
PASS  the confirmation shows Maria Santos, the amount and 36 months
PASS  the application is still a draft while the confirmation is open
-- Scenario: Submit application saves the form first
PASS  the confirmation shows the amount just typed, ₱160,000.00
PASS  the draft now holds ₱160,000.00, with that change in its history and no submission
-- Scenario: Declining the confirmation leaves the draft alone
PASS  the confirmation offers a way back to the draft
PASS  after going back it is still a draft and nothing was added to its history after the confirmation opened  [3 entries]
-- Scenario: An incomplete submission says what is missing
PASS  confirming says the application is incomplete and lists the tenor and the data processing consent  [200]
PASS  it lists nothing that was given
PASS  the application is still a draft
-- Confirming the submission
PASS  confirming submits and returns to the application page  [303 /applications/<id>?submitted=1]
-- Scenario: A submitted application is read-only
PASS  it shows the status Submitted and its values
PASS  it has no form field to edit and no submit button
PASS  its confirmation page no longer offers to submit  [200]
-- Scenario: Confirming twice does not claim that nothing happened
PASS  a second confirmation opens the application  [303 /applications/<id>]
PASS  and is not told that nothing was submitted
PASS  the application was submitted once
-- Scenario: The console shows the history (all entries, in order)
PASS  it lists created, the two changes and the submission, in that order, each with Paolo Tan and Loan officer  [4 entries]
PASS  each entry carries its time in Philippine time  [ Loan officer · Nov 28, 2026, 2:17:59 AM]
-- Scenario: A role without access is told so
PASS  an approver opening the list by its address is told her role cannot see applications
PASS  and is shown no application
PASS  the same for one application opened by its address
PASS  and for New application: no applicant is listed
PASS  an approver's start page does not link to Applications
-- An address that is not an application
PASS  an address trying to climb out of the applications shows no application  [200]
PASS  says nothing was found at this address, and shows no application  [200]
PASS  the same for a well-formed id that no application has  [200]
43 of 43 checks passed
```

**Not verified.** Unchanged: nothing has been seen in a real browser with
JavaScript on (task 5.8).

**Whose decision.** Awaiting the engineer, in addition to what the entry
above lists: that "Submit application" saves the form first, and that a
restart resets the seeded product and applicants.

---

## 2026-11-28 · CI failed on the application-capture pull request

**What happened.** Every local run had passed. On the pull request, CI
failed: all 55 tests of one HTTP-level test file, with "Exceeded timeout of
5000 ms for a hook". The other 13 files passed.

**A wrong first explanation, corrected by measuring.** The AI's first
reading was that this file ran first and so paid for compiling and
migrating on a cold start. That was measured before anything was changed,
with a throwaway test on an empty database and no compile cache: the whole
set-up took 0.4 seconds. So that was not the cause.

**The cause, from the CI log.** The HTTP-level suite took 49 seconds in CI
and takes about 6 alone. CI runs the lint, the unit tests, both builds and
these tests at the same time on one shared machine. At eight times slower,
one file's set-up (start the API, hash five passwords, sign five users in)
passed Jest's default limit of five seconds, and every test in that file
was failed with it.

**The fix.** The HTTP-level tests now allow a step 30 seconds before it is
treated as hung, with the reason written beside the setting. No assertion
changed. A throwaway test with a six-second set-up reproduced the exact CI
error under the old setting and passed under the new one.

**What this shows about the evidence.** "All tests pass" had only ever been
observed on a fast machine with nothing else running. The pull request's CI
run is the first run under load, and it is the one that counts.

---

## 2026-11-28 · The engineer delegates committing and merging

**Decision, the engineer's.** Until now the working method had a person
merge every pull request, and the agent guide said "Agents never approve or
merge. Commit or push only when asked." On 28 November the engineer gave
the AI permission to commit and to merge. The guide was changed the same
day to say so.

**What the AI will do with it.** Commit a slice, open its pull request, and
merge it, without asking each time, but only when the pull request's CI
check is green and the two independent reviews have no open blocker. It
does not approve pull requests.

**What this changes about the evidence.** A person's reading of each diff
was a step the process guaranteed. It no longer is. From this point, what
stands between AI-written code and the main branch is: the proposal
verifier before any code, the spec review and the code review by agents
that did not write it, the automated tests, CI, and this log. Whether and
when the engineer reads a diff is the engineer's to record, and nothing in
this log should be read as saying that it happened.

**First use.** Pull requests #2 (staff sign-in) and #3 (application
capture) were merged by the AI on this instruction. Their descriptions,
which had said the engineer's review would happen on the pull request, were
corrected before merging.

---

## 2026-11-28 · Credit decision: the proposal (change `add-credit-decision`)

**Task.** Specify the third slice before any code: knockouts, scorecard,
bands and triggers, reason codes, an immutable and replayable decision
record, two simulated services behind ports, and the failure case.

**Context given.** The approved build plan, the brief's required
capabilities, the PRD's requirement text, the prototype's decision engine
and personas, the three main specs already in the repository, both ADRs and
the code.

**What the AI produced.** A proposal, a design note, four spec files (two
new capabilities and changes to two existing ones: 103 scenarios) and a task
list naming each scenario.

**Facts checked against the source documents while writing.** Fifteen PRD
requirement IDs were checked against the PRD's own wording before being
cited, and each claim is worded as partial where the build delivers only
part. The prototype's seeded scores are fixed numbers, not the output of its
own scoring function, so this build's scorecard is its own. Its points are
set so that the PRD's two flows come out as the PRD states them: 742 for
Maria Santos and 612 for Joel Reyes.

**Independent check.** The proposal verifier, a separate agent on Sonnet,
read-only, was asked above all to redo the arithmetic: every applicant's
score from the simulated bureau file and the dates, and every boundary.

1. **REJECT.** Every figure recomputed correctly. But the plan had five
   real gaps: it added history entries made by the system while the
   existing case-history spec still said every entry names a person and
   role, and two of that spec's scenarios had become false; two routes had
   no scenario for an unknown or malformed id; two had none for a caller
   without a session; the path "decide an application whose decision never
   ran" was allowed but had no scenario; and the tasks covered console
   behaviour that no scenario described. It also listed nine cases that can
   occur and that the rules did not decide.
2. **APPROVE**, with eight notes, all applied.

**Decided by the AI in closing the undecided cases, for the engineer to
accept or change.** A decline lists only what caused it. A decision made
without a service evaluates the knockouts it can and nothing else: no score
and no triggers. Both services missing gives both codes, the bureau first.
An error a service should never raise is treated as the service not
answering. An identity the screening service could not verify refers an
application that would otherwise be approved (a rule the first draft did
not have). An applicant the bureau has no file for is a thin file. Grades D
and E have no rate, because a score below 600 is always declined. Two
requests to run the same decision add one record.

**Whose decision.** The engineer's, the same day: that the AI may commit and
merge (see the entry above). Awaiting the engineer: the scorecard's numbers
and every assumption listed in the proposal.

---

## 2026-11-28 · The engineer asks for the whole build to be finished, and takes QA

**Instruction, typed by the engineer while the credit decision was being
built.** "I need you to finish everything in terms of code and it must be
end to end except for QA since I will be the one to do that so basically
just make sure everything is finished for me to QA it. You have my
permission to do what you need on this repo."

**What changes.** The remaining slices (referral review, booking, the pages
for each role) are built one after another without stopping to ask, each
through the same steps as before: a verified proposal, tests written with
the code, two independent reviews, CI, then commit and merge by the AI. The
full QA pass that an agent was to run once the build was complete is not
run: the engineer tests the finished build. `AGENTS.md` and the README say
so.

**What does not change.** No agent approves a pull request. Nothing is
merged with a failing check or an open blocker. Nothing in this log says the
engineer read a diff unless the engineer says so. What no browser has shown
is listed as not verified, slice by slice, so the engineer's QA knows where
to look first.

---

## 2026-11-28 · Credit decision: the implementation (change `add-credit-decision`)

**Task.** Build the approved plan: the policy, the decision record, the two
simulated services and their failure switch, the routes, and the console.

**Context given.** The verified proposal, design and task list; ADR-001 to
ADR-003; the code of the first two slices. For the console, three guides of
the installed Next.js 16.4 were read before writing: the `template.js` file
convention, the `refresh` function, and the server actions guide (all under
`node_modules/next/dist/docs/01-app/`).

**What the AI produced.** In the API: policy v1 as pure functions with its
registry, the decision service (services asked outside any transaction, then
lock, check, decide, record, status and history entry in one transaction),
an append-only `decision_records` table, the simulated bureau and screening
service behind ports in `packages/contracts`, a failure switch that is read
and reset in one statement, five routes, and a lint rule that stops any
other module importing a simulator. In the console: the decision on the
application page, replay, run again, a simulation page, and a notice on
every page while a failure is armed.

**How it was verified.**

- 266 unit tests and 231 HTTP-level tests against PostgreSQL in the API, 321
  unit tests in the console, lint, type-check and both builds. The whole
  gate, with every task running at once, passed three times: twice before
  the reviews and once after their fixes. Before that it had failed twice,
  on the test described in the first correction below.
- Guards were removed one at a time to see their tests fail, then restored:
  the check of the record number (four requests all answered 200), the row
  lock in the decision (three answered 500 on the unique constraint), the
  one-statement switch (all four calls failed instead of one), and the
  submission's handling of a decision made in between (409 instead of 200).
- The migration's `down` was run by a test, with a decided application in
  place, and `up` after it; the application could then be decided again.
- The lint rule was shown to fire on a probe file importing three simulator
  files (three errors), and lint passes without the probe.
- The console was walked by a script against the containers, posting forms
  as a browser without scripts would: 72 of 72 checks, and the 45 checks of
  the application-capture walk still pass. The checks, by scenario: an
  approval (9), a submitted application is read-only (2), the history (3), a
  referral (4), a decline (2), the other two applicants and the list (3),
  replaying (3), a replay that cannot be made, including another
  application's record (4), the simulation page with nothing armed (3),
  arming a failure and the notice on nine pages and for another user (6),
  the referral it causes (5), the notice gone once used (3), running again
  (7), a refused run (4), a decision that did not run (5), a timeout armed
  by another role, waited for 3 seconds (5), setting a failure back (2),
  roles (2).

**What was corrected along the way.**

1. **A test that could not be trusted under load.** "Two runs at the same
   moment add one record" sent four requests at once and expected one to
   succeed. With the whole gate running, two succeeded: the requests had run
   one after another, and a second run while the bureau is still down is
   allowed. The code was right and the test was wrong to assume an overlap.
   It now makes the overlap certain: it holds the application's row lock
   until all four requests have taken their first look.
2. **A design decision changed.** Replay was planned as a server action. It
   is a read the page makes while it is drawn, reached by a link: an
   action's answer does not reach a page drawn without a script, and putting
   "it matches" in the address would let an address say so. Only a record
   the API has just listed for that application is replayed.
3. **The notice moved out of the layout.** A layout is not drawn again when
   the user moves between pages, so a notice there would go stale. Each page
   is served inside a wrapper that draws it, and a test fails if a page is
   added without the wrapper.
4. **The walk script was reading half a page.** React sends a long page in
   pieces and a one-line script puts them in place. Three checks failed
   because the script read the pieces unassembled. It now does those moves
   itself. The page was right.

**Not verified.** Nothing has been seen in a real browser with scripts
running: the pending state of the buttons, the page after a client-side
move between pages, and how the decision reads on a phone. Task 5.6 stays
open for the engineer's QA.

**Awaiting the engineer.** The scorecard's numbers and the assumptions
listed in the proposal entry above, unchanged.

---

## 2026-11-28 · Independent reviews of the credit decision, before commit

Two agents on Sonnet that had not written the code, in parallel, read-only.

**Spec review: no blocker.** It checked about 100 of the 103 scenarios
against the body of a test. Four things to fix, all done:

1. No test ran the Philippine date through a decision: the calendar
   functions were tested alone, and every HTTP test used an hour at which
   UTC and the Philippines share a date. Added: a decision at 16:30 UTC on
   30 November counts an applicant born on 1 December 2005 as 21, and one an
   hour earlier declines them as 20.
2. The scenario "a fault that stops decision records being stored" was
   tested with a fault in the history entry instead. The test now runs both
   ways, once with the database itself refusing the record.
3. The upper bound on a timeout was loose enough to pass a wait 25 times too
   long. It is now "less than the default of 3 seconds", which shows the
   configured wait was the one used.
4. Two ticked tasks named evidence that this log did not yet hold. It does
   now (the entry above).

Its notes led to four more changes: a screening timeout is now run through a
decision; a first run asked for by a person is recorded as "run", not "run
again", and has its own scenario; the requirement about the notice now says
which pages carry it; the README says that a decline carries no terms.

**Code review: no blocker.** Three things to fix, all done:

1. **A submission could answer 409 after succeeding.** Submitting stores the
   submission and then decides. If another request ran the decision in the
   moment between, the submission's own decision was refused and the
   request answered "wrong state", although the application was submitted
   and decided. The submission now answers 200 with the application. A test
   forces the interleaving, and fails with 409 when the fix is removed.
2. **An address could make a page say something untrue.** `?run=done` showed
   "The decision has been run." on any application, and `?set=done` the same
   for a setting. Both are gone. An address now carries only that a request
   did not go through; when one does, the page shows the result, read from
   the API.
3. **A read could mix two moments.** The application, its history and its
   decisions were separate reads. They are now one REPEATABLE READ
   transaction.

Three of its five small points were also taken: an unexpected provider
error is logged by where it failed, not by its message, which could carry a
person's details; the file of reason codes now says that a sentence is part
of the policy version; a card's text no longer claims a rerun decision was
made at submission.

**Left as it is, on purpose.** The lint rule does not catch a `require()` or
a dynamic `import()` of a simulator; the code base uses neither. Undoing the
migration keeps the history entries of decisions that no longer exist; the
history says what happened.

**Limits of this evidence.** Both reviewers read the working tree, not a
diff, because nothing was committed yet. The spec reviewer could not see the
walk script, which lives outside the repository, and says which console
scenarios rest on it. Neither reviewer used a browser.

---

## 2026-11-28 · Referral review: the proposal (change `add-referral-review`)

**Task.** Specify the fourth slice before any code: a loan officer's
recommendation with overrides and their reasons, approval within an
authority limit, escalation, maker-checker, approved terms, and the pages
for both roles.

**Context given.** The approved build plan and its list of open questions
about this slice, the brief's required capabilities, the three ADRs, the
five main specs and the code of the first three slices.

**What the AI produced.** A proposal with ten numbered assumptions, a design
note, one new spec and changes to three existing ones (92 scenarios), and a
task list naming each scenario.

**Independent check.** The proposal verifier, a separate agent on Sonnet,
read-only, was asked to redo every figure from the seeded data and the
policy code, and to check that each scenario's starting point could be
reached under the plan's own rules.

1. **REJECT**, with five blocking findings, all real:
   - Four scenarios broke the plan's own rule. They had the officer
     recommend terms that differ from the system's without a reason, which
     the plan itself refuses. Two of them were the "at the limit" and "one
     centavo above" scenarios of the authority limit.
   - The order of two checks (are the terms allowed, has the override its
     reason) was not stated, and the scenarios silently relied on one order.
   - An approver opening an application not yet recommended was answered
     403, where ADR-002 R6 says a record not visible to a role is 404. The
     AI had found and corrected this itself while the verifier was reading.
   - The four acts of an approver had no scenario for an unknown id, a
     malformed id, or an application in the wrong status.
   - Whether an approver above the amount may return a case was stated two
     ways.
2. **APPROVE**, with three notes, all applied.

**Decided by the AI in closing the gaps, for the engineer to accept or
change.** Returning a case is not deciding it, so any approver but the
maker may return it whatever its amount. A recommendation row also records
who escalated it and who decided it, so that maker and checker sit in one
row and a database constraint can refuse a row in which they are the same
user (ADR-002 R3). The first refusal a caller meets is the most basic one:
not found, then wrong state, then own recommendation, then the rule of the
act. An approval or an escalation that carries any field is refused.

**Whose decision.** The engineer's: that the build be finished without
stopping to ask (see the entry of the same day). Awaiting the engineer: the
ten assumptions in the proposal, above all that authority applies to
declining as well as approving, and that an approver cannot change terms.

---

## 2026-11-28 · Referral review: the implementation (change `add-referral-review`)

**Task.** Build the approved plan.

**What the AI produced.** In the API: a `review` module whose rules are
pure functions (allowed terms, override, counter-offer, the amount at
stake, and what a given user may do), a service that applies them inside
the transaction of each act, a `recommendations` table with thirteen
constraints, approved terms on the application, seven routes and four new
refusal types. The decision service now sets the approved terms when it
approves. In the console: the recommendation page, an Approvals list, one
confirmation page for the four acts of an approver, and the review on the
application page.

**How it was verified.**

- 337 unit tests and 356 HTTP-level tests in the API, 451 unit tests in the
  console, lint, type-check and both builds, with every task running at
  once.
- Guards removed one at a time, to see their tests fail, then restored: the
  maker-checker check (the approval was then stopped by the database
  constraint instead, a 500 where the test expects a 403), the authority
  check (five tests failed), and the row lock (both "four at the same
  moment" tests failed).
- "Four at the same moment" is made certain: a helper holds the
  application's row lock, sends the requests, and lets go only when the
  database reports all of them waiting for it.
- Each of the thirteen constraints of the new table, and the three on the
  approved terms, has a test that inserts a row breaking it.
- The console was walked by script against the containers, as four users:
  69 of 69 checks. By scenario: each role's own work (3), the form's
  starting values (4), an override without a reason (2), a counter-offer
  (5), nothing to recommend on (3), approving (13), above authority (9),
  declining (6), returning (7), a refusal explained (5), who sees what (4),
  and the armed-failure notice on the new pages (6). The earlier walks
  still pass, with two checks changed to the new answer for an approver
  opening an application that was never recommended: 72 and 45 checks.

**What was corrected along the way.**

1. **Two database errors that named the wrong rule.** A row with an unknown
   status, and one with an unknown ending, each broke two constraints, and
   the database reported the other one. The tests now make the rule under
   test the only one broken.
2. **Tests that emptied tables.** The new table refers to the decision
   records, so a test statement that emptied the records alone was now
   refused by the reference and no longer reached the trigger it was
   testing. Those statements now empty the tables together, or by cascade.
3. **A shell command refused by a safety check.** One edit, sent as a
   script, was stopped because the checker could not parse the test code
   inside it. Nothing was deleted or attempted; the same edit was made with
   the file tools.
4. **A lint warning** that the React compiler would skip the new form,
   because of how it read a field. The form now uses the hook made for that.

**Not verified.** Nothing has been seen in a real browser with scripts
running. In particular: hiding the terms when "Decline" is chosen, the
messages beside the fields after a refusal, and the pending state of the
buttons are covered by the simulated-browser tests only. Task 4.5 stays
open for the engineer's QA.

---

## 2026-11-28 · Independent reviews of the referral review, before merge

Two agents on Sonnet that had not written the code, in parallel, read-only,
this time on a committed diff.

**Spec review: no blocker.** It checked all 92 scenarios against the body of
a test. Two things to fix, both done:

1. **A migration step nothing tested.** The migration fills in the approved
   terms of applications approved before the terms were kept. The existing
   migration test never reaches it, because undoing the earlier migration
   first returns the application to "submitted". Without that step, the
   migration's own constraint would refuse any database that already held
   an automatic approval, and the API would not start. A test now undoes
   this migration alone with such an application in place, applies it
   again, and reads the four values.
2. **Two refusals in the wrong order.** A decline that carries an amount is
   not well formed, but for a draft it was answered "wrong state", and for
   an unknown id "not found", because that check ran after the application
   was read. It now runs first, as the design says.

**Code review: no blocker.** Three things to fix:

1. **A NUL character in a rationale would give a 500.** Not so: the request
   pipeline already refuses a NUL anywhere in a body, since the first
   slice. The reviewer had reasoned it and not sent it. A test now proves
   the 400.
2. **What was recommended could be changed afterwards.** The constraints
   kept a recommendation coherent, but a direct change to its amount would
   have changed what an approval books, with no history entry. A trigger
   now refuses any change to what was recommended, its reason or its maker,
   and its removal; who escalated it and how it ended are each written
   once. Done by amending the migration before it was merged, and undoing
   and re-applying it on both local databases.
3. **An address could still make a page give a reason that was not true.**
   `?review=above-authority` showed "refused: the amount is above your
   authority" on any application. The address now says only that an act
   did not go through; why is read from the application as the API has
   just described it.

Smaller points taken: the helper that makes requests overlap now counts
only what is waiting for its own lock, not every waiting lock in the
database; two cases recommended at the same moment are tested for their
order; the approved terms are tested on an application that is opened, not
only on the answer to the act.

**Left as it is, on purpose.** The approvals list reads one recommendation
per application, which is one query each; at this size that is not worth a
join. On a recommendation that agrees with the system, a reason code may be
given without a rationale, or the other way round; only an override needs
both, and the design now says so.

**After the fixes.** 337 unit tests and 366 HTTP-level tests in the API, 450
in the console; the three scripted walks pass with 71, 72 and 45 checks.

**Limits of this evidence.** The spec reviewer could not see the walk
script and lists the page-level parts of the console scenarios that rest on
it: that the recommendation page sends a user back when there is nothing to
recommend on, what the confirmation page names, and what each role is told
when it opens a page that is not its own. Neither reviewer used a browser.

---

## 2026-11-28 · A second look at the referral review's fixes, before merge

**Why.** The fixes above were written by the same session that wrote the
code. A fix can break something, or answer a finding only in part, so the
commit that made them was read again by two more agents that had written
none of it: one on the API, one on the console. Each was told to look for
what the fix broke or left out, not to confirm it. They ran on Sonnet, in
one multi-agent run with the check of the booking plan (next entry). The
engineer had switched on a mode that asks for such runs; the build itself
stays in one session.

**Result.** Both approve; neither found a blocker. Four notes:

1. **A recommendation that had ended could still be escalated, directly in
   the database.** The trigger wrote an escalation once and an ending once,
   but did not stop an escalation being added to a recommendation already
   approved, declined or returned. The service never does that; the
   database now refuses it too. The specification gained the sentence and a
   scenario, and a test writes that change directly and reads the row
   afterwards. Done by amending the migration before it was merged, undone
   and applied again on both local databases.
2. **A test that could pass without what it tests.** The approvals list
   orders two cases recommended at the same moment by their reference. The
   test made the two cases in the order of their references, which is also
   the order the database happens to return them in. It now recommends the
   later reference first. With the tie-break removed it fails (the two
   references come back swapped); with it restored it passes.
3. **One sentence covers two refusals.** After a refused act the page says
   the application "changed, or no longer allows it", also when the refusal
   was about the role. Left as it is: the console offers these pages only
   to the role that may act, so the other case needs a typed address.
4. **Two notices from earlier slices are still switched on by the
   address**: "The draft has been saved" and "The application has been
   submitted". Left as they are, for a reason worth stating: each is shown
   only when the application itself says so (it is a draft; it is no longer
   a draft), and what it reports is read from the application. Neither can
   state something untrue, which was the defect in the notices removed
   earlier.

**After this.** 337 unit tests and 367 HTTP-level tests in the API (one
more), 450 in the console; lint and both builds pass.

---

## 2026-11-28 · Booking: the proposal (change `add-booking`)

**Task.** Specify the fifth and last slice before any code: a booking made
by one person and checked by another, a loan account and an exact schedule
from a simulated core banking service, one disbursement, no duplicates
whatever is repeated or fails, a failure that can be retried, and the pages
for loan operations.

**Context given.** The approved build plan and its open questions about
this slice, the brief's required capabilities, the three ADRs, the six main
specs and the code of the first four slices.

**What the AI produced.** A proposal with its assumptions numbered, a
design note, a new decision record (ADR-004: a booking is idempotent end to
end), one new spec and changes to four existing ones, and a task list
naming every scenario. It ended with 134 scenarios and 14 assumptions; it
began with 95 and 10.

**Independent check: four rounds, and what each found.** Every verifier was
a separate agent on Sonnet, read-only, told to judge and not to fix. From
the second round on, every blocking finding was given to a further agent
whose only job was to find out whether it was true.

1. **REJECT** (one verifier, four blocking findings, all real). A scenario
   expected "not found" where the caller's role is refused first; nothing
   said a stored loan account names its simulated provider; nothing said
   what the simulators do when two calls with one key arrive together; the
   dates of a loan booked by a retry on a later day were undecided.
2. **REJECT** (four verifiers, each on one aspect: money and dates,
   idempotency and failure, consistency with what exists, completeness).
   Three distinct findings, each confirmed:
   - **The order of the two calls was never stated.** A scenario promised
     that no funds are released for a core answer that does not agree, and
     nothing in the plan made that true: read as written, the funds went
     out first. The plan now asks the core first, checks its answer at
     once, and asks for the funds only if it agrees. This was the finding
     that mattered most, and all four verifiers raised it independently.
   - A sentence said a refused act calls no service. A check that loses a
     race is refused after it has called both.
   - The triggers that keep a loan's records unchanged had no scenario, so
     they would have shipped untested.
3. **REJECT** (the same four aspects). Both larger findings of round two
   were judged resolved. Four new or remaining ones, each confirmed:
   - The sentence about a refused act was still too wide. Corrected in the
     other documents, it had been left as it was in the requirement itself.
     An honest record: the AI's first correction was incomplete.
   - **The simulated core's own limit did not guarantee exact amounts.** It
     bounded one product, so a principal near the largest exact integer was
     accepted and its total to repay was not exact. A scenario also
     expected an impossible date to be refused, which no stated rule did.
     Both came from text added in answer to round two.
   - One scenario's starting point could not be stored: it broke the
     database's own rule that a maker does not check.
   - Nothing said what a booking's latest failure is once a retry has
     booked the loan. It is now kept, and the page shows it as an earlier
     attempt.
4. **APPROVE**, by three verifiers: one on whether each earlier finding was
   really resolved, one on whether the corrections had broken anything (it
   read the differences line by line), one reading the whole plan fresh.
   None raised a blocking finding. Twenty notes, the useful ones applied
   afterwards: a range of years for an opening date, a check that a due
   date is a date, the amounts the simulated disbursement refuses, and
   several places where a task did not say how its test is set up.

Some findings that a second agent judged true but not blocking were
corrected anyway. One was a scenario that accepted either of two outcomes
of a race, so that the unusual outcome might never run. It is now two
scenarios with a fixed sequence: a stand-in for the core keeps one call
waiting while another fails.

**What this cost and what it bought.** Four rounds, 28 agent runs. No
finding was about arithmetic: every figure and date was recalculated by
hand in three rounds and was right each time. What the rounds found were
gaps between documents, and one real hazard: money released against an
account lending would then refuse. That one was found before any code.

**Decided by the AI in closing the gaps, for the engineer to accept or
change.** The core is asked first and the funds only for an answer that
agrees. A result is stored only if the application still has the status
the act needs, so a check that succeeded can lose to one that failed, and a
retry then completes it. A service whose answer does not agree is told
apart from one that did not answer, and its wording does not promise that a
retry will help. A booking keeps its key, its terms and its maker, by a
database trigger. The simulated core accepts a rate of zero.

**Whose decision.** The engineer's: that the build be finished without
stopping to ask, and, in this session, a mode that asks for independent
multi-agent checks. Awaiting the engineer: the fourteen assumptions in the
proposal.

**Limits of this evidence.** A plan that four verifiers approve is a plan
without the defects they looked for. Lending cannot check the interest
figure the core returns without holding the formula itself, which ADR-001
rules out; the plan says so, and the guard is the simulated core's own
tests.

---

## 2026-11-28 · Booking: the implementation (change `add-booking`)

**Task.** Build the approved plan.

**What the AI produced.** In `packages/contracts`: the ports for core
banking and for disbursement, each call carrying an idempotency key. In the
API: a migration (four lending tables, the simulators' two, three
statuses); the simulated core, whose schedule calculation is a pure
function using `decimal.js` for every division, and the simulated
disbursement service, both idempotent on the key; a `booking` module whose
rules are pure functions (who may act, why an act is refused, whether an
answer agrees with the booking) and whose service follows the six steps of
the design; four routes; and the helper that asks a provider, taken out of
the decision service so that both use it. In the console: a Bookings list,
one confirmation page for the three acts, a booking card on the application
page with the loan account, every instalment and the disbursement, and two
more services on the simulation page.

**How it was verified.**

- 477 unit tests and 528 HTTP-level tests in the API, 553 unit tests in the
  console, lint, type-check and both builds, with every task running at
  once.
- **The money.** Each worked example of the specification is a test, to the
  centavo; 126 combinations of amount, tenor and rate are checked to
  reconcile; and the interest of each is compared with a second calculation
  in whole-number arithmetic that shares no code with the first. A test
  reads the source of the calculation and fails if it contains a division
  operator or `Math.floor`.
- **Guards removed one at a time**, to see their tests fail, then restored.
  In the calculation: half-up rounding changed to half-even (4 tests
  failed), the bound on the total removed (1), the remainder dropped from
  the last instalment (5). In the simulators: the "on conflict do nothing"
  clause removed (7). In the booking service: the status check in a
  submission (2), the second check before storing (3), the maker's rule
  (1), and the order of the calls, with the funds requested before the
  core's answer is checked (3). In the list: its tie-break (1). In the
  visibility rule: loan operations allowed to open any application (1).
- **Requests that must overlap do.** A helper holds a lock (the
  application's row, or a simulator's table) until the database reports
  every request waiting for it. "A success that comes second to a failure"
  is not left to chance: a stand-in for the core keeps one call waiting
  while another fails, so the sequence is fixed.
- **The database.** Each new constraint has a test that inserts a row
  breaking only it. The migration is undone with two booked loans in place
  (each application is approved again, the way it was approved) and applied
  again.
- **The console, by script**, as four users, against a copy of the stack
  started from nothing, so that all five migrations ran on an empty
  database: 111 of 111 checks. By scenario: each loan operations role is
  offered Bookings (5), an empty list (2), the simulation page with four
  services (8), Maria Santos from application to booked loan (2 + 4 + 13),
  the Bookings list (2), what a booking is waiting for (2 + 2), a page that
  is not offered (5), the two confirmation pages (7 + 5), who else sees the
  loan (2), Joel Reyes from referral to booked loan (10), his 36
  instalments read from the page (8), a core banking timeout and its retry
  (19), a disbursement outage and a retry by the booking's maker (5), a
  second check of a booked loan refused (6), the other roles (4).
- The earlier walks were run again on the main stack, rebuilt on top of its
  existing data: 45, 72 and 71 checks. One check of the third was changed,
  because this change replaces what it checked: loan operations may now
  open an approved application.

**What was corrected along the way.**

1. **A test that broke the tests after it.** Two tests move the clock to
   the next day and sign in again, since a session lasts eight hours.
   Signing in removes every expired session, including the ones the rest of
   the file was using: 25 later tests failed with "not signed in". Those two
   tests now put the clock back and sign everyone in again.
2. **A waiting time that a test could not lengthen.** The configuration is
   read once, when the application is defined, so changing the environment
   afterwards did nothing. The test API now takes the waiting time as an
   option.
3. **A fixture that crossed a boundary.** A test of the booking rules built
   its sample answer with the simulated core's own function. A lending
   module, tests included, imports nothing from the simulators; the answer
   is now written out by hand.
4. **Six checks of the walk that were wrong, not the pages.** A helper that
   reads the text inside an element stopped at the first inner closing tag;
   a count of buttons included the sign-out button; and three checks
   expected dates in December, though the containers run on the real
   date. The checks now read the whole page, count the buttons of the form
   in question, and work the expected dates out from today's.
5. **Existing tests that assumed two services.** Seven tests listed the
   simulated services, or used `CORE_BANKING` as a name that does not
   exist. They now expect four, and use another unknown name.

**Decided by the AI while building, for the engineer to accept or change.**
An answer from a provider that does not say which provider produced it, or
that has no reference, is refused the same way as one that does not agree:
the plan's seven points did not list this, and every stored record has to
name its provider. The simulation page lists the services in the order a
loan meets them, not alphabetically.

**Not verified.** Nothing has been seen in a real browser with scripts
running: the pending state of the buttons, and the layout of a 36-row
schedule on a narrow screen, are untested. The walk reads pages as a
browser without scripts receives them. Task 4.5 stays open for the
engineer's QA.

---

## 2026-11-28 · Independent reviews of booking, before merge

Six agents on Sonnet that had written none of the code, in parallel,
read-only, on the committed branch. Three checked the specification against
the tests, scenario by scenario (the 134 scenarios divided between them);
one read the service, the simulators and the migration for correctness and
concurrency; one the money and the dates; one access, security and the
console's code. Every finding marked blocking went to a further agent whose
only job was to find out whether it was true.

**Result.** Four approve. Two reject, with three blocking findings between
them: two confirmed, one judged true but not blocking.

1. **A provider's answer that is not an answer failed the request**
   (confirmed, two findings of one kind). The code promised that a faulty
   provider can never fail a request, and checked each field of an answer.
   It did not check that the answer was an object at all, or that each
   entry of a schedule was. A core that answered with nothing, or with a
   schedule holding an empty entry, made the check itself throw: a 500, no
   failure recorded, the booking left pending. And an answer that named a
   mode that does not exist was correctly refused, but its mode was then
   stored unread, the database refused it, and the result was the same 500
   on every attempt. Neither can happen with the simulated services; both
   could with a faulty real one. Fixed: the two checks now return a
   sentence for anything at all and never throw, and a failure records a
   mode that exists. Shown to matter: with the old behaviour put back, two
   and then three of the new tests fail.
2. **A test that could not fail for its own reason** (judged not blocking;
   fixed all the same). "The loan and its entry are saved together" stopped
   every history entry. The first entry of a check is the one for the
   check, written before the loan, so the test never reached the loan: it
   would have passed even if the loan were stored on its own. The fault is
   now specific to the entry for the loan, and a second test does the same
   for the entry of a failure.

**Notes taken.** Each of the two rules about one disbursement is now broken
alone, where one test accepted either. The list is tested to move on a
failed retry, not only a failed check. A check refused late is tested to
leave no history entry. The core's two limits are each tested one step
over, not only far over. The calculation keeps a Decimal of its own, so
that nothing else in the process can change its precision; a test changes
the library's settings and sees the result unchanged. A date in the year
0000, which the database refuses, is no longer accepted in an answer. Sums
too large to add exactly are tested not to wrap round. A booking act
refused for too many requests now says so, where it said the application
had changed. The two tables have names for a screen reader. The walk tries
the two combinations of "a page that is not offered" that the scenario
names. And one line of the task list promised more than this log holds:
it said the walk's output is here check by check, where the log gives the
number of checks by scenario. The line now says what is true.

**Left as it is.** After a refusal for the role, the page says the
application "changed, or no longer allows it": vague, not false, and
reachable only by typing an address. A failure where a service did not
answer records this release's mode, "simulated", not one read from the
service, which is right while every adapter is a simulator. The bookings
list returns the first 200, as the applications list does.

**After the fixes.** 521 unit tests and 538 HTTP-level tests in the API, 555
in the console; the booking walk passes 114 of 114 checks on a stack
started from nothing, and the three earlier walks 45, 72 and 71.

**Limits of this evidence.** The reviewers read the HTTP-level tests and
the log of their last run; they did not run them, because those tests share
one database and six agents running them at once would have broken each
other. The walk script and its output are not in the repository. Neither
the reviewers nor the walk used a browser.

---

## 2026-11-28 · A second look at booking's fixes, and what its notes led to

Two agents on Sonnet that had written none of the code read the commit that
fixed what the six reviews found: one the API, one the console and the
documents. A finding marked blocking would have gone to a further agent to
be challenged.

**Result.** Both approve: no blocking finding, eleven notes. Several notes
said of an input that a real provider could not produce it. The AI tried
them before setting them aside, and three were real.

1. **A reference the database cannot hold failed the request.** The checks
   took any text that was not empty as a reference, or as a provider's
   name. PostgreSQL refuses the character NUL in text. With one in the
   disbursement reference, or in the provider's name, the answer passed
   the check and the loan could then not be stored: status 500, on every
   attempt, with no failure recorded. With one in the core's account
   reference, the failure was put down to the disbursement service, which
   had only been asked about an account it could not keep. A reference or
   a name now has to be text of 1 to 100 characters with no control
   character in it; anything else is an answer that does not agree.
2. **A release time that was not a time was stored as one.** The check
   used `Date.parse`, which reads "foo 1" as a day in 2001, 30 February as
   2 March, and text without a zone as local time. A release with the
   words "foo 1" for its time was booked, with a time nobody had stated.
   The time now has to be an instant written as ISO 8601 in UTC, to the
   millisecond at most: what the port's contract says, and what lending
   stores exactly as written.
3. **A schedule with a place left empty made the check throw.** This one
   cannot arrive as JSON. It is closed all the same, because the function
   says it does not throw.

Shown to matter: with each guard removed in turn, the tests named for it
fail; the HTTP-level ones with status 500, with a loan booked that should
not be, or with the wrong service named.

**Also taken from the notes.**

- The calculation's own Decimal now takes every setting it does not name
  from the library's defaults, not from the shared one as it stood when the
  file was loaded. A test loads the file against a copy of the library
  whose largest exponent was lowered first, where 15000000 is Infinity,
  and gets the same schedule; without the setting it fails.
- The core's limit on the total to repay is tested at the limit and one
  centavo over it: a principal of 9006298624878503 centavos for a month at
  one basis point totals 9007199254740991 exactly and is accepted, and one
  centavo more is refused. The earlier case, called "just over", was far
  over; it is renamed. Removing one from the limit, or adding one, fails a
  test each way.
- The test helper that puts a fault into the history table removes its
  function also when the trigger could not be created.
- The specification said nothing of an answer that is not well formed, or
  of an act refused for too many requests. It now has one more requirement
  and four more scenarios, 138 in all, and the task list names each.

**Left as it is.** A 400 from a booking act would be shown as "the
application has changed"; the console sends nothing with an act, so it
cannot cause one. An answer whose reference is already stored for another
loan still fails the request: only the database can know, and ADR-004
lists it. A value that throws when it is read would still make a check
throw; no data does that.

**After this.** 578 unit tests and 542 HTTP-level tests in the API, 555 in
the console, lint, type-check and both builds, with every task running at
once.

The booking walk, as four users against a copy of the stack started from
nothing, passes 116 of 116 checks. By scenario: each loan operations role
is offered Bookings (5), an empty list (2), the simulation page with four
services (8), Maria Santos from application to booked loan (2 + 4 + 13),
the Bookings list (2), what a booking is waiting for (2 + 2), a page that
is not offered (5, and 3 more with the booking awaiting its check), the two
confirmation pages (7 + 5), who else sees the loan (2), Joel Reyes from
referral to booked loan (10), his 36 instalments read from the page (8), a
core banking timeout and its retry (19), a disbursement outage and a retry
by the booking's maker (5), a second check of a booked loan refused (6),
the page an act refused for too many requests leads to (2), the other roles
(4). The main stack was then rebuilt on the same code.

**Limits of this evidence.** The same as before: no browser. The walk
checks the page that an act refused for too many requests leads to, not
the refusal itself, since provoking one would have the rest of the walk
refused too; that a 429 leads to that page is a unit test of the action.

---

## 2026-11-28 · The last review of booking, before merge

Two more agents on Sonnet read the two commits that followed the second
look: the fixes its notes led to, and the archive of the change. One read
the code and its tests; the other the specification, the documents and the
archive. Each blocking finding went to a further agent to be challenged.

**Result.** One approves. One rejects, with two blocking findings. The
challenger found both true and neither a reason to hold the merge. Both are
fixed all the same.

1. **A sentence in the design note said more than is so.** It said that the
   database is never the first to refuse what lending would store from an
   answer. A reference already stored for another loan is well formed,
   passes the checks, and is refused by the database, as ADR-004 says. The
   sentence now says what the checks do establish, and names that case.
2. **Three paths in a test's header led nowhere** after the archive: they
   named specification files "of the same change". They now name the files
   in `openspec/specs`.

**Notes taken**, of fourteen.

- **The fix of the round before had made one case worse.** To see a place
  left empty in a schedule, the check copied the schedule. A schedule that
  says it has four thousand million places, all empty, was copied too, and
  the reviewer showed that the process then stops, out of memory. Only code
  in the same process could build such a value; before the copy it would
  merely have thrown. The number of instalments is now checked first, so a
  schedule of the wrong length is never read. With that check removed and a
  small heap, its test ends as the reviewer's run did.
- **References: a simpler and stricter rule.** "No control character" let
  through half of a surrogate pair, which the database stores as another
  character, and the characters that reverse the direction of text on a
  screen. A reference or a provider's name is now 1 to 100 printable ASCII
  characters. The limit of 100 is called what it is: lending's own rule,
  not a limit of the database.
- **The release time: UTC in either notation.** The round before accepted
  only a time ending in Z, to the millisecond, and this log called that
  "what the port's contract says". The contract said "ISO 8601, UTC"; the
  same commit had added the rest. A provider writing +00:00, or
  microseconds, would have had its release refused after the funds had
  gone. Now a time ends in Z or +00:00 and may be finer than a
  millisecond; lending keeps the millisecond and drops the rest. An
  HTTP-level test books a loan with such a time and reads it back.
- The ADR and the README said that such values "could not be stored",
  which is true of one character only; they now state the rule. Two lines
  of the task list claimed a little more than the removal of guards had
  shown, and now say what was shown. Cases the reviewer found untried are
  added (the year 0000 as a release time, the provider's name on a
  release), and one more with them (a time with no zone). The README no
  longer links a test report that is not committed, and says how to start
  again from the seeded data.

Each guard was removed again in turn, and the tests named for it fail: 10
unit tests and 3 HTTP-level ones without the rule on characters, 4 without
the limit of 100 and 2 with it one shorter, 8 and 1 with `Date.parse` back,
6 and 1 with only the stricter notation of time, 3 with any offset
accepted, 1 without the copy.

**Left as it is.**

- A hand-typed `?booking=busy` (or refused, failed, unreachable) makes the
  application page say that an act did not go through when none was
  attempted. An address can say only that, by design; it can never claim
  that something was done. This was a note of the round before, and that
  entry did not account for it.
- A release time from before a place had a standard time (in Manila,
  before 1899) would be stored some seconds off if the API ran in that
  time zone: the database driver sends a time with an offset in whole
  minutes. The containers run in UTC, and the simulated service stamps the
  present.
- If removing the test's trigger itself failed, its function would be left
  behind. That takes a broken database connection.
- The page for an act refused for too many requests is checked by the walk
  and not by a unit test, as with the console's other pages.

**What this replaces in the entry before.** That entry gives two rules as
they stood at its time: a reference "with no control character", and a
release time "to the millisecond at most", which lending "stores exactly
as written". The rules above replace both: lending keeps a time to the
millisecond and drops what is finer. Its count of 138 scenarios is now 139.

**After this.** 595 unit tests and 543 HTTP-level tests in the API, 555 in
the console, lint, type-check and both builds, with every task running at
once. The change has 139 scenarios, and the specifications 397 in all.

**Limits of this evidence.** What these entries say the agents returned
("four approve, two reject", "eleven notes", "fourteen") rests on the
agents' own outputs, which are not in the repository; neither are the runs
in which guards were removed. A reviewer of the round before said as much.

---

## 2026-11-28 · Before the merge: one more look, and a fresh clone

**One more look.** Two agents on Sonnet that had written none of it read
the commit that answered the last review: one the code and its tests, one
the specification and the documents. Both approve, with no blocking
finding. One of them wrote 200,000 times at random in the accepted forms
and found each read as the instant it states, to the millisecond, and
never rounded up.

**Taken from their notes.** None of it changes what the system does. The
requirement names the two endings a release time may have, where it said
"in UTC", and its scenario tries a fraction of ten digits. A comment on the
order in which an answer's faults are reported, and two phrases of the
design note, now say what is so. Two cases are added to the tests: a
provider's name of exactly 100 characters on a release, and that fraction
of ten digits.

**Left as it is.** A reference may hold a space, at either end too:
"printable ASCII" includes it, so two references that differ only by a
space at the end would look alike on a screen. No simulated service writes
one, and refusing it would be one more change of behaviour after the last
review.

**A fresh clone.** The branch as pushed (commit d72dae1) was cloned from
GitHub into an empty folder, which then held nothing that git does not
track, and was started with the one documented command, `docker compose up
--build`, under another project name and database port. The four scripted
walks of the console were run against it, signed in as the seeded users:
booking 116 of 116 checks, application capture 45 of 45, the credit
decision 72 of 72, the referral review 71 of 71. The copy was then removed.

**After this.** 596 unit tests and 543 HTTP-level tests in the API, 555 in
the console, lint, type-check and both builds, with every task running at
once.

**Not verified.** No browser has shown any of this. That is the engineer's
QA, and task 4.5 of the change stays open for it. The fresh clone was of
the commit before this entry; the changes named under "Taken from their
notes" came after it, and are covered by the automated tests only.

---

## 2026-11-28 · After the merge: a test that failed once on main, and an audit against the brief

**What was noticed.** With booking merged, the list of CI runs on `main`
showed one that had failed earlier that day: the run that followed the
merge of the referral review. Three tests of the review answered 409 where 200 or
422 was expected. The pull request's own run of the same code had passed,
and so had every run since. Nobody had looked at the runs on `main`.

**The cause, found by reproducing it.** The HTTP-level tests gave every
simulated service a fifth of a second to answer, so that a test of a
timeout would be quick. A comment gave the reasoning: "a simulated timeout
never answers at all, so no test depends on how short this is". That was
wrong. Every other test depends on it being long enough. CI runs the lint,
the unit tests and both builds beside these tests. The likeliest account
is that an answer once came late: the application was then referred as
made without a service, and the recommendation the test went on to make
was refused, as it should be. The run's log shows the three refusals and
not which service was late, so this is inferred, from what reproduces it:
with the wait set to one millisecond, the same three tests fail in the
same way. Nothing else that was considered fits: a failure left armed by
another file would hit one test, a dependence on order would fail every
run, and a race needs requests at the same time, which these tests do not
send. The system did what it is specified to do. The tests' set-up was at
fault.

**The correction.** The tests now wait ten seconds for a service, so an
answer that comes is not taken for none. The seven requests that are meant
to time out shorten the wait to two seconds, for themselves only; in four
or five of them another service has to answer within those two seconds,
ten times what once proved too short.

**Two more of the same kind, found by timing every test.**

1. Five tests send four requests "at the same moment": a helper holds the
   application's row until all four are waiting for it. Each took seven
   seconds. The helper counted the sessions its own transaction blocks, and
   with a row lock that is one: the first waits for the transaction, and
   each later one for its place behind an earlier one. The count never
   reached four, so the helper always waited out its limit of five seconds.
   That was long enough for all four to be waiting, so the tests did test
   what they claim. But this log said twice that the helper waits until
   the database reports every request waiting for it (in the entries on
   the implementation of the referral review and of booking), and it did
   not. It now follows the queue. The five tests take a tenth of a
   second each, and still fail when what they guard is removed: two
   without booking's second look under the lock, one without the look in a
   submission, and two without the referral review's row lock.
2. A test of the simulators allowed 400 milliseconds for the work of a call
   that then never answers. It now waits for the work to show in the
   database, however long that takes.

**An audit against the brief.** Five agents on Sonnet that had written none
of the code each took a group of the brief's obligations and looked in the
merged build for what was missing: the behaviour in the API, and a test
that would fail without it. A gap marked as needing a fix would have gone
to a further agent to be challenged. None was. Of their 59 findings (a few
obligations were looked at by two auditors), 48 are "met", 11 "met in
part" and none "not met". What the 11 led to:

- **Role boundaries, cell by cell.** The tests proved each refusal that
  matters, but no test went through every route as every role. One does
  now: each row of the README's route table, called by each of the five
  users and with no session, 162 calls. The table's "Who" column is what is
  tested, so the document and the API cannot drift apart. Tried with a
  route opened to one role too many, one narrowed, and one left without a
  session: it fails in exactly the cells concerned (2, 2 and 4).
- **A replay could not be seen to say "no".** Every test of a replay
  expected a match. A unit test now changes each part of a result in turn,
  and an HTTP-level test replays a record altered behind the API and is
  told it does not match. With the comparison made to match always, 20 of
  the 22 unit cases and that test fail; the tests that existed before all
  still passed.
- **Read again.** A decided application is now read twice, and once more
  after signing in again, and is each time what submitting returned.
- **Saved together.** A booking's submission is now shown to store nothing
  when its history entry cannot be stored, as the check and the failure
  were already.
- **CI ran only what a change touched.** A pull request that changed one
  package skipped the other's tests. CI now runs everything on every
  change, and unit test results are never replayed from a cache.
- **The README** says what this release does not do, where the tests for
  each kind of thing are, and which ports have to be free. One row of its
  route table said "loan operations" where the supervisor may open an
  application too.
- **The console's header** would not fit a phone's width on one line and
  could make the page scroll sideways. Its parts now wrap. This is from
  reading the markup: no browser has shown it, before or after.

**Left as it is, for the engineer to decide.**

- The mark "simulated" on a decision record is written in the code, with a
  comment saying every adapter in this release is a simulator. A booking
  takes its mark from the provider's answer. A real credit bureau would
  need that one line changed.
- "Run the decision again" and arming a simulated failure act on one
  click. The first is refused by the API when it is not allowed, and a
  second press is ignored; the second is undone the same way and is
  announced on every page. Neither has a page asking "are you sure".
- The three confirmation pages have no unit test of their own; the
  scripted walks cover them.

**After this.** 618 unit tests and 709 HTTP-level tests in the API, 555 in
the console, lint, type-check and both builds, with every task running at
once. The HTTP-level tests took 79 seconds in the last run before these
changes and take about a minute after them, with 166 more tests; only the
seven tests of a timeout take longer than a third of a second.

**Limits of this evidence.** The auditors read the HTTP-level tests and did
not run them. Their findings rest on their own outputs, which are not in
the repository; neither are the runs in which guards were removed, nor
the log of the failed CI run. The header was changed without being seen.

**One more look, before this was merged.** Two agents on Sonnet read the
change: one the tests and their support, one the documents, CI and the
header. Both approve, with no blocking finding. From their notes: the
short wait went from one second to two; its helper now copes with two uses
at once; the removal of the review's row lock, which had not been tried
since the helper changed, was tried and recorded; and four sentences of
this entry that said more than the evidence shows were reworded, the one
about which service was late among them.

---

## 2026-11-28 · The engineer's first minutes of QA: no form with fields could be sent

**What the engineer found.** On the first step of the first journey, in a
browser: pressing **Save draft** did nothing. No error, no message.

**What was wrong.** Every form with fields (the application, the
recommendation, a decline, a return) checks what was typed before it is
sent: the submit is held back, react-hook-form checks it, and the form is
then asked to send itself again. A browser ignores that request while it is
still dispatching the first submit, and the check finished inside that
dispatch. So nothing was sent, and nothing was reported. With scripts off
the forms worked, because none of this runs.

**Why nothing had caught it.** Three things had exercised these forms, and
each was blind to it. The scripted walks send forms as a browser without
scripts does. The unit tests run in a simulated browser, which does not
apply the browser's rule. And the independent reviewers read the code,
which looks right. Every entry of this log said that no browser had been
used; this is what that limit was hiding. It was the engineer who found
it, in the first minutes.

**The correction.** The second submit is asked for from a timer, after the
first is over. The application form had its own copy of this code; it now
uses the one helper. A unit test puts the browser's rule in place by hand
and fails with the old timing. Confirmed in a real browser before and
after: nothing sent, then the draft saved.

**Browser tests of every flow, asked for by the engineer.** The engineer
asked for all flows to be automated in a visible browser. `qa/tests` now
holds 35 tests of the console, run at desktop and at phone size, with the
5 tests of the API's foundation: 75 in all. They sign in as each role;
capture, change and submit an application; take a loan approved
automatically to a booked loan with its exact amounts; take a referred loan
through an override that needs a reason, an approval within an authority
limit and booking, to a schedule whose last instalment differs; block an
approver above their authority, who escalates; decline and return as an
approver; refer when the bureau is down and decide when the decision is
run again; and fail a booking on a core banking timeout and on a
disbursement outage, each retried to one booked loan. All 75 pass in a
visible browser. At phone size the header wraps and no page scrolls
sideways, which had been changed without being seen.

**Corrected in the tests, not in the console.** Three of the new tests
expected the wrong thing on their first run (a capital letter, a sentence
that sits one element higher, a marker the sign-in page does not carry).
The seven tests of the start page had been failing since sign-in was built,
unnoticed while browser tests were paused: they opened the page without
signing in. They sign in now.

**An independent look, before merge.** Two agents on Sonnet, one on the
fix, one on the browser tests and the documents. The first approves. The
second rejects, on two statements that were false: this entry said four
tests of the start page were removed because the page no longer existed,
when there were seven and the page does exist; and three documents still
said browser QA was paused. Both are corrected. From its notes, tests that
could have passed on a broken console now cannot: choosing a demo user is
checked to fill in both fields; a replay is checked for the sentence that
says it matches; a confirmation page is checked to name the application and
say what the act does; whoever submitted a booking is checked not to reach
the check by its address; and a failure a test leaves armed is set back
before it is reported, so that it cannot fail the next test.

**A test that passed only when slowed down.** Run to be watched, each
action is slowed a little, and everything passed. Run at full speed by
`pnpm qa`, one test failed at both sizes: it pressed Save changes and left
the page before the save was done, because the notice it waited for was
already there from an earlier save. The console was right; the test now
waits for the change itself. It is the timing lesson of the entry before
this one again, in a new place, and the reason the report is written from
a run at full speed.

**Limits of this evidence.** The browser tests run against the stack on
the engineer's machine and leave their applications in its database. They
use one browser engine. The narrowest width tried is a phone's 412 pixels.

---

## 2026-11-28 to 29 · Edition 2.0: the plan, and its first part (change `add-borrower-journey`, pull request A)

**What the engineer asked for.** Looking at the PRD's first flow beside
the finished build, the engineer counted what it showed: of F1's twenty
steps, ten, two in part, eight not at all, and every missing one a step
where another system acts. The engineer decided to show the whole flow by
simulating those systems as processes of their own, to keep the finished
build running beside the result, and planned it with the agent one step at
a time before any code. The decisions are the engineer's: a second system
at its own addresses ("Fully separate 2.0 copy"), one command for
everything, a backup branch of 1.0 first; a borrower's app in plain HTML,
CSS and JavaScript with Maria Santos already signed in; "a loan
microservice" between it and lending; a customer profile microservice that
the income check also uses; a failure simulation on every simulated
service; a fraud check with no screen; one more screen for accepting and
signing, with no real document; a checklist worked out by the system; and
a dashboard that shows the savings account.

**What the agent advised against, and what was decided.** The engineer
first proposed 404 for an outage; the agent advised 503, with the reason,
and the engineer left the choice to it. The agent had proposed a separate
income service; the engineer corrected it: the profile service holds the
income. The agent had proposed leaving the balance out of the app; once
the engineer asked for a dashboard with the account, the agent reversed
its own advice, because a balance that does not move after a release looks
broken, and took on the exactly-once credit that this needs.

**The plan was rejected twice by an independent verifier.** An agent on
Sonnet, which did not write the plan, read it against the binding
decisions, the agent guide and every existing spec. First verdict: REJECT,
with 24 findings, 7 of them blocking. The most serious was true and
general: the plan added requirements for edition 2.0 and said existing
ones described edition 1.0, but several existing requirements were
plainly contradicted in 2.0 without the plan saying so. What changed:

- A status the plan had added between approval and acceptance was removed.
  An approved application now keeps its approved status while its offer
  awaits the borrower. That alone made six existing requirements true in
  both editions, and is less to build.
- Each remaining difference names the requirement it applies in place of:
  sessions on the app's routes, who may create an application, the order
  of a booking's refusals, the order of reason codes, three summaries.
- A quote from the core carries no key and no date; ADR-004 said every
  call to core banking does. ADR-005 now says how those rules read.
- What the app is told labels each simulated part as simulated.
- Two scenarios that could not be tested as written were rewritten.

Second verdict: REJECT, one blocker left (existing scenarios that submit
an approved application for booking). Third verdict: APPROVE, with one
note, closed. The plan is 68 requirements and 254 scenarios.

**A rule the agent wrote too strongly, and corrected.** ADR-005 first said
every earlier test "passes unedited". The first run showed why that is the
right aim and the wrong wording: one existing test compares an applicant's
whole answer, and failed because the core customer reference had been
added to it in both editions. The code was changed, not the test: new
fields are returned in edition 2.0 only. But two existing tests read the
README's route table, and the table has to hold the new routes. The rule
now says what was meant: a test of edition 1.0 is edited only to take in
something new, never to expect something else of edition 1.0. The same
aim changed two designs: the core's quote is a port of its own, so that
stand-ins written against the core banking port still compile; and the
moves of edition 2.0 are a second table, so that the existing test "an
approval goes only to booking" still says what edition 1.0 does.

**Produced in pull request A.** ADR-005 and the amended lines in ADR-002
and ADR-004. The edition switch, read by one class. The channel identity,
a service credential compared in constant time, not staff and with no
password. An application from the app, received by the rules of a staff
member's, under a safe-retry key. The channel on every application. What
the app is told, with nothing of the decision. One migration, additive.
Six plain-JavaScript packages with no runtime dependency outside the
workspace: a kit, a customer profile service, a fraud check, an
e-signature service, the loan microservice, and the borrower's page.
Eight more services in Docker Compose. The console's channel column and
edition mark.

**Verified.**

- API unit tests: 654 (was 618). API over HTTP: 978 (was 709): the channel
  (53), and the access matrix, which now calls every route as every caller
  in both editions, with the app as a seventh caller in 2.0 (379, was 163).
- Console: 565 (was 556).
- Outside packages: 141 (kit 19, customer profile 22, fraud check 11,
  e-signature 14, loan microservice 25, the page 50).
- Browser, edition 2.0: 15 tests at desktop and at phone size, against the
  containers. The 75 of edition 1.0 are unchanged.
- Three rules were broken on purpose, each caught by one test and put
  back: a taken safe-retry key not handled (the four-at-once test fails);
  the edition guard letting everything through (the edition 1.0 test
  fails); the credential compared by its beginning only (the test of a
  credential that differs in its last character fails).

**Found by running it in a browser, not before.** The first browser run
hung for ten minutes: the test pressed an amount's label, and the real
radio button lies unseen over it. That was the test's fault and was
corrected there. The second run found a fault in the page: a consent box
left unticked was sent as missing, not as "no", so lending answered that a
field was missing instead of saying which consent it needs. The page now
sends each consent as it stands.

**Limits of this evidence.** The borrower's sign-in is simulated and the
simulated services trust each other; both are stated in ADR-005 and the
README. The decision in edition 2.0 is still policy v1 at this commit:
the fraud and income checks are the next pull request. The file store of
a simulated service is safe for one process. The browser tests leave
their applications in the database of the second system.

---

## 2026-11-29 · Independent reviews of pull request A, and what they found

Two agents on Sonnet, neither of which wrote the code: one held the diff
against the spec, the other read the code. **Both rejected it.** Every
blocking finding was checked against the code before anything was changed.
All were true.

**Faults in the code, corrected.**

- **One customer's key returned another customer's application.** The
  safe-retry key was looked up alone. A request for Joel Reyes that carried
  the key of Maria Santos's application was answered with her application:
  its reference, amount and status. The agent's own test asserted exactly
  that, with a title that said "a repeat with other content". A key now
  belongs to one customer; used for another it is refused with 409 and a
  type of its own, and the refusal says nothing of the first application.
  Three tests: the refusal and that it holds none of her data; two
  customers sending one key at the same moment; and the old test, now for
  the same customer.
- **Keys such as `constructor` and `__proto__` gave wrong answers in the
  simulated services.** Credits and envelopes were kept in objects indexed
  by the caller's key. `state.credits["constructor"]` is a function, which
  is "found": the service answered 200 with nothing in it and credited
  nothing, on the path whose whole purpose is to credit exactly once. They
  are lists searched by value now. Tests for five such keys, as a key, as a
  route parameter, and across a restart.
- **The page took the focus from a keyboard every three seconds.** It
  redrew the whole screen on every refresh, so a button a person had tabbed
  to was destroyed under them, and a problem box was announced again each
  time. It redraws only when what it shows has changed. A browser test
  focuses a button, waits seven seconds and expects it still focused; with
  the old redraw put back, that test fails, and it passes again without.
- Smaller, from their notes: a refresh no longer starts while one is
  waiting for its answer; the bell's name says how many notifications are
  unseen; a state file that cannot be read stops the service with the
  file's name instead of a stack trace; a service name that is not one of
  the three is "not found", also when it spells `constructor`; the console
  names the borrower's app in a case history as "Borrower's app, not
  staff".

**Faults in what was written, corrected.**

- **A rule broader than the build.** AGENTS.md said new fields are
  returned in edition 2.0 only, while the spec has the health answer state
  its edition in both. Both reviewers found it. The spec is right: that
  field is how the two systems are told apart. The rule and ADR-005 R4 now
  name it as the one addition to edition 1.0.
- **The README described the finished change, not this pull request.** It
  drew lending calling the fraud check, and gave a command to make the
  fraud check fail, when nothing asks the fraud check yet. It now says
  what runs and what is still to come.
- **A scenario with no test.** "Maria Santos's dashboard before she
  applies" could not be tested in the browser, where earlier tests have
  already applied for her. The screens now have tests of their own, drawn
  in a simulated browser from given data: the first state, each status,
  and that text from a service is never read as markup.

**Not changed, with the reason.** The intake repeats the steps of a staff
member's create and submit rather than calling them, and shares only the
two rule functions: an application from the app is never a draft, so it
has no draft to submit. A reviewer noted that a later change to the staff
path will not reach it by itself. That is true, and is why both paths are
tested against the same refusals.

**A second look.** Each reviewer read the fixes. Both approve, with every
blocking finding closed and notes, of which these were taken up: the two
services that changed how they keep their state now read a file written
the old way, so a volume from the first build still works (a test writes
one and starts the service on it); the focus test waits for two refreshes
to have happened, instead of for seven seconds, so that it cannot pass on
a page that had stopped refreshing; two README sentences that spoke of the
finished change say what is here now. The test report is written again by
`pnpm qa` on the final commit.

**After the fixes.** API unit 654, API over HTTP 980, console 566, outside
packages 178 (kit 20, customer profile 32, fraud check 11, e-signature 23,
loan microservice 25, the page 67, with its screens), and 16 browser tests
of edition 2.0 at two sizes.

---

## 2026-11-29 · Policy version 2: the fraud check and the income check (pull request B)

**What was asked.** The engineer's decisions from the planning: the fraud
check is automated, with no screen, and answers "clear" for everyone; the
income check uses the customer profile service, not a service of its own;
a declared income more than 10% above the income on file refers, and a
mismatch refers and never declines; both are a new policy version that
only edition 2.0 uses.

**Produced.** `policy-v2.ts`, beside `policy-v1.ts`. Adapters to the fraud
check and the customer profile service that reach the real simulated
services over HTTP and turn what happened into what the decision already
understands: 503 is an outage, a deadline passed is a timeout, anything
else that cannot be used is an error. The decision service asks both in
edition 2.0, with the bureau and the screening service, and stores the
fraud check's answer and the income on file in the record's inputs. The
registry holds both versions in both editions and picks the current one by
edition.

**v1 is not edited, and how that is held.** v2 needs v1's rules in another
order, and v1 does not export them. Rather than add `export` to a file a
binding decision says is never edited once it has decided (ADR-003 R3), v2
stands on its own and writes the rules out again. Two copies can drift, so
a test compares them: 6,048 combinations (three ages, three lengths of
employment, four amounts and six debt ratios at their boundaries, seven
bureau files and four screening answers), each decided by both, with a
clear fraud answer and an income on file equal to the declared one. v2
must give v1's result but for the version and its two extra rules, which
must not be triggered, and the combinations must reach all three outcomes.
`git diff` shows no change to `policy-v1.ts` or to its tests.

**Tested against the real services, not stand-ins.** The HTTP-level tests
start the customer profile service and the fraud check as processes of
their own, as Docker Compose does, and arm their failures through their
own controls. So the adapter and the service are tested together. One
test starts a profile service on data in which a customer is missing, and
finds the application referred, not failed. A flag cannot be made by the
real fraud check, which never flags; that one case uses a stand-in for the
port, and the policy's own tests cover the rule.

**Verified.** API unit 683 (29 for policy v2). API over HTTP 1,001: 21 new,
and the channel's now run with the real services beside the API, since a
decision in edition 2.0 asks them. Console 568. Browser: four more tests
of edition 2.0, one of which reads the README, finds the command that sets
the fraud check to fail, runs it as written, and then sees the referral
and the decision run again in the console.

**Broken on purpose, each caught.** The 10% line itself counted as a
mismatch (two tests fail); a silent fraud check treated as clear (three);
a fraud flag declining (three); one of v1's numbers changed in v2 alone
(the comparison fails).

**Found by the tests.** With policy v2 in place, three tests of the first
pull request failed: they expected an automatic approval from an edition
2.0 system that had no fraud check or profile service to ask. That is the
rule working: a service that does not answer refers. Those tests now start
the real services.

**Limits of this evidence.** The fraud check never flags, so a flagged
referral is not something a reviewer can produce by hand. The income on
file equals lending's own applicant record in the seeds; the two would
differ in a real bank, and the test of a mismatch declares an income that
differs from both.

---

## 2026-11-29 · Independent reviews of pull request B: a test that proved less than it said

Two agents on Sonnet, neither of which wrote the code. Both read
`policy-v1.ts` against `policy-v2.ts` line by line and found them the same
but for the two new triggers and the four new codes. The code reviewer
approved; the spec reviewer **rejected**, for a sentence that was false.

**What was false.** The plan, the tasks and this log said the comparison
test ran "every knockout, band and trigger of v1 at its boundaries". It
did not. Its 6,048 combinations used the bureau scores 748, 705, 640 and
500, so the floor at 660 was never reached and the others were probed from
well above; debt at 0, 15%, 40% and 50% of income, so the lines at 20% and
30% were never reached; the ages 20, 31 and 66, never 21 or 65. Both
reviewers showed the same thing independently: a threshold moved in v2
alone would have passed. Since v2 is a copy of v1 by decision, the test
that holds the copy to the original is the control that matters, and it
was weaker than the agent had said. The entry above this one repeats the
claim and is left as it was written; this entry corrects it.

**What it is now.** Two tests. One requires every number of v1 to be in
v2, equal. The other runs 73,920 combinations through both, with values
on each of v1's lines and one step to each side: the ages 21 and 65; debt
at 20%, 30%, 40% and 50%; the bureau scores 620, 660, 700 and 740; the
automatic approval limit; the ten-year cap on years with the employer. It
also requires that the combinations reach every outcome, all five grades
and every line of points the scorecard has, so that it cannot quietly stop
covering something. Four changes were then made to v2 on purpose, each of
a kind the old test would have missed, and each is caught: a debt band
moved from 30 to 31 (both tests fail); "below" read as "at or below" with
the numbers untouched; a bureau floor read as "above"; the maximum age
read as "below 65".

**A fault the new tests found.** A reviewer noted that an answer from a
service that is not well formed had no test at the adapter. Writing those
tests showed one adapter behaviour that was wrong: when a service stayed
silent until the deadline, the adapter reported an outage, not a timeout.
It told the deadline's error by asking whether it was an `Error`, and that
answer depends on where the error was made. No earlier test saw it,
because the decision's own timer, set to the same wait, usually reports
the timeout first. The adapter now tells the error by its name alone, and
so does the loan microservice.

**Also from their notes.** An answer from a service that sends the request
elsewhere is not followed. A service address may end in a slash. The test
helper that starts the real services leaves no process and no directory
behind when one fails to start, and a service that ignores a request to
stop is stopped after three seconds. The registry has tests of its own for
each edition. The README's table of tests names the new ones.

**A fault in how the agent ran its own tests.** The first gate on this
branch failed 950 tests. The cause was not in the branch: the agent was
building the next pull request in a second working copy, and both copies
used one test database; the second copy's migration added a table there
that this branch's tests do not know how to empty. The second copy now has
a test database of its own. Nothing was merged on the strength of the
failed run, and the gate was run again from a clean database.

**After the fixes.** API unit 717. API over HTTP 1,001.

---

## 2026-11-29 · Offer, signature and pre-booking checklist (pull request C)

**What was asked.** The engineer's decisions from the planning: step 5 is
"another screen wherein maria has already pre-filled all the necessary
forms/fields", with no real attached document ("we can fake that"); the
checklist "should be worked out by the system" and is "part of the flow
when maria did step 5", with the four lines the agent proposed. Then, on
29 November, away from the keyboard: finish the code of edition 2.0, and
run the browser tests in a visible browser, look at the screens and fix
what is wrong.

**Produced.** An `offers` module in the lending API. After any approval
in edition 2.0 (by the policy at submission, by a decision run again, by
an approver) lending prepares an offer: the cost from the simulated core
(a quote, which opens no account), the receiving account from the
customer profile service, an agreement at the e-signature service. The
application keeps its approved status while the offer awaits the borrower.
The borrower's page has an offer screen with nothing to type; the loan
microservice has the e-signature service record the signature and then
tells lending. Lending asks the e-signature service itself before it
records anything, and takes nobody's word for a signature (ADR-005 R9).
Four checklist lines are worked out from lending's own records; when all
are met the application is `READY_FOR_BOOKING`, and only then can a
booking be submitted. The console shows the offer, Documents and the
checklist, and offers "Prepare the offer" when the API says it may.

**An offer that could not be prepared.** Any of the three services can
fail while an approval is being made. The approval is never undone for
it: the application stays approved, its history says which service did
not answer, and loan operations ask for the offer again. A lost answer
from the e-signature service is safe, because the envelope is prepared
under one key for the application.

**Verified.** API unit 787. API over HTTP 1,113, of which 86 are the
offer's own, run against the real e-signature and customer profile
services as processes of their own. Console 595. The page 82 and its
loan microservice 34. Browser: 129 runs in all; six tests are the offer's,
each run at desktop and at phone size (Maria Santos's offer, her signature and the
console following it; Joel Reyes told without reloading when Rina Aquino
approves, and his counter-offer; the dashboard following a signature made
elsewhere; signing again after an e-signature outage; Marco Bautista
preparing an offer an outage left unprepared; a second press explained).

**What the visible browser showed, and what was changed.** The tests were
run headed at desktop and at phone size, and full-page pictures of every
screen of the journey were taken and read.
- The pop-up news lay at the bottom of the page and covered "Accept and
  sign" for six seconds. It now lies over the top of the screen, under the
  header, and a browser test measures that it clears the button.
- The console's decision card said the decision was made from the bureau
  and the screening service, in edition 2.0 too, where the fraud check and
  the customer profile service are also asked. It now names all four for a
  decision that asked them, and reads as before in edition 1.0.
- Maria Santos's application is approved and offered at once, so she is
  told twice, not once. The scenario said once; it now uses Joel Reyes,
  whose application is referred, and a second scenario states the two.

**Faults in the tests themselves, found by running them.**
- Loan operations reach an application through Bookings, not through the
  applications list; the first run of three tests failed on the agent's
  own helper.
- A test searched a whole answer for the score "612", and a random id can
  hold those digits: about one run in a hundred failed. It failed once,
  was traced, and now leaves the id out.
- Browser tests counted an applicant's rows in a list that shows the
  newest 200 of all. After a day of runs the edition 2.0 database held
  more, and the count stopped rising. They now compare the newest
  references, which hold in a system of any age.

**Limits of this evidence.** An offer cannot be declined, withdrawn or
changed, and does not expire. A document is a record at the simulated
e-signature service: no file, template or certificate. The borrower's
sign-in is a list to choose from, so the loan microservice signs as
whichever customer the page names; lending still accepts only what the
e-signature service says that customer signed.

---

## 2026-11-29 · Independent reviews of pull request C

Two agents on Sonnet, neither of which wrote the code.

**Code review: approve, no blocker.** It read the offer service, its
rules, the migration, the adapter, the loan microservice and the booking
changes in full, and looked for any path that records a signature on a
caller's word; it found none. Its notes, none acted on in code: the loan
microservice trusts the customer the page names (stated in ADR-005's
limitations); the borrower's view carries the whole account reference
though the page shows four characters; an envelope said to be signed with
no signer is refused as not signed (422) where "unusable" (503) could be
argued.

**Spec review: reject, then approve.** One blocker: the scenario "A quote
equals the account later opened" had no test, though the task that names
it was ticked. The code was right, since the quote and the account come
from one function, but nothing asserted it. A test now quotes a loan,
opens an account on the same terms and compares the interest, the total
and every instalment. Its notes, acted on: "No route sets a line" asserted
only the status, and writing the rest showed the scenario itself was
wrong, naming `/problems/not-found` where an address no route answers has
always been answered with `about:blank`; the scenario was corrected, not
the API, because edition 1.0 may not change. The edition 1.0 test now
asserts that two more fields are absent. The README says who is told why
there is no offer. The browser test of the offer goes on to book the loan
in the console of edition 2.0.

**After the fixes.** `pnpm qa` at `a7d3622`: 2,826 of 2,826 passed. Both
reviewers approve on second look.

---

## 2026-11-29 · Release to the borrower's account, and both flows whole (pull request D)

**What was asked.** The engineer's decision for step 7 of the planning:
"we need to add a dashboard to our borrower account like how other banking
apps have dashboard wherein they show the savings account", with a
starting balance, for Joel Reyes too; and that the borrower's page is
there "for our demo to be easily understandable", not as a product.

**Produced.** In edition 2.0 a booking carries the receiving account of
the offer the borrower signed, and the database refuses a change to it.
The simulated disbursement service credits that account at the customer
profile service, as "Loan proceeds", and only then records the release;
both steps are keyed with the booking's one key. Lending checks two more
things before it stores a loan: that the account the core opened costs
what the borrower signed, before any funds are asked for; and that the
release names the account it asked for. The case history and the console
name the account by its last four characters. The borrower's view carries
the loan, and the page shows My loan, the balance, the "Loan proceeds"
line and a notification of the release.

**Exactly once, and how it is shown.** A booking can fail before the
credit, after it, or with the credit made and its answer lost. Each case
has a test against the real customer profile service running as a process
of its own, and in each the account is credited once in all: an outage at
the credit leaves the balance where it was and the retry credits; a
timeout credits and loses the answer, so the booking fails with the money
already in the account, and the retry adds nothing; a timeout at the
disbursement service the same. Two checks sent at the same moment credit
once. The last of these is also a browser test: the booking fails in the
console, the balance has already risen, the retry books the loan, and the
account's newest transaction is the one the failed attempt made.

**Edition 1.0.** A booking, a release and a disbursement of edition 1.0
carry no receiving account, their answers have no such field, and the
simulated disbursement service calls no other service: a test sets the
customer profile service to fail, books a loan in an edition 1.0 API, and
finds the failure still set. The guard on the bookings table keeps its
old refusal, word for word, and gains one.

**Both flows whole, in a visible browser.** `qa/tests/journey.v2.spec.ts`
takes F1 and F2 from the borrower's screen to the borrower's balance, with
the borrower's page in one tab and the console in another: Maria Santos
applies, signs, is booked by Marco Bautista and Ella Reyes, and her page
says by itself, without being reloaded, that ₱150,000.00 was released;
Joel Reyes is referred, recommended at ₱120,000 over 36 months by Paolo
Tan, approved by Rina Aquino, signs his counter-offer, and ₱120,000.00
reaches his account. The balances are compared with what the customer
profile service held before, so the tests hold in a system that has been
used; in one as first started they are ₱192,350.75 and ₱128,120.40.

**Verified.** `pnpm qa` at `5e90377`: 2,888 of 2,888 passed. API unit
802. API over HTTP 1,139, of which 22 are the release's own, run against
the real customer profile service. Console 598. The page 90 and its loan
microservice 36. Browser: 137 runs; the four tests of the whole journey
run at desktop and at phone size. Before that, every test of edition 2.0
was run in a visible browser against this build: 62 of 62.

**Limits of this evidence.** The file each outside service keeps its state
in is safe for one process for each service, which is what runs. A crash
between the credit and the record of the release is repaired by the
retry, which repeats both with the same key; that crash itself is not
simulated by a test. The first due date in the browser test is whatever
the core's schedule gives for the day the test runs, read from lending,
not a fixed date.

---

## 2026-11-29 · Independent reviews of pull request D, and the change archived

Two agents on Sonnet, neither of which wrote the code. Both approved on
first reading, with no blocker, and again after the follow-up commit.

**Code review.** It walked each point at which a booking can fail (before
the credit, credit made and answer lost, release recorded and answer
lost, lending's own transaction failing after both, two checks at once, a
retry by another user) and found no sequence that credits twice or stores
a loan with no credit. One note was acted on: an edition 2.0 booking that
names no receiving account would have been completed with no funds sent.
Edition 2.0 cannot make such a booking, but an edition 1.0 API on the same
database can. The attempt now stops before any service is asked, and a
test makes that booking exactly so and finds nothing asked, stored or
credited. Left as they are: the simulated credit route does not compare a
repeated key's request with its first; a credit that completes after the
caller gave up shows as a failed booking until it is retried.

**Spec review.** Every scenario of tasks 7.1 to 7.6 was found implemented
and tested. Two ticked tasks did not meet their own wording, and now do:
the migrations test undoes this change's three migrations one at a time
with an edition 1.0 loan booked, asserts what is gone and that the guard
on bookings is the original, applies them again and repeats on an empty
database; and a test of the helper that starts the outside services reads
each one's health and finds nothing listening once they are stopped. It
judged the browser tests' relative balances acceptable, since the absolute
figures are asserted where the clock and the state are fixed.

**Archived.** `add-borrower-journey` is in
`openspec/changes/archive/2026-11-29-add-borrower-journey/`. The archive
added 68 requirements to the main specs across nine capabilities, five of
them new; the agent wrote the purpose of each new spec, pointed the tests'
references at the main specs, and validated all twelve. No existing
requirement was rewritten: where edition 2.0 differs, an added requirement
says which one it applies in place of.

**What is simulated, for whoever reads this last.** Everything outside
lending in edition 2.0: the borrower's app (a web page, with a list to
choose a customer from where a sign-in would be), its loan microservice,
the customer profile service and its balances, the fraud check, the
e-signature service and its signatures. None calls a real provider, and
no file stands behind a document.

---

## 2026-11-29 · The console follows lending without being reloaded: a fix the engineer asked to be a real one

**What was asked.** The engineer, running F1 by hand in edition 2.0, had
the Bookings page open as Marco Bautista while Maria Santos applied in the
borrower's app: "I needed to manualy reload the page in order for it to
show here in bookings. Why?" The agent explained that a console page reads
lending once, when it is loaded, and offered to have the lists ask again
every few seconds. The engineer refused: "I don't think refreshing every
seconds is the correct fix, feels like a bandaid fix, i need a real fix".

**What the agent had offered, and why it was the wrong offer.** A timer
asks whether or not anything happened, shows a change late by up to its
period, and loads the API for nothing. It hides the gap between lending
and the screen without closing it. The engineer saw that at once, and the
agent should not have led with it.

**Produced** (change `add-live-console-updates`, edition 2.0 only).
- Lending announces a change where it records it. Every state change
  already writes its case-history entry in its own transaction; in
  edition 2.0 that transaction also issues a PostgreSQL `NOTIFY`. The
  database delivers a notification when its transaction commits and
  discards it otherwise, so a change that is rolled back announces
  nothing and none commits unannounced. An event raised in the API's own
  memory could promise neither.
- One connection of the API's own listens on the channel and passes each
  announcement to `GET /api/changes`, a stream of server-sent events for
  signed-in staff. An event says that something changed and nothing about
  what, so every staff role may listen and none learns of an application
  it may not open.
- The console's server relays the stream, so the browser holds no token.
  A list or an application's page reads its data again when told; a page
  with a form being filled in is left alone, and the reading it missed is
  made once the form is gone.
- No schema change and no new run-time dependency. ADR-005 R2, which
  lists everything the edition switch decides, is amended.

**Verified.** `pnpm qa` at `38bb278`: 3,011 of 3,011 passed. API unit
811. API over HTTP 1,170, of which 18 are the stream's own, against a
real PostgreSQL. Console 669, 71 of them new. Browser: 149 runs; the five
tests of the live updates run at desktop and at phone size, and one more
shows that the console of edition 1.0 asks for no stream. In a visible
browser first: with Marco Bautista's Bookings list open, Maria Santos's
application appeared as she applied in another tab, and her application's
page moved to "Ready for booking" as she signed, with nothing pressed.

**What the tests are made to show.** That a rolled-back change announces
nothing is tested with a notification that was really issued: an
acceptance writes two history entries, the test lets the first through
(so its `NOTIFY` is queued) and refuses the second, and a connection of
the test's own, listening throughout, hears nothing until the acceptance
is sent again and commits. The first version of that test refused the
first entry, which proves only that a failed change says nothing; the
independent verifier of the plan pointed that out before any code was
written. That the listener recovers is tested by having the database end
its connection. That nothing is asked on a timer is tested by an hour of
simulated time in which the page is read zero times.

**Found on the way.**
- The relay answered a visitor with no session cookie with a redirect,
  not the 401 the plan's scenario said: the console's own proxy sends
  such a visitor to sign in before any route runs. The scenario was
  corrected to what happens, and a second one added for a cookie the API
  no longer accepts, which is the 401.
- The component's own tests found two faults in it: it opened a new
  stream whenever its page re-rendered with a new router object, and it
  did not read the page again after a stream that could not be opened at
  first. Both are fixed, and both tests stay.
- The agent's formatter run reformatted twenty unrelated files of the
  console; they were put back before the commit.
- The first full pass failed one test of 3,011, and not a new one. A
  browser test from the first pull request of edition 2.0 showed that the
  two systems share no application by looking for the application's
  reference in the other system. Each system numbers its applications
  from APP-000001, so a reference says nothing across the two. The test
  had passed while edition 2.0's numbers happened to lie outside the
  newest 200 that edition 1.0 lists, and failed once edition 2.0 had been
  started clean for the engineer's own run of F1. A reviewer on a fresh
  clone, where both systems count from one, could have met the same
  failure. It now asks edition 1.0 for the application by its id.

**Independent checks.** The plan was verified before any code (approve,
with seven notes, all taken). A spec review and a code review, each by an
agent on Sonnet that did not write the code: both approve, with no
blocker, on first reading and again after the follow-up. From the code
review, acted on: an open stream kept the API from stopping until its
five minutes were up, and now ends when the application closes; the
listening connection had no time limit on being made and no keep-alive;
a reading skipped for a form was dropped, not owed. Left as they are, on
purpose: no limit on how many streams one user may hold open, and the
component trying again every thirty seconds after a refusal.

**Limits of this evidence.** One API process is what runs and what was
tested; with more, each would listen and each be told, which is why the
announcement is made in the database, but that was not run. The
borrower's page is another program and still asks its own backend every
three seconds, as its spec says. The Simulation page's notice of an armed
failure is not pushed. A stream's end after five minutes and the
browser's reopening of it are tested with a stand-in for the browser's
`EventSource`, and with a 300-millisecond stream at the API, not by
waiting five minutes in a browser.

---

## 2026-11-29 · Every user flow tested in a visible browser, then by QA, with the engineer away

**What was asked.** The engineer, going away from the keyboard: start the
`qa` job on GitHub once; make the QA pass faster by running the two
editions' browser tests side by side; "cover the other USER FLOWS.
automate test all of them and don't use headless so that you can really
see if there are bugs. Then let QA test them also and find bugs to fix";
and "please decide on things that are needed to accommodate our
challenge, giving you full access to the github and decision making here.
I expect when I come back later that all I have to do is manually test
all the USER FLOWS and expect few or no bugs at all."

**Decisions the agent took under that delegation, each the engineer's to
undo.**
1. *Which flows.* The PRD has eight. This build shows F1 and F2 whole and
   the application-to-booking part of F3 and F6. The agent did not build
   F4, F5, F7 or F8, or the roles F3 and F6 would add (a branch officer, a
   compliance officer): the brief scores a narrow slice done correctly and
   gives nothing for breadth, the plan deferred them on that ground, and
   each would be code the engineer has to defend without the AI tool.
   `docs/manual-test-guide.md` says, flow by flow, what is shown and what
   is deferred.
2. *Edition 1.0.* ADR-005 R4 said edition 1.0 does not change. QA found
   faults in the console both editions share. The agent amended R4: a
   fault of edition 1.0 is corrected in both editions and recorded; what
   the rule forbids is edition 2.0 altering edition 1.0. `backup/1.0` is
   untouched.
3. *A failure belongs to a step.* See below; ADR-005 R7 amended.

**The `qa` job on GitHub, run for the first time.** On a clean machine the
static checks, every unit and HTTP-level test and 147 of 149 browser runs
passed. The two that failed were one test at two sizes, and the fault was
real: it pressed "Prepare the offer" on a page left open while another
user prepared the offer, and since the console began to follow lending
that page shows the offer by itself and has no such button. On the
engineer's machine the test happened to press first; on GitHub's slower
one the page won. The product was right and the test's premise was stale.
Its page is now one that has not heard of the change, and a new test
shows the page that has.

**The QA pass, faster.** Edition 1.0 and edition 2.0 are separate systems
with a database each, so their browser tests now run at the same time, as
two runs with their own result files; inside each, tests still run one at
a time. Measured on this machine before the new tests below were written:
5 minutes 17 seconds, against 9 minutes 20 one after the other. With the
new tests the two runs take 4 minutes 10 and 8 minutes 57 side by side,
so the browser tests end after 8 minutes 57; one after the other they
were not timed again. Edition 2.0's run is now the longer by far, and is
what a further saving would have to divide. On GitHub the `qa` job keeps
them one after the other: its machine has two processors.

**A fault that showed only with two things running at once.** In that
first side-by-side run a test set the customer profile service to lose
the answer to its next call, for the credit of a loan's funds, and the
booking then succeeded. A borrower's page was open in the engineer's own
browser, refreshing every three seconds through the same service, and its
refresh had taken the failure. A failure is set for a step, and a screen
refreshing itself is not one. A read made only to show a screen is now
marked by its caller, and a simulated service answers it without using
its setting up.

**The other flows, in a visible browser.** Nine new tests of the staff
console in edition 2.0, at desktop and at phone size: the PRD's F3 as far
as this build takes it (a staff-assisted application with a declared
income above the income on file, referred, recommended, stopped at Ben
Castro's ₱250,000 authority, escalated, approved by Rina Aquino, signed
in the app, booked and released); an approver's decline, and the borrower
told only "Not approved"; a return to the loan officer; an amount above
the automatic limit and its counter-offer; the credit bureau and the
customer profile service down at the decision; core banking and the
disbursement service failing at the booking, each with its retry; and
F6's automatic decline. All nine passed on their first run: these flows
worked, and had no browser test.

**Then QA.** Two agents on Sonnet that did not write the code, one for
each edition so that neither could disturb the other, each told to find
faults and not to fix them: to walk the README's flows as a first-time
user, look at full-page pictures of every screen at two sizes, try
awkward sequences (a button pressed twice, Back after a confirmation, two
tabs, an action page opened by its address in the wrong state or role),
bad input, and every failure switch. Neither found a wrong result, a rule
the API did not enforce, data shown to the wrong person, or a flow that
could not be completed. In edition 1.0 the money reconciled to the
centavo for ten pairs of amount and tenor checked by the agent's own
arithmetic, and Ben Castro's authority held exactly at ₱250,000.00
against ₱250,000.01. Between them they reported eleven things.

**Corrected.**
- An offer could be left with no way to open it: the borrower's dashboard
  showed the newest application only. Earlier offers that still wait are
  now listed under it.
- The dashboard read "Released" beside the amount asked for, not the
  amount released. It now shows the offer's terms, and what was asked for
  when they differ.
- An income of zero, and a recommendation of zero, were refused in the
  API's field names. The console says each in words at its field.
- A table wider than a phone scrolled inside its box with nothing to say
  so; a schedule's instalment column was out of sight. Each such table
  now says that it scrolls.
- A message from the server stayed above a form after the browser had
  found a different fault in what was typed next.
- A booked loan's terms were headed "To be booked".

**Left as they are, with the reason.**
- The simulated core's account numbers skip one after a retried booking:
  the repeated request takes a number from the sequence and then finds
  the account already there. No account is opened twice; the gap is in
  the numbering only.
- The borrower's page and the console write dates differently ("29 Nov
  2026" and "Nov 29, 2026"): they stand for two different programs.
- The page shows "Sending…" for eighteen seconds when its own backend is
  set to time out: that is how long it waits, by design, so that a slow
  answer is reported by the service that knows what happened.
- An action page opened by its address in the wrong state leads back to
  the application without a message.

**Verified.** `pnpm qa` at `c597538`: 3,078 of 3,078 passed. API unit
811. API over HTTP 1,170. Console 679. The outside services, the loan
microservice and the borrower's page 237. In a browser 181: edition 1.0
81 and edition 2.0 100, each test at desktop and at phone size, the two
editions side by side. The whole pass took 11 minutes 41 seconds.

**Independent checks.** A spec review and a code review, each by an agent
on Sonnet that did not write the code: both approve, with no blocker.
Their notes were acted on in a follow-up commit, which the full pass
above covers and which neither reviewer was asked to read again: a test
of the scroll hint that could pass without looking, a comment in the QA
runner that overstated how far the two browser runs are apart, the `qa`
job on GitHub kept to one run after the other with 40 minutes allowed, a
server's message that came back once the field errors cleared, and a test
that a recommendation of zero sends nothing.

**Limits of this evidence.** Exploratory testing finds what it happens to
try: the two agents listed what they did not reach (the phone view of a
few pages, a reload in the middle of a booking, the fraud check's
switch), and those are covered only by the scripted tests. The agents ran
against a system already holding other tests' data, not a fresh one. The
decisions listed at the top were taken without the engineer and wait for
their review.

## 2026-11-29 · The console of edition 2.0 made to look like the prototype

**What was asked.** The engineer, about to test the flows by hand: "Have
you taken a look at 'WhiteBank Lending Prototype'? I want our
http://localhost:4000/ to have same UI". Then, with a picture of the
prototype's Booking screen as Marco Bautista: "I need our UI to be like
this, this is what is expected when Marco Bautista is logged in", and the
question whether the official documents say otherwise. And, agreeing a
scope: "all the flows that we have are already here, it's just that for
our demo we need it to be more easily understandable for the judges".

**What the agent had to admit.** At planning time the prototype was read
for what it holds (the product, the people, the rules, the numbers), not
for how it looks: the first evidence entry says its first 700 lines were
read directly and the rest through two sub-agents' reports. The console was
then built on the component library's defaults. So the honest answer to
"have you taken a look" was: not at its design, until now. The agent
rendered the prototype in a browser, took pictures of the screens this
build has, and compared them with pictures of the console.

**What the documents say, as the agent reported it.** The Program
Mechanics, twice: "The prototype is for reference only: use it to
understand the intended screens and flows, but build your own MVP." Its
reminder: "visual polish ... [has] no independent score." The PRD: "Each
role lands on the screen it uses most and sees only its navigation groups",
loan operations landing on Booking with My work and Closing and booking.
So following the prototype is not required and earns nothing by itself,
and it is the stated intent. The engineer decided to follow it.

**Produced** (change `match-prototype-look`, edition 2.0 only).
- A frame: a dark sidebar with the role's links in groups, a top bar with
  where the page is, "Simulated services", "Edition 2.0", who is signed in
  and the way out. On a phone the sidebar opens from a button.
- The prototype's palette and type, in a stylesheet written here. Every
  rule is inside one block scoped to an attribute only edition 2.0's frame
  carries, so the same console shows edition 1.0 as it was. The type is
  installed with the console; no page asks another site for anything.
- Bookings laid out as the prototype's Booking screen: counts, "Ready to
  book" and "Waiting for checker" as lists of their own, and beside them
  the pre-booking checklist of one application with the act the API
  allows the signed-in user. The act still opens its confirmation page.
- Views of a role's own list (Work queue, Documents and signing,
  Disbursements, Booking exceptions): the same list, filtered by status.
- An application's page: a row of seven stages, and two columns.
- ADR-005 R2, which lists everything the editions differ in, amended.

**What was left out, and why.** The prototype's sidebar for loan
operations also has SLA watch, Collateral register and Deposit holds; its
top bar has search, notifications, a role switcher and a tenant; its
Booking screen has "Booked today, bank-wide 1,126" and "Median approval to
cash 3.1 h". None of that is built, and the Mechanics asks that incomplete
functionality be identified, so nothing is drawn for it: no link that
leads nowhere and no figure this build does not hold. The counts shown are
counts of the rows on the page. The agent told the engineer this before
building and offered to show them greyed out instead; the engineer did not
ask for that.

**What the look must not do, and how that is tested.** It decides
nothing: a view, a count and a stage are read from what the API returned
(ADR-002 R4), and the panel's acts are the API's for that user. A unit
test offers the maker of a booking no act and a supervisor "Check and
book" from the same row; a browser test does the same as Marco Bautista
and Ella Reyes. A unit test reads the stylesheet and fails on any rule
outside its one block, on any address of another site, and on any reach
to the document's root. Browser tests at the console of edition 1.0 find
no sidebar, counts, stages or font of edition 2.0.

**Found on the way.**
- The framework warned that moving between pages would not show a
  placeholder at once: the frame is now chosen after the API's health
  answer, so a placeholder inside it cannot be known ahead of that
  answer. Each page now carries its own.
- A phone page was wider than its screen. No element was: a label hidden
  for screen readers inside a scrolling table was positioned against the
  page. The agent measured every element's edge to find it, and named the
  column with an attribute instead.
- The agent's plan said an application's reference would be set in the
  monospaced face. A browser test showed the large heading was not; the
  references in lists were. The test now checks the list, which is what
  the prototype does, and the rule that did nothing was removed.

**Independent checks.** The plan was verified before the pages were
built: rejected at first (things the agent meant to build had no written
requirement: the counts on two lists, the sign-in page, which statuses
belong to each view), approved once they did. A spec review and a code
review, each by an agent on Sonnet that did not write the code, both asked
for changes and both now approve, with no open blocker.
- From the spec review: the Disbursements link showed no count though the
  requirement says every view's link does, and the Approvals counts did
  not say what they count. Both corrected, each with a test. In a view
  the counts now say they are of the whole list.
- From the code review: where the keyboard is was shown by a faint
  shadow, which a forced colour scheme does not draw; it is now a solid
  outline. A stage's state is in words as well as colour, Escape closes
  the sidebar, and a list that cannot be read costs the sidebar its
  numbers and not the frame.
- The code review's second look found a fault in one of those fixes. The
  count was attached to its link as a description by an id with spaces in
  it, which names nothing, so a screen reader would have read no count.
  The agent's test had passed because it looked the id up in a way a
  browser does not. The id is now made from the link's address, and the
  test checks it as a browser would.
- Not changed, on purpose: both frames wait for the API's health answer
  (a placeholder that drew edition 1.0's header would flash the wrong
  frame in edition 2.0); and a declined application's stopped stage is
  worked out from its latest decision, as the requirement says.

**Verified.** `pnpm qa` at `2cbf379`: 3,262 of 3,262 passed. API unit
811. API over HTTP 1,170. Console 827, of which 148 are new. The outside
services, the loan microservice and the borrower's page 237. In a browser
217: edition 1.0 87 and edition 2.0 130, each test at desktop and at phone
size; 36 of them are new, and the 181 written before pass with one helper
changed to take the first of several tables. The pass took 16 minutes 55
seconds against 11 minutes 41 before. The new browser tests account for
about two and a half minutes of that; the rest is not explained. Pages
load in the same time in both editions (about 0.35 seconds each, measured
in a browser), so it is not the new frame alone. The `qa` job on GitHub
is given 60 minutes where it had 40.

**Limits of this evidence.** "Looks like the prototype" was judged by the
agent looking at pictures side by side, and by one test of computed
colours and type; nobody else has compared them yet. The pages hold other
content than the prototype's, so it is the same design and not the same
screens. A count beside a link is of the newest 200 rows at most, and is
refreshed when the page is, or when lending changes, not on every click.
The frame waits for the API's health answer, so a slow API delays the
first paint of both consoles; that was not measured.

## 2026-11-29 · Apply waits for the three consents: a fault the engineer found by hand

**What was asked.** The engineer, walking F1 by hand in the borrower's
page, with a picture of the Apply screen: "I found a bug 'Apply' button
is enabled even tho the borrower hasn't agreed with the 3 consents".

**What the agent answered first.** That it was built so on purpose. The
page holds no lending rule (ADR-005 R9): it sent the application with
each consent as it stood, lending refused it with status 422, and the
page showed lending's sentence. No application was made, and a browser
test proved exactly that. And that the engineer was right all the same: a
person sees a button that can be pressed over three empty boxes and reads
a fault, and so will a judge. A design that needs explaining at a
demonstration is the wrong design for one.

**Produced** (change `apply-waits-for-consents`). Apply is disabled until
an amount, a tenor and the three consents are chosen, and the screen says
what it is waiting for ("To apply, tick the remaining consent."), as the
button's description too. Ticking a consent updates the button in place
and does not draw the screen again, so the box keeps the keyboard. What
the page sends is unchanged. Not offering a button is a courtesy, as it
is in the staff console (ADR-002 R4); the rule is still lending's, and is
still tested where it lives: the API refuses a missing consent, and the
loan microservice relays that refusal.

**What was lost, said plainly.** The refusal for a missing consent can no
longer be shown from the page. The browser test that showed it is
replaced by one that shows Apply cannot be pressed and that nothing is
made.

**Verified.** The page's unit tests: 113 of 113, of which 13 are new. The
new browser test at desktop and at phone size, against the rebuilt
container. The engineer was testing by hand on the local stack, so the
full pass was not run there, where it would have filled their system with
test applications: the `qa` job on GitHub was started for the branch
instead, and its result is on the pull request. So
`docs/qa/automation-test-report.md` still describes the commit before
this change, until the next local pass.

**Independent checks.** The plan was verified before the code (approve).
A code review by an agent that did not write the code: approve, with no
blocker; it confirmed that the button cannot get out of step with what is
chosen and that nothing new is sent. A spec review by another: every
scenario has a test that can fail, and one blocker, which was the
agent's: the task for this entry was ticked before the entry was in the
repository. It is now.

**Limits of this evidence.** The page now asks for three consents because
it draws three; if lending came to need fewer, the page would ask for
more than lending does.

## 2026-11-29 · F2's missing steps: bank statements asked for, given and analysed

**What was asked.** The engineer, reading the PRD's picture of flow F2
beside the steps the agent had given: "Why does it say on F2 it starts on
'whitebank lending' ... but your steps for F2 is to make joel apply on the
mobile app?" Then, asked which of F2's boxes were not built: "box 3 and 4
needs to be triggered by joel on the mobile app then box 5 will be coming
from an api from customer profile which is automatic and should be shown
on box 6", and, correcting the plan: "Box 3 should be paolo's manual
trigger once he reads joel's case (after box 2)". Offered a shorter
version and a longer one: "Do the long one. Go!"

**What the agent had to admit.** F2 has ten boxes and this build had
skipped three: the loan officer asks for three months of bank statements
(03), the borrower gives them (04), and their analysis confirms the income
(05) that the counter-offer in 06 rests on. The evidence log did not list
them as left out. The engineer found the gap by reading the picture.

**Corrected the same evening, twice.** The engineer asked what "admit
the gap" meant, and the agent checked its own sentence. It was true of
this log and it overstated the gap. Two documents had said it:
- the README's list of what the release does not do: "no bank-statement
  analysis", since 28 November;
- the manual test guide's table of flows, which the agent wrote earlier
  on 29 November: F2 "Whole, except the request for bank statements and
  their analysis (documents are deferred)".

So the three steps were a deferral that was written down, not a hidden
one. What stays true: this log never recorded it; its entry for pull
request D is headed "both flows whole"; the guide's numbered steps for F2
went from the referral to the recommendation; and the engineer learned
of it from the PRD's picture, not from the agent.

The agent's first correction said the gap "was not said anywhere". A
reviewer's report on that correction quoted the guide's table, which the
agent had forgotten it wrote. That sentence was removed before the
correction was merged.

The README line had also gone stale with this change, which the agent
missed in the pull request. It now says what is there: no statement is
read, the upload is one press, and the months of income are invented.

**A disagreement, recorded as it was.** The engineer's reading was that
Joel Reyes "applied the loan from a physical bank". The agent quoted the
PRD, which has him submit in the web app, and asked a fresh session with
no context to read the same passage; it read it the same way. The build
keeps the borrower's page. Both readings start F2 where the picture does:
with the case already in Paolo Tan's queue.

**Produced** (change `add-statement-request`, edition 2.0 only).
- A status, "Bank statements requested". Referred, to it, and back.
- The loan officer's request, with a confirmation page. One request for
  an application; refused unless it is referred with a complete decision.
- The borrower's screen: the request on the dashboard, a page that names
  the savings account and says "No file is uploaded or kept", one press.
  This stands in for an upload. The bank holds its own customer's account,
  so nothing is uploaded, and the page says so.
- The customer profile service holds three months of income for each
  seeded customer and answers an analysis: months covered, each month,
  the average. Simulated, and labelled so at every place it is shown.
- Lending compares the declared income with that average by the 10%
  tolerance policy v2 already uses, and stores the policy version beside
  the result. Lending calculates none of the service's figures (ADR-001
  R5). The automated decision is not made again.
- The result on the application's page and on the recommendation form.
- When the service gives no answer: the statements are still received,
  the analysis reads "not available", and the loan officer may run it
  again. This is the longer version the engineer chose.
- A migration with its own guards: one request for an application, a
  receipt and a made analysis cannot be changed, nothing can be deleted.
- ADR-005 R2 amended. Edition 1.0 answers 404 on the three routes.

**A rule of this project not followed, on the engineer's prompting.**
AGENTS.md says implementation happens in one session and sub-agents are
for independent checks only. The engineer asked "can't u make this faster
like if u spawn more sub agents?". The agent wrote the contract between
the parts into the design first, then had one sub-agent (on Sonnet) build
the borrower's side and the customer profile route against it, while the
main session built lending and the console. The reviews were by other
agents than either builder. What it cost:
- A commit of the main session's swept up the sub-agent's half-written
  files, because it added everything in the folder. Files are now added
  by name.
- The sub-agent passed a query value through an internal header because
  the simulators' kit gave routes no query. The main session changed the
  kit to pass the query and removed the header.

**Found on the way.**
- The proposal verifier refused the first proposal: it changed two
  existing requirements without saying so, lacked a scenario for a
  refusal, and left three questions open. Corrected, then approved.
- The code review found a blocker the tests had not: the analysis could
  be run again after the application had left review, changing what a
  recommendation or a decision had rested on. It may now be run again
  only while the application is referred, checked again under the lock,
  with HTTP-level tests for both sides.
- The spec review found a scenario with no test: the loan service does
  the work and gives the page no answer. Writing the browser test showed
  the scenario was wrong, not the page. It said the borrower sees a
  failure and presses again. The page reads the dashboard again within
  seconds, finds lending has the statements, and says so. The scenario
  was rewritten to what happens, and the reviewer asked to judge that.
- A formatter run from the wrong folder rewrote every quote in the
  contracts package, and unrelated lines in two console files. Taken
  back before the pull request.
- "Income confirmed" was drawn in the waiting tone. A browser picture
  showed it; the badge now follows the result's tone.

**Independent checks.** Three, each by an agent that wrote none of
the code, and none of them the author checking its own work.
- The proposal verifier refused the proposal once and approved it after
  the corrections above.
- The spec review, first look: one blocker (the scenario with no test)
  and five smaller points. Second look, at commit `3860587`, reading
  only: no blocker open; it judged the rewritten scenario "fair, not
  bent to fit the code". It found five more small points. Four were
  acted on: a sentence on the card that still said "The analysis can be
  run again" after the application had left review, when nobody may; no
  test that a receipt cannot be removed; the undone migration checked
  for one of its two constraints; and a requirement that claimed a
  database guard the trigger does not have, which was reworded to what
  the trigger does. The fifth it only flagged.
- The code review, first look: the blocker above. Second look, reading
  the diff only: closed, on both write paths and under the lock, and
  nothing new. It said it "ran nothing" and read none of the new tests'
  bodies.
- The last commit of fixes (`dbcc8f6`) was seen by neither reviewer. It
  is covered by the tests and by CI, not by a third look.

**Verified.** `pnpm qa` at commit `dbcc8f6`, 29 November 2026,
10:20 PM Philippine time: PASSED, 3511 of 3511, none skipped. API unit
860, console unit 886, the simulators' kit 22, customer profile 58,
fraud check 11, e-signature 23, the loan microservice 51, the borrower's
page 125, API over HTTP 1250, edition 1.0 in a browser 87, edition 2.0
in a browser 138. Of these the change added, among others: 41
HTTP-level tests in a file of their own, the rule's unit tests, and
four browser tests at two sizes: F2
with its statements, the customer profile service down and the analysis
run again, the request page for those who may not ask, and the loan
service giving no answer. Edition 1.0's 87 browser tests passed
unchanged. Two earlier full passes on this branch were stopped by the
agent when a review asked for a change; they are not counted.

**Limits of this evidence.** The income figures are invented for five
seeded customers; nothing reads a statement, a file or a transaction. The
comparison is one rule on one average, far short of an analysis a bank
would rely on, and it is advice to the officer, never a decision. Nobody
but the agent has walked the new F2 by hand yet. The page's own repeat
after giving up is tested at the microservice and in lending, not in a
browser, because the page learns of the receipt before it gives up.

## 2026-11-29 · F2 begins where the PRD has it: Joel Reyes's application is already there

**What was asked.** The engineer, given the steps for F2 again, of step 1
(apply as Joel Reyes in the app): "For F2, we need not to do step 1 ...
Add it automatically, make joel already has a fresh application for the
loan, on the demo i don't need to show that joel is applying for the
loan". Earlier the same evening the engineer had liked the reading that
"Joel's case is already sitting in Paolo Tan's queue", which is where the
PRD's picture of F2 begins.

**Produced** (change `prepare-f2-application`, edition 2.0's stack only).
- When the Docker Compose stack starts, the server of the borrower's page
  sends one application: Joel Reyes, ₱200,000 over 36 months, the three
  consents given. It goes to the loan microservice's own route with the
  body the Apply screen builds, so lending receives and decides it as any
  application from the app. On fresh data it is referred, with
  `R-THIN-FILE`, and is the one row of Paolo Tan's work queue.
- It is made once for a database: it carries one fixed safe-retry key,
  and lending answers a key it has seen with the application first made.
- Nothing changes in lending, in the loan microservice, in the console or
  in what the page shows. Edition 1.0 is not touched.

**Decisions the agent made, and why.**
- Through the front door, not a row put into lending's database. A seed
  would skip the decision, or make lending call outside services when it
  starts, and would give lending a way to make an application that it
  did not have. This way lending cannot tell it from one a person sent.
- By the page's server, not a container that runs once. QA and CI start
  the stack with `--wait`, which on some versions of Compose fails when a
  container exits, even successfully. The agent did not test which
  versions; it chose the way that does not depend on the answer.
- No record of its own that it was done. The key is the record.

**What is not real, said plainly.** Nobody pressed Apply. The three
consents are the stack's, given for a synthetic customer. The case
history reads "Sent by the WhiteBank app (simulated)" at the time the
stack started. The README says all of this under "The application the
stack starts with".

**Found on the way.**
- The proposal verifier refused the first proposal. It asked what happens
  when the loan microservice takes the call and never answers, which this
  stack can be made to do, and found two stated behaviours with no
  scenario: the log line, and that a failure does not stop the page being
  served. The code already gave up waiting after 20 seconds and tried
  again; the requirement did not say so and no test showed it. Scenarios
  and tests were added, among them one that starts the page's server as
  a program, which no earlier test did. Then it approved.
- The spec review ran the page's tests and one of the agent's new tests
  failed, four times of four. The agent had run the same suite and seen
  it pass. The first QA pass then failed on it too, and was stopped. The
  test swapped the shared `setTimeout` to count the pauses between
  tries, and under load counted another timer as one of them. The pause
  and the deadline are now given to the function; the test patches
  nothing that other code shares. The reviewer ran it five times and the
  agent eight: all passed.
- The code review found a race the agent had not thought of. The stack
  is healthy before the prepared application exists, so the test in the
  running stack could ask lending first, make the application itself,
  and prove nothing. The page's `/health` now carries one word for the
  preparation (`not asked`, `pending`, `made`, `already there`, `not
  made`) and answers 200 whichever it is. The test waits for the word.
  This added a requirement after the verifier's approval, so the
  verifier was asked again, and approved again.
- A restart of the stack on the same data logged "already there, nothing
  made", which is the once-for-a-database rule seen working, not only
  tested.

**Independent checks.** Each by an agent that wrote none of the code.
- The proposal verifier: refused once, approved, and approved again
  after the health word was added.
- The spec review: first look, one blocker (the failing test) and notes
  on wording; "about half a minute" in the README was not true of a
  microservice that hangs, and was replaced by the numbers. Second look
  at `1e8196f`: blocker closed, every scenario matched to a test, no
  false statement found in the README's section.
- The code review: no blocker on either look. Its notes: the race above,
  acted on; that the preparation uses up a failure left set on the loan
  service or the customer profile service, now in the README; and that a
  refusal after two overlapping tries would log "not made" of an
  application that exists, which was left as it is and written into the
  design's risks. It also suggested a guard in case the preparation ever
  throws. It cannot today, by its own reading, and the guard was not
  added.
- Neither reviewer ran the test in the running stack; QA did.

**Verified.** `pnpm qa` at commit `1e8196f`, 29 November 2026,
11:51 PM Philippine time: PASSED, 3536 of 3536, none skipped. The
borrower's page 148 (23 of them new here), edition 2.0 in a browser 140
(the new test at two sizes), edition 1.0 in a browser 87, unchanged. API
unit 860, console unit 886, API over HTTP 1250, the loan microservice
51, the kit 22, customer profile 58, fraud check 11, e-signature 23. One
earlier test file was added to, the page's server's: that `/prepare.js`
is not served and what the page's config must not carry. No earlier
expectation was changed, and every earlier test passed with the prepared
application in the system. One earlier QA pass on this branch failed on
the test described above and was stopped; it is not counted.

**Limits of this evidence.** The test in the running stack shows that the
application was there before the test asked, because a repeat with its
key is answered 200 and not 201. On a stack that has been used it cannot
show that the case is still referred, since taking it further by hand is
what it is for. That it is referred and in the work queue on fresh data
was checked once by the agent, in a browser, with a test written for the
check and not kept. If the preparation gives up, nothing tells the person
at the console: the word is in the page's health answer and one line in
its log. The commit after the QA pass changes documents only: this entry,
the report, one scenario's wording and the archived change.

## 2026-11-30 · The README begins with how to run it

**What was asked.** The engineer asked for the steps to run the app from a
new clone, and then: "Are all of these in the README? All of these should
be on the very top of the README so that our judges can run our app".

**What was found.** Most of it was in the README, but not first and not in
one place. "Run it" came after three paragraphs of introduction. The
command, the addresses and the reset were there. The staff users were in
the next section. How to tell that the stack is ready, the borrower's app
needing no password and `localhost` as written were several hundred lines
down. Four things were not in the README at all: the clone step, that no
`.env` file is needed, how to stop without losing data, and that a second
copy on one machine shares the first one's containers.

While the first version was under review the engineer added: "Also I need
the F1, F2 and 1 failure flow below the how to run our app in our readme".

**Produced.** Documents only: the README, one line of the manual test
guide and this entry.
- "Run it" is now directly under the one-paragraph description, as seven
  numbered steps: start Docker, clone, the one command, wait until ready,
  open, sign in, walk through. Then stopping, starting again and what to
  do if it does not start. The table of every address, with the note
  that this run is for one's own machine, follows the walk-through.
- The introduction (status, the two editions, everything simulated) moved
  below it, word for word, under "What this build is".
- The table of staff users moved up into step 6. "Sign in" points to it.
- Directly under "Run it" is a new section, "Walk through it: F1, F2 and
  one failure". F1 and F2 were already in the README, under Edition 2.0;
  they moved up, and that place now points to them. F2 gained the three
  bank-statement steps, which the README's walk-through had only pointed
  to. The failure is core banking not answering when the booking is
  checked, then the retry: the first case of the manual guide's Flow 9.
  The figures and statuses are those the browser tests check or the
  manual guide states. The failure's steps begin in the app, as the
  guide's do; its browser test captures the application in the console,
  so that exact sequence is the guide's, not one test's.
- No command, address or figure changed. The tests that read the README
  (the API's route table, its refusal types, its reason codes, and the
  fraud check's command) read parts that did not move.

**Verified, and not.**
- That a new clone starts with one command and nothing else set up is
  shown by the `qa` job on GitHub, which checks the repository out on a
  machine that has never seen it and starts the stack. It passed on
  `main` at `8770421`. The job starts the stack with
  `docker compose up --build -d --wait`, not the README's command in the
  foreground; the difference is only whether the terminal stays attached.
- The agent began a timed build from a new clone on the engineer's
  machine, to put a number on the first run. Docker stopped on that
  machine a second in, for a reason the agent does not know, and the
  build did not run. The README therefore says the first run "is the slow
  one" and gives no number. The manual test guide said "about a minute
  the first time", which nobody had measured since; it now says the same
  as the README.
- Nobody followed the new section by hand in a browser for this change:
  Docker was not running. Its steps are those of `journey.v2.spec.ts`,
  `statements.v2.spec.ts` and `console.v2.spec.ts` ("core banking times
  out when the booking is checked"), which passed in the QA pass at
  `1e8196f` and in GitHub's `qa` job on `main`.
- `pnpm qa` was not run again: nothing it tests changed. CI's `check` job
  runs the tests that read the README.

**Independent checks.** Two agents that wrote none of it, each asked
twice: once on the run steps, once on the walk-through.
- Neither found a blocker on either look.
- The first look's notes, acted on: say to leave the terminal open; say
  what to do while the health answer is `pending`; the consoles are not in
  the chain that the health answer waits for, so the README says they
  start on their own; and the guide's unmeasured "about a minute".
- The second look caught a wrong label. The agent had written "On **Core
  banking** press ...", taking the name from the manual guide, and had
  written in this entry that the labels were matched against the code. It
  had matched most and not that one: the Simulation screen says "Core
  banking service". The reviewer said it had not confirmed the label and
  asked for it to be checked; the agent then read
  `apps/backoffice/src/lib/simulation.ts` and corrected the README and
  this entry.
- Also from the second look: the hint to apply as Joel Reyes again had
  been lost in the move and is back; `not made` now has a line; and the
  table of every address moved below the walk-through, so that the flows
  come straight after the run steps.
- One reviewer, itself running on another model, noted the commit's
  co-author line. The line is the main session's and was left.
- The last commit, which makes these corrections, was not reviewed again.

## 2026-11-30 · A technical documentation, in one file at the root

**What was asked.** The engineer asked whether the repository had technical
documentation. The answer was yes, in parts: the README, five decision
records, the specifications and the manual test guide, with no one document
that explains how the system is built. The engineer then asked: "We need a
technical documentation and put it on our root, before commiting i want to
read it first". The submission form has a required field for it.

**Produced.** One document, `TECHNICAL-DOCUMENTATION.md`, and two pointers
to it from the README (under "What this build is" and in "Layout"). No code
changed. Its fifteen sections: the system at a glance, one loan end to end,
the decisions, the lending API, the data model and what the database
enforces, the life of an application, the mechanisms (decision, review,
booking, offer and signature, release of funds, bank statements, live
updates), security, the external services and how to replace a simulator,
the console, the borrower's app and loan microservice, configuration,
testing, how a change is made, and the known limits. It was written from
the code, the decision records and the specifications, and it names the
files it describes.

**Independent checks.**
- Before the engineer read it, two new sessions that had not written it
  each read the whole document against the code. Neither found a false
  statement. Between them they asked for things a new reader would miss: a
  table of the terms the document uses, who calls whom in edition 2.0 in words as well
  as in the diagram, and three limits that were not stated (the system has
  not been load tested, has no metrics or alerting, and has no retention
  policy for its records). All were added.
- Those additions were not read again by a separate session before this
  pull request; its two reviews are the second reading.
- The engineer asked to read it before it was committed, and then asked
  for it to be pushed to `main`.
- The two reviews of this pull request, by agents that did not write the
  document, are recorded on the pull request.

**Verified, and not.**
- Every relative link in the document was checked by a script to point at
  a file or folder that exists.
- The test counts in section 13 are those of the QA pass at `1e8196f`
  (29 November 2026: 3,536 tests, all passed). `main` has changed since
  only in documents and specifications, so no new pass was run for this
  change.
- The pull request's two reviews found no blocker. Three sentences were
  made exact after them: F1 skips steps 3 to 6 of the end-to-end table,
  not 3 to 5, because nobody approves it; loan accounts, instalments and
  disbursements refuse every change, not only some fields; and an approver
  sees a case once it has a recommendation, which includes one returned to
  the officer afterwards. Each was checked against the code by the agent
  before it was changed.
- The diagrams are drawn in text by the agent. They were checked against
  the compose file and the code by the reviewers, not generated from them,
  so they can fall behind the code if a service is added.

## 2026-11-30 · The repository made public, and `main` protected

**What was asked.** The engineer asked how to make the repository public
so that the judges can open it. Told how, the engineer asked for one thing
to be done first: "I want our main to be protected, people cannot commit
directly to main and I should be the only one that can merge to main on a
pr".

**What was found.** GitHub does not allow branch protection on a private
repository under a free personal account: both the rulesets and the branch
protection settings answered that it needs a paid plan or a public
repository. So the protection could not come first. The agent said so, and
that making the repository public gives nobody the right to write to it,
and asked. The engineer said yes to making it public and protecting it at
once.

The agent had also told the engineer that judges could be invited to the
private repository "with read access". That was wrong: on a personal
account every collaborator can write, and there is no read-only role. It
was corrected in the same conversation, before anybody was invited.

**Produced.**
- The repository is public. Before the change, the whole history was
  searched for private keys, access tokens of the common kinds, machine
  paths and email addresses. The only match was the author's address on
  the commits, which a public repository shows.
- Two rulesets on `main`. The first has no exception for anyone: a pull
  request is required, CI's `check` job must have passed, and the branch
  cannot be force-pushed or deleted. The second lets nobody update `main`
  except the repository's owner, and the owner only by merging a pull
  request.
- Documents: the README's clone step said the repository was private, and
  now says it is public; the technical documentation's section 14 states
  what GitHub enforces on `main`.

**Verified, and not.**
- Signed out, the repository's page and its README both answered 200.
- A direct push of an empty commit to `main`, as the owner, was refused
  with all three reasons: the branch is protected, changes must come
  through a pull request, and the `check` job is expected. The commit was
  discarded.
- This pull request is the first to be merged under the rules; how the
  merge went is recorded on it.
- Not tested: that a second person with write access is refused a merge.
  There is no second person. It rests on the rule as GitHub states it.
  The rule names the admin role, not a person: on a personal account that
  is the owner alone.
- The rules bind pushes and merges. The owner can still change or remove
  the rulesets themselves.
- The pull request's two reviews, by agents that did not write it, found
  no blocker. One read the two rulesets from GitHub and found every
  statement about them supported.
- Not tested: that a pull request with a failed `check` cannot be merged.
  No such pull request was made for the purpose.

## Tools and limitations

- Two multi-agent background runs were started on 27 November (design inputs
  for a detailed plan; hosting research). Both stopped on a usage limit
  before returning results. None of their output was used.
- The QA agent run of 28 November used the session's main model. QA agent
  runs after that date use Sonnet.
