## 1. Decision and contract

- [x] 1.1 ADR-005 R2 amended: in edition 2.0 a loan officer may ask a referred applicant for bank statements, given in the app and analysed by the customer profile service. A dated amendment line; `Edition`'s comment lists it. Verify: the line is in the ADR.
- [x] 1.2 `CustomerProfilePort.analyseStatements` in `packages/contracts`, and its HTTP adapter. Verify: unit tests of the adapter for a usable answer and for each unusable one.

## 2. Outside lending (built beside the API, to the contract in design.md)

- [x] 2.1 Customer profile service: seeded income and the statement-analysis route. Verify: tests for every scenario of its requirement.
- [x] 2.2 Loan microservice: the relay route. Verify: tests for "The microservice relays and decides nothing", and that an unknown route or method is still refused.
- [x] 2.3 The page: the request on the dashboard, the statements screen, the two notifications. Verify: unit tests of the logic and the views for "Joel Reyes gives his statements"; for "The loan service gives no answer", the microservice's test of a timeout and a repeat, and the browser test of task 4.3's file.

## 3. Lending

- [x] 3.1 Migration: `STATEMENTS_REQUESTED` in the status check, and the `statement_requests` table. Verify: the migration runs up and down; an HTTP-level test that the database refuses a second request for an application.
- [x] 3.2 The status and its two moves in edition 2.0; the pure rule for the analysis. Verify: unit tests for "Confirmed at exactly ten per cent, not above it", "Fewer months than were asked for", and the moves of each edition.
- [x] 3.3 `POST /api/applications/:id/statement-request`. Verify: HTTP-level tests for the seven scenarios of its requirement.
- [x] 3.4 `POST /api/channel/applications/:id/statements`. Verify: HTTP-level tests for the ten scenarios of its requirement and for "The service is down when the statements arrive", against the customer profile service started as a process; the channel-intake scenario "The borrower status follows the application" with the sixth word.
- [x] 3.5 `POST /api/applications/:id/statement-analysis`. Verify: HTTP-level tests for "Paolo Tan runs it again", "Still no answer", "Only a loan officer may run it again", "An application that has left review", "Returned to review with no analysis" and "Nothing to run again".
- [x] 3.6 Edition 1.0: Verify: HTTP-level test "The routes are not found in edition 1.0"; the access matrix and the README test pass with the three routes' rows.

## 4. The console

- [x] 4.1 The status's words, tone and stage; the work queue and the counts leave it out. Verify: unit tests, among them the console-look scenarios "The tone of each status" and "The stage of each status" with the new status.
- [x] 4.2 The statements card, the confirmation page, the analysis on the recommendation page, the server actions. Verify: unit tests for "The words for an analysis", that a link is offered only when the API says so, and of each action's refusals.
- [x] 4.3 Browser test "F2 with its statements, in a browser", at desktop and phone size. Verify: `pnpm qa` passes with every earlier test unchanged, except the tests that name every status and so take in the new one: `application.types.spec.ts`, `edition-two-moves.spec.ts`, `borrower-view.spec.ts` in the API, and `console-look.test.ts` and `applications.test.ts` in the console; and except the HTTP-level tests that empty the lending tables by name or count the migrations, which take in the new table: `case-history.e2e-spec.ts`, `decisions.e2e-spec.ts`, `lending-schema.e2e-spec.ts`, `migrations.e2e-spec.ts`, `channel.e2e-spec.ts` (the borrower's fields) and `test/support/api.ts`. The same file holds the browser tests of the outage and of "The loan service gives no answer".

## 5. Documents and integration

- [x] 5.1 README (the routes' rows, what the step is and what is simulated), AGENTS.md, the manual test guide's F2. Verify: the README test passes.
- [x] 5.2 `pnpm qa` passes and `docker compose up --build` starts both systems. Verify: the report.
- [x] 5.3 Evidence log entry, saying that part of this was built by a sub-agent. Verify: the entry.
- [x] 5.4 Spec review and code review by agents that did not write the code. Verify: both verdicts are in the pull request.

## Workflow follow-up

- Commit, open the pull request, merge with a merge commit once CI is green on the head commit and both reviews have no open blocker; check CI on `main`.
- Archive the change in the same pull request.
- Nothing is committed to `backup/1.0`.
