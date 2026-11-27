# WhiteBank Lending MVP

A personal loan from application to booking, for bank staff: application
capture, automated credit decision, referral review, approval within an
authority limit, and booking into a simulated core banking service.

**Status: foundation.** The repository currently holds the walking skeleton:
the API, the staff console, the database, the tests and CI, all running
together. The lending features arrive one slice at a time; `openspec/` shows
what is specified and what is built.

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
| API reference | http://localhost:3001/api/docs |

The API applies pending database migrations when it starts.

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
| `APP_ENV` | API | `local`, `test` or `demo`; shown in the console |
| `API_INTERNAL_URL` | Console | Address of the API as seen from the Next.js server |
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
