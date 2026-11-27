# WhiteBank Lending MVP

A personal loan from application to booking, for bank staff: application
capture, automated credit decision, referral review, approval within an
authority limit, and booking into a simulated core banking service.

**Status: in progress.** Built so far: the foundation (API, staff console,
database, tests, CI), staff sign-in with roles enforced by the API, and
application capture with a permanent case history. An application can be
drafted and submitted; the automated decision is the next slice, so a
submitted application waits. `openspec/` shows what is specified and what is
built.

**Everything external is simulated.** The credit bureau, KYC and AML
screening, core banking and disbursement are simulators inside this
repository. No real provider is ever called, and all data is synthetic.

## Run it

Requires Docker.

```bash
docker compose up --build
```

| What | Where |
|---|---|
| Staff console | http://localhost:3000 |
| API health | http://localhost:3001/api/health |
| API reference (local run only) | http://localhost:3001/api/docs |

The API applies pending database migrations and seeds the demo data when it
starts.

This is a run for your own machine. It uses a known demo password, shows it
on the sign-in page and serves the API reference without a session, so
`docker-compose.yml` publishes every port on `127.0.0.1` only. A shared or
hosted copy needs its own configuration: its own `DEMO_PASSWORD`, no
`DEMO_PASSWORD_HINT`, `APP_ENV=demo` and HTTPS.

### Sign in

Five staff users are seeded. All are synthetic. In the local run they share
the demo password `whitebank-demo`, and the sign-in page lists them.

| User | Username | Role |
|---|---|---|
| Paolo Tan | `paolo.tan` | Loan officer |
| Rina Aquino | `rina.aquino` | Approver, authority limit ₱1,000,000 |
| Ben Castro | `ben.castro` | Approver, authority limit ₱250,000 |
| Marco Bautista | `marco.bautista` | Loan operations |
| Ella Reyes | `ella.reyes` | Loan operations supervisor |

There are two approvers so that an authority limit can actually be exceeded
(a personal loan is at most ₱500,000), and two loan operations users so that
whoever submits a booking is never the one who checks it.

What each role may do is decided by the API on every request. The console
only presents: its sign-in page and its redirects are conveniences, not
controls.

### Capture an application

Sign in as the loan officer, `paolo.tan`, and open **Applications**. Choose
an applicant, enter an amount and a tenor, save the draft, then submit it.

One product is seeded: **Personal Loan**, ₱20,000.00 to ₱500,000.00, over 6
to 36 months. Five applicants are seeded. All are synthetic: no real person,
employer or figure. The income and obligations on file only pre-fill the
form; an application stores what the officer declares.

| Applicant | Born | Employer, since | Income a month | Obligations a month |
|---|---|---|---|---|
| Maria Santos | 1995-03-14 | Lumen Health Systems, 2019-06-01 | ₱78,000.00 | ₱12,000.00 |
| Joel Reyes | 1999-08-22 | Brightline BPO Services, 2023-09-01 | ₱56,000.00 | ₱6,000.00 |
| Ramon Cruz | 1974-05-09 | Undisclosed trading company, 2021-02-01 | ₱60,000.00 | ₱0.00 |
| Nico Villareal | 1991-01-30 | Sierra Telecom, 2018-04-01 | ₱70,000.00 | ₱30,100.00 |
| Rafael Gomez | 1982-07-17 | Gomez Hardware (owner), 2012-03-01 | ₱180,000.00 | ₱35,000.00 |

The seeded users, product and applicants are demonstration data. They are
put back to these values every time the API starts.

Every change to an application (created, edited, submitted) adds an entry to
its case history: who, what, when, and for an edit the old and new values.
The entry is saved in the same database transaction as the change, and the
database refuses any attempt to alter, delete or empty the history.

## API

Every route needs a session except sign-in and the health check. Money is
integer centavos in every request and response (`...Centavos`).

| Route | Who | What it does |
|---|---|---|
| `POST /api/auth/sign-in` | anyone | Starts a session |
| `POST /api/auth/sign-out` | any signed-in user | Ends the session |
| `GET /api/auth/me` | any signed-in user | The signed-in user |
| `GET /api/health` | anyone | Health of the API and its database |
| `GET /api/products` | loan officer | The Personal Loan and its limits |
| `GET /api/applicants` | loan officer | The seeded applicants |
| `POST /api/applications` | loan officer | Creates a draft; it may be partial |
| `GET /api/applications` | loan officer | Applications, newest first (at most 200) |
| `GET /api/applications/:id` | loan officer | One application with its case history |
| `PATCH /api/applications/:id` | loan officer | Changes a draft: a field not sent is left alone, `null` clears it |
| `POST /api/applications/:id/submit` | loan officer | Submits a complete draft |

A refusal is an RFC 9457 problem document (`application/problem+json`) with a
stable `type`, and an `errors` list when it concerns particular fields.

| Status | `type` | When |
|---|---|---|
| 400 | `/problems/validation-failed` | A value is not well formed: not a whole number, negative, too large, a zero income, an unknown field, a malformed id |
| 401 | `/problems/not-signed-in` | No session, or one that is unknown or expired |
| 401 | `/problems/invalid-credentials` | Wrong username or password |
| 403 | `/problems/not-permitted` | The role may not do this, or the route declares no access rule |
| 404 | `/problems/not-found` | No application with this id |
| 409 | `/problems/wrong-state` | The application is no longer a draft |
| 422 | `/problems/outside-product-limits` | An amount or tenor outside the product's limits, with the limit stated |
| 422 | `/problems/application-incomplete` | Submitting without every required item, each one listed |
| 422 | `/problems/unknown-applicant`, `/problems/unknown-product` | The applicant or product named does not exist |
| 429 | `/problems/rate-limited` | Too many requests in a minute |

## Develop

Requires Node 22 (`nvm use`), pnpm 9 (`corepack enable`) and Docker.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/backoffice/.env.example apps/backoffice/.env.local
pnpm db:up     # PostgreSQL in Docker: whitebank_dev and whitebank_test
pnpm dev       # API on :3001, staff console on :3000
```

| Command | What it does |
|---|---|
| `pnpm lint` | ESLint for the API and the console, type-check for the contracts |
| `pnpm test` | Unit tests: Jest for the API, Vitest for the console |
| `pnpm test:e2e` | HTTP-level API tests against a real PostgreSQL (needs `pnpm db:up`) |
| `pnpm build` | Builds every package in dependency order |
| `pnpm qa` | The full QA pass: everything above, then a browser driving the Docker Compose stack. Writes the test report |

## Quality gate

Every change must pass lint, the unit tests and the HTTP-level API tests
before it is committed, and CI runs the same checks on every pull request.

`pnpm qa` is the full pass on top of that. It runs five layers in order:
static checks, API unit tests, console unit tests, HTTP-level API tests
against a real PostgreSQL, and system tests in which Playwright drives a
browser (at desktop and phone size) against the containers a reviewer would
run. It then writes [docs/qa/automation-test-report.md](docs/qa/automation-test-report.md)
from the result files the test runners produced. That report is generated,
never edited. Its header says which code it covered and when.

The full pass is paused while the application is being built and runs again
once every slice is in place, before submission. Until then the browser tests
in `qa/tests` describe the foundation only, and no report is committed: the
first one arrives with that full pass.

First time on a machine, run `pnpm qa:install` to download the browser.

## Layout

```
apps/
  api/          NestJS 11: rules, permissions, state changes, simulators
  backoffice/   Next.js 16: the staff console
packages/
  contracts/    Port interfaces for the external services (types only)
qa/             QA automation: browser and whole-system tests, and the report generator
openspec/       Behaviour specs and change proposals
docs/adr/       Binding decisions, with numbered rules
docs/qa/        The automation test report from the last QA pass
docs/           AI evidence log, design notes
```

The lending modules depend only on the interfaces in `packages/contracts`.
The simulators that implement them live in `apps/api`, so a real provider can
replace a simulator later without touching workflow or decision code.

## Configuration

Every variable is listed in a committed `.env.example`; real `.env` files are
never committed. The API checks its variables at start-up and refuses to boot
if one is missing or invalid.

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | API | PostgreSQL connection string (required) |
| `PORT` | API | Port to listen on (default 3001) |
| `APP_ENV` | API | `local`, `test` or `demo`; shown in the console (required). Only `local` serves the API reference, which needs no session |
| `DEMO_PASSWORD` | API | Password of every seeded user (required, at least 8 characters, stored only hashed) |
| `RATE_LIMIT_PER_MINUTE` | API | Requests one client may make per minute (default 600) |
| `API_INTERNAL_URL` | Console | Address of the API as seen from the Next.js server |
| `DEMO_PASSWORD_HINT` | Console | Optional, local only: when set, the sign-in page lists the seeded users and shows this password |
| `SESSION_COOKIE_SECURE` | Console | The session cookie is HTTPS-only unless this is `false`; set to `false` only for the plain-HTTP local run |
| `TEST_DATABASE_URL` | API tests | Overrides the default test database |

## Stack

Node 22, NestJS 11, TypeScript 5, TypeORM 0.3 on PostgreSQL 16, Jest.
Next.js 16, React 19, Tailwind CSS 4, shadcn/ui on Radix, Vitest, ESLint 9.
pnpm 9 workspaces, Turborepo, GitHub Actions, OpenSpec.

## How this repository is worked on

- `AGENTS.md` is the guide every AI-assisted session follows.
- Behaviour is specified in `openspec/` before it is built; each change is
  proposed, verified, implemented, reviewed against its spec, put through QA,
  and then reviewed as code.
- `.claude/` holds the review and QA skills and the two independent agents
  (`proposal-verifier`, `qa-tester`) that check work they did not produce.
- `docs/adr/` records the decisions that bind every change.
- `docs/ai-evidence-log.md` records what AI assistance produced, how it was
  verified, and what was corrected or rejected.
