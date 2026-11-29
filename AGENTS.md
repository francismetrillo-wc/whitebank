# WhiteBank Lending MVP - Agent Guide

A personal loan from application to booking, for bank staff: capture, automated
decision, referral review, approval within an authority limit, booking into a
simulated core banking service. Web only.

## Source of truth
Specs in `openspec/specs/**` win over code. Read the relevant spec before
changing behaviour. Non-trivial changes need `openspec/changes/<id>/`
(proposal, tasks, spec deltas) before any code is written. Binding decisions
are in `docs/adr/`; cite the rule when one applies, for example `ADR-001 R4`.

## Where to edit
| Change | Location |
|---|---|
| API endpoint, rule, permission, state change | `apps/api/src/<module>/` |
| Database schema | a new migration in `apps/api/src/database/migrations/` |
| Interface to an external service (a port) | `packages/contracts/src/` |
| Simulated external service (an adapter) | `apps/api/src/simulators/` |
| Staff console page or component | `apps/backoffice/src/` |
| Browser or whole-system test | `qa/tests/` (`*.v2.spec.ts` for edition 2.0) |
| What only edition 2.0 does | behind `Edition` in `apps/api/src/config/edition.ts`: the one place that reads `EDITION` (ADR-005 R2) |
| A simulated system outside lending (edition 2.0) | `simulated-services/<name>/`, built on `simulated-services/kit/` |
| The borrower's app (a web page) and its loan microservice | `simulated-borrower-app/app/`, `simulated-borrower-app/loan-service/` |
| The one application the stack of edition 2.0 starts with (Joel Reyes's, so that F2 begins at the referral) | `simulated-borrower-app/app/prepare.js`, called by `serve.js` when `PREPARE_LOAN_SERVICE_URL` is set, as it is in `docker-compose.yml`. It goes through the loan microservice's own route: never seed an application into lending's database |
| How a change reaches a console page without a reload (edition 2.0) | `apps/api/src/live/` (the listener and the stream), `apps/backoffice/src/lib/live.ts`, `src/app/live/`, `src/components/live-updates.tsx` |
| How the console of edition 2.0 looks (the prototype's frame, palette and type) | `apps/backoffice/src/app/prototype-look.css` (every rule inside the one `[data-look="prototype"]` block), `src/components/console-shell.tsx`, `shell-frame.tsx`, `side-nav.tsx`, `bookings-board.tsx`, `look-parts.tsx`, `src/lib/console-look.ts`, `list-views.ts`, and `navigationGroups` in `src/lib/navigation.ts` |
| Bank statements for a referred application (edition 2.0): the request, the receipt, the analysis | `apps/api/src/statements/` (the rules are the pure functions in `statement-rules.ts`), `simulated-services/customer-profile/` (the figures), `simulated-borrower-app/` (the borrower's screen and its relay), `apps/backoffice/src/lib/statements.ts` and `src/components/statements-card.tsx` |
| Error format, request validation pipeline | `apps/api/src/common/`, `apps/api/src/app.setup.ts` |
| Environment variable | `apps/api/src/config/env.validation.ts` and the matching `.env.example` |
| Behaviour spec | `openspec/specs/<capability>/spec.md` (flat: one folder per capability) |
| Binding decision | `docs/adr/NNN-<decision>.md` |

## Working process
1. Read the spec and the module's code.
2. Propose with `/openspec-propose`. Verify with the `proposal-verifier` agent.
3. Implement strictly per `tasks.md` with `/openspec-apply-change`. No drive-by refactors.
4. Every Scenario gets a test. Docs change in the same PR.
5. `/spec-review`, manual test, `/wb-code-review`, until each is clean.
6. Before a commit: `pnpm lint`, `pnpm test` and `pnpm test:e2e` all pass.
7. `/openspec-archive-change`, then check what it changed in `openspec/specs/`.
8. Add an entry to `docs/ai-evidence-log.md`.

QA automation covers every flow in a real browser. It was paused while the
slices were built; on 28 November 2026 the engineer, testing the finished
build, found that no form with fields could be sent with scripts running, and asked for
browser tests of all flows. They are the Playwright tests in `qa/tests`,
run at desktop and at phone size against the Docker Compose stack: `pnpm qa`
for the full pass and its report, `pnpm --filter @whitebank/qa
system-test:watch` to watch them in a visible browser. A change to a
console page changes or adds its browser test in the same pull request. A
scripted walk without a browser, and a test in a simulated browser, are not
a substitute: neither could see that fault. If the QA agent is run, it runs
on a lower-cost model (the `qa-tester` agent is set to Sonnet).

Implementation happens in one session. Sub-agents are for the independent
checks only: `proposal-verifier`, `qa-tester`, and a code review in a fresh
session. A check is worth nothing if the author of the work runs it on itself.

The Port Kit names these steps `/opsx:propose`, `/opsx:apply`, `/opsx:archive`
and `/code-review`. OpenSpec 2.2 ships them as the skills named above, and the
review skill is `wb-code-review` so it cannot be confused with Claude Code's
built-in `/code-review`.

## Non-negotiables
- Rules, permissions and authority limits are enforced in the API. The console may hide a button; it never decides (ADR-002).
- Money is integer centavos end to end and rates are integer basis points. No floating-point arithmetic on money (ADR-001).
- Every external service is a simulator behind a port in `packages/contracts`. Never call a real provider, sandbox or public list. Lending modules never import a simulator directly.
- Everything a simulator produces is labelled simulated in the response, the stored record and the console.
- Every state change writes its activity-history row in the same database transaction.
- Maker-checker compares user ids, never roles.
- Schema changes go through migrations. `synchronize` stays off.
- Nothing is committed with a lint error or a failing unit or HTTP-level test.
- `docs/qa/automation-test-report.md` is written by `pnpm qa` and is never edited by hand.
- A failing test is never skipped, retried or weakened to get a pass.
- Synthetic data only. Never log secrets, tokens or personal data.
- Edition 1.0 does not change (ADR-005 R4). The API is edition 1.0 unless `EDITION=2.0`; a route of edition 2.0 answers 404 there; a test of edition 1.0 is edited only to take in something new, never to expect something else. New fields in a lending answer (an application, an applicant) are returned in edition 2.0 only. The one addition to edition 1.0 is that its health answer states its edition, which is how the two systems are told apart. A fault found in edition 1.0 is corrected in both editions and recorded in the evidence log with its test; that is not a change this rule forbids.
- A change is announced where it is recorded: `CaseHistoryService.record` issues the `NOTIFY` in the caller's transaction, in edition 2.0. Do not announce a change from anywhere else, and do not replace the stream with a timer that asks. The event carries nothing about the change.
- Edition 2.0's console wears the prototype's design; edition 1.0's does not, and its frame (`ClassicShell`) is not to change. The look is chosen from the API's health answer, never from a setting of the console's. It draws nothing for what is not built: no link, screen or figure for a part of the product this build does not have. A view of a list, a count and a stage are display only, read from what the API returned: a view gives nobody a row or an act, and a count is of rows, never a sum of money.
- The loan microservice and the borrower's page hold no lending rule and no credential a browser can reach (ADR-005 R9). Lending never records a fact about another system on a caller's word.
- `simulated-services/` and `simulated-borrower-app/` are plain JavaScript on Node's standard library, with no runtime dependency outside the workspace. That is on purpose: they are not lending. Do not add a framework to them.
- Stay on the reference stack majors: Node 22, NestJS 11, TypeScript 5, TypeORM 0.3, ESLint 9, Next.js 16, React 19, Tailwind 4, pnpm 9. The registry's default versions are newer, so always install with an explicit version range.
- Before writing Next.js code, read the relevant guide in `apps/backoffice/node_modules/next/dist/docs/` (see `apps/backoffice/AGENTS.md`).

## Commits and PRs
- Commits: Conventional Commits, for example `feat(decisioning): add knockout rules`
- PR title: `<change-id>: <what changed>`, for example `add-credit-decision: automated decision with reason codes`
- The engineer has delegated committing, pushing, opening pull requests and merging them to the agent (decided 28 November 2026). The agent merges a pull request only when its CI check is green and the spec review and the code review, each by an agent that did not write the code, have no open blocker.
- An agent never approves a pull request. An approval is a person's.

## Output requirements
State the specs relied on, the change folder, the tasks done, the tests run
with their results, anything not verified, and any spec gaps found.
