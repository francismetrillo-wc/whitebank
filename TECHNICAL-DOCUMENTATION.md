# WhiteBank Lending: Technical Documentation

How the system is built: its parts, its data, its rules and where each one
lives in the code. To run it, and to walk through the flows, see the
[README](README.md). This document explains what is behind them.

| If you want | Read |
|---|---|
| To run the app and follow F1, F2 and a failure | [README](README.md), the first two sections |
| The reasons behind the design, as numbered rules | [docs/adr/](docs/adr/) |
| The required behaviour of each capability, with scenarios | [openspec/specs/](openspec/specs/) |
| Every flow to follow by hand | [docs/manual-test-guide.md](docs/manual-test-guide.md) |
| The last full test pass | [docs/qa/automation-test-report.md](docs/qa/automation-test-report.md) |
| How AI assistance was used and checked | [docs/ai-evidence-log.md](docs/ai-evidence-log.md) |

## 1. The system at a glance

WhiteBank Lending takes one product, a personal loan, from application to a
booked loan. Web only. Every system outside lending is a simulation that is
part of this repository; no real provider is called, and all data is
synthetic.

One command starts **two editions** of the same code, side by side. They
share nothing: each has its own database.

- **Edition 1.0** is the staff's side: a loan officer captures an
  application, the system decides it, a referral is reviewed and approved,
  and loan operations book it.
- **Edition 2.0** adds the borrower's side and the systems around lending,
  each as a process of its own: the application comes from the borrower's
  app, the borrower accepts and signs an offer, and the funds reach a
  savings account.

```
Edition 1.0

  browser --> staff console :3000 --> lending API :3001 --> PostgreSQL :5432
              (Next.js)               (NestJS)
                                      credit bureau, screening, core
                                      banking and disbursement are
                                      simulators inside the API

Edition 2.0

  staff's browser
     |
     v
  staff console :4000 ------> lending API :4001 ------> PostgreSQL :5442
  (Next.js)                   (NestJS, EDITION=2.0)
                                 ^     |
                                 |     +--> fraud check        :4005
                 /api/channel    |     +--> customer profile   :4004
                                 |     +--> e-signature        :4006
                                 |
  borrower's app :4002 --> loan microservice :4003
  (a web page)                   |
     ^                           +--> customer profile   :4004
     |                           +--> e-signature        :4006
  borrower's browser
```

In words, for edition 2.0:

- Staff use the console. The console's server calls the lending API.
- The borrower uses the borrower's app, which calls only the loan
  microservice. The loan microservice calls lending's `/api/channel`
  routes, the customer profile service and the e-signature service.
- Lending calls the fraud check, the customer profile service and the
  e-signature service by itself. It never relies on what the loan
  microservice says about them.

| Process | Technology | What it is |
|---|---|---|
| Lending API | NestJS 11, TypeORM 0.3, PostgreSQL 16 | Every rule, permission and state change. The only part that decides anything |
| Staff console | Next.js 16, React 19, Tailwind 4 | Pages for staff. It presents what the API returns and holds no rule |
| Borrower's app | HTML, CSS and JavaScript, no framework | A web page that stands for the bank's mobile app, and says so on every screen |
| Loan microservice | Node 22 standard library and the shared kit of this repository | The borrower's app's only backend. It holds the credential for lending and no lending rule |
| Customer profile, fraud check, e-signature | Node 22 standard library and the shared kit of this repository | Simulated systems outside lending, one process each |

Everything is in one pnpm workspace built with Turborepo:

```
apps/api/                  the lending API
apps/backoffice/           the staff console
packages/contracts/        the interfaces (ports) to external services
simulated-borrower-app/    the borrower's page and its loan microservice
simulated-services/        customer profile, fraud check, e-signature, shared kit
qa/                        browser tests and the test report generator
openspec/                  behaviour specs and the archive of every change
docs/                      decisions, guides, the test report, the evidence log
```

### Terms used in this document

| Term | Meaning here |
|---|---|
| Edition | One of the two systems the same code runs as, `1.0` or `2.0` |
| Port, adapter | A port is the interface lending is written against for an external service. An adapter is one implementation of it; here every adapter is a simulator, or calls a simulated service |
| Maker-checker | The person who prepares an act and the person who confirms it must be two different users |
| Idempotency key | A key sent with a request so that repeating the request does not repeat the work. The borrower's app calls its own a safe-retry key |
| Channel | Where an application came from: staff-assisted, or the borrower's app. `/api/channel` is the app's way into lending |
| Tenor | The length of a loan in months |
| Basis point | One hundredth of a percent. 120 basis points a month is 1.20% a month |
| Knockout | A rule that declines an application by itself, before any score |
| ADR | Architecture decision record: a short document in `docs/adr/` with numbered rules |
| F1, F2 | The first two flows of the challenge's product requirements: a loan approved automatically, and a referred applicant with a counter-offer. The README walks through both |

## 2. One loan, end to end

F2 in edition 2.0, across every system. Each step names who starts it,
which system does the work, and the status the application has afterwards.
F1 is the same without steps 3 to 6: step 2 ends at `AUTO_APPROVED`, and
lending prepares the offer in that same request.

| # | Who starts it | What happens | Status after |
|---|---|---|---|
| 1 | Borrower, in the app | The page posts to the loan microservice with a safe-retry key. The microservice reads the customer's income and obligations from the customer profile service and sends the application to lending (`POST /api/channel/applications`) with the channel credential | |
| 2 | Lending, in the same request | Creates, submits and decides the application. It asks screening and the credit bureau (simulators inside the API), the fraud check and the customer profile service, builds the snapshot, runs policy v2 and stores the decision record | `REFERRED` |
| 3 | Loan officer, in the console (optional) | Asks for bank statements | `STATEMENTS_REQUESTED` |
| 4 | Borrower, in the app | Gives the statements. The microservice relays it to lending (`POST /api/channel/applications/:id/statements`). Lending asks the customer profile service for three months of income and stores its own conclusion | `REFERRED` |
| 5 | Loan officer | Recommends approval at an amount and a tenor, with a reason when it differs from the system's | `RECOMMENDED` |
| 6 | Approver | Approves, within their authority limit. In the same act lending prepares the offer: a quote from core banking, the receiving account from the customer profile service, an agreement at the e-signature service | `APPROVED` |
| 7 | Borrower, in the app | Accepts and signs. The microservice has the e-signature service record the signature, then tells lending (`POST /api/channel/applications/:id/offer/acceptance`). Lending asks the e-signature service itself, records the acceptance and works out the checklist | `READY_FOR_BOOKING` |
| 8 | Loan operations | Submits for booking. The booking gets its one key | `BOOKING_PENDING_CHECK` |
| 9 | Loan operations supervisor | Checks. Lending asks core banking to open the account and verifies the answer, then asks disbursement to release the funds; disbursement credits the savings account at the customer profile service. Lending stores the loan in one transaction | `BOOKED` |
| 10 | Borrower, in the app | The page shows the new balance and the loan. It asks the loan microservice, which reads the customer profile service and lending | |

Every step that changes the application also writes its case history and,
in edition 2.0, announces the change, so an open console page shows it
without a reload (section 7.7).

## 3. The decisions the design rests on

Five decision records bind every change. Each has numbered rules that the
code and the specs cite, for example `ADR-001 R4`.

| Decision | What it requires |
|---|---|
| [ADR-001](docs/adr/001-money-as-integer-centavos.md) Money as integer centavos | Amounts are whole centavos (`bigint` in the database) and rates are whole basis points a month. No floating-point number touches money. Interest is rounded half up, instalments are rounded down, and the last instalment takes the remainder, so a schedule adds up exactly |
| [ADR-002](docs/adr/002-rules-are-enforced-in-the-api.md) Rules are enforced in the API | Every route except sign-in and the health check is authenticated and names the roles allowed. Authority limits and maker-checker compare user ids and stored limits, never roles. The console may hide a button; it never decides. Anything that must not happen twice is also a database constraint |
| [ADR-003](docs/adr/003-a-decision-is-a-pure-function-of-a-stored-snapshot.md) A decision is a pure function of a stored snapshot | A policy takes one value holding everything it needs, including the date, and returns the decision. Each decision is stored with its inputs and policy version, and can be replayed. Missing data can refer an application; it can never approve one |
| [ADR-004](docs/adr/004-a-booking-is-idempotent-end-to-end.md) A booking is idempotent end to end | A booking has one key for its whole life. Every call to core banking and disbursement carries it, and each answers a repeated key with what it did the first time. A failed booking is retried with the same key |
| [ADR-005](docs/adr/005-two-editions-and-outside-simulated-services.md) Two editions and outside simulated services | One switch, `EDITION`, read in one place. Edition 1.0 never changes. Outside systems are processes of their own behind the same ports. Lending never records a fact about another system on a caller's word |

## 4. The lending API

`apps/api/src/`, one folder for each module.

| Module | Responsibility |
|---|---|
| `auth/` | Sign-in, sessions, the guard that authenticates every request, the guard that checks roles, the rate limit |
| `applications/` | Products, applicants, drafts, submission, the statuses and the moves allowed between them |
| `case-history/` | The permanent history of every change. Also issues the change announcement in edition 2.0 |
| `decisioning/` | Policy v1 and policy v2, the decision record, replay |
| `review/` | The loan officer's recommendation and the approver's acts: approve, decline, return, escalate |
| `booking/` | Submit for booking, check and book, retry; loan account, schedule, disbursement |
| `offers/` | Edition 2.0: the offer, the acceptance, the pre-booking checklist |
| `statements/` | Edition 2.0: the request for bank statements, their receipt, the analysis |
| `channel/` | Edition 2.0: the routes the borrower's app calls, and what a borrower may be told |
| `live/` | Edition 2.0: the stream that tells the console something changed |
| `simulators/` | The adapters for the external services, and the failure switch |
| `config/` | Environment validation, and `edition.ts`, the one place that reads `EDITION` |
| `database/` | TypeORM configuration and the migrations |
| `demo-data/` | The seeded users, product and applicants, put back at every start |
| `common/`, `health/` | The error format and request validation; the health check |

Conventions that hold across the API:

- **Rules are pure functions.** Each module keeps its rules in a file of
  plain functions (`application-rules.ts`, `review-rules.ts`,
  `booking-rules.ts`, `offer-rules.ts`, `statement-rules.ts`, and the
  policies). The service reads the records, calls the rules, and writes
  the result. The rules are tested without a database.
- **Every state change writes its history in the same transaction.** The
  service that makes a change writes the case-history row with it, so the
  two are committed together or not at all.
- **A refusal is an RFC 9457 problem document** with a stable `type`, for
  example `/problems/above-authority`. The README lists every one, and a
  test fails if the README and the API disagree.
- **Request bodies are validated by DTOs**, and unknown fields are refused.
- **The API reference is generated** from the code and served at
  `/api/docs` in the local run only.

The full route table, with who may call each route, is in the
[README](README.md#api).

## 5. The data model

PostgreSQL, changed only through migrations
(`apps/api/src/database/migrations/`); schema synchronisation is off. The
API applies pending migrations when it starts.

| Table | Holds |
|---|---|
| `users`, `sessions` | Staff, their roles and authority limits; sessions by the hash of their token |
| `products`, `applicants` | The Personal Loan and its limits; the seeded applicants |
| `applications` | One row for each application: what was declared, its status, the terms it was approved at, its channel |
| `case_history` | Who did what and when, with old and new values for an edit |
| `decision_records` | Every automated decision: inputs, policy version, each rule's result, the score, reasons, recommended terms |
| `recommendations` | A loan officer's recommendation and what the approver did with it |
| `bookings` | One booking for an application: its key, terms, maker and checker |
| `loan_accounts`, `repayment_instalments`, `disbursements` | The booked loan as core banking and disbursement returned it |
| `offers` | Edition 2.0: the offer, its cost, the receiving account, the agreement's envelope and signature |
| `statement_requests` | Edition 2.0: the request, the receipt and the analysis |
| `simulator_settings` | How each simulated service inside the API answers its next call |
| `simulated_core_accounts`, `simulated_disbursements` | What the two simulators inside the API did, one row for each key |

**The database enforces what must never be broken**, so a fault in the
application's code cannot break it:

- `case_history` and `decision_records` are append-only. Triggers refuse
  an update, a delete and a truncate.
- Loan accounts, instalments and disbursements are written once: triggers
  refuse every update, delete and truncate.
- Recommendations, bookings, offers and statement requests are permanent:
  triggers refuse a delete, and refuse a change to the fields that must
  not change (a booking's key, terms and maker; an offer's cost and
  receiving account).
- One application has at most one booking, one loan account and one
  disbursement, each by a unique constraint.
- A recommendation whose maker also decided it, and a booking whose maker
  also checked it, are refused by check constraints.
- An application's status is one of the known statuses, and its approved
  terms are present exactly when its status says it was approved.

## 6. The life of an application

An application has one status. Every write of a status goes through a
function that checks the table of moves of its edition and refuses any
other (`apps/api/src/applications/application.types.ts`).

```
DRAFT --> SUBMITTED --+--> DECLINED
                      |
                      +--> REFERRED --> RECOMMENDED --> APPROVED ------+
                      |                                                |
                      +--> AUTO_APPROVED ------------------------------+
                                                                       |
                                              submitted for booking    |
              BOOKED <--- BOOKING_PENDING_CHECK <----------------------+
                ^              |
                |              | the check fails
                |              v
                +-- retry -- BOOKING_FAILED
```

The picture is edition 1.0's. In edition 2.0 an approved application first
becomes `READY_FOR_BOOKING`, when the borrower signs, and is submitted for
booking from there.

The moves the picture leaves out, for clarity:

- `REFERRED` can be decided again (approved, referred or declined) when
  its decision was made without a service that is now back.
- From `RECOMMENDED` an approver may also decline, return the case to the
  officer (`REFERRED` again), or escalate it (`ESCALATED`). From
  `ESCALATED` an approver whose limit covers the amount approves,
  declines or returns it.
- A retry that fails leaves the application at `BOOKING_FAILED`.

Edition 2.0 adds two statuses and changes one step:

- `STATEMENTS_REQUESTED`: a referred application waits for the borrower's
  bank statements, and returns to `REFERRED` when they arrive.
- `READY_FOR_BOOKING`: an approved application becomes ready only when the
  borrower has accepted and signed the offer. Only a ready application can
  be submitted for booking.

| Status | Meaning | Who acts next |
|---|---|---|
| `DRAFT` | Being captured; may be partial | Loan officer |
| `SUBMITTED` | Normally passed within the request that submits it, because submitting decides. An application is left here only if its decision failed to run | Loan officer runs the decision |
| `AUTO_APPROVED` | Approved by the policy | Loan operations (1.0); the borrower (2.0) |
| `REFERRED` | A person has to look | Loan officer |
| `STATEMENTS_REQUESTED` | 2.0: waiting for bank statements | The borrower |
| `RECOMMENDED` | The officer has recommended | Approver |
| `ESCALATED` | Above the first approver's limit | An approver whose limit covers it |
| `APPROVED` | Approved by an approver | Loan operations (1.0); the borrower (2.0) |
| `READY_FOR_BOOKING` | 2.0: offer accepted and signed, checklist passed | Loan operations |
| `BOOKING_PENDING_CHECK` | Submitted for booking | Loan operations supervisor |
| `BOOKING_FAILED` | A service failed; nothing was stored | Either loan operations role retries |
| `BOOKED`, `DECLINED` | Final | Nobody |

## 7. How the main mechanisms work

### 7.1 The automated decision

`apps/api/src/decisioning/`. Submitting an application decides it.

1. The service asks the external services **before** the decision and
   outside any database transaction: screening and the credit bureau, and
   in edition 2.0 also the fraud check and the customer profile service.
2. It builds one **snapshot**: the application's figures, the applicant's
   dates, the product's limits and rates, each service's answer or the
   fact that it did not answer, and the decision date.
3. The **policy**, a pure function, turns the snapshot into a decision:
   knockouts first (any one declines, and no score is calculated), then a
   score, then the outcome, then the reasons to refer an application that
   would otherwise be approved.
4. The snapshot, the policy version, each rule's result and the outcome are
   stored as one **decision record**, which the database will not change.

**Replay** runs a record's own policy version on the record's own inputs
and reports whether the result is the same. A decision can therefore be
explained and checked long after the product, the applicant's file or the
policy has changed.

Policy v1 decides in edition 1.0. Policy v2 decides in edition 2.0: v1
number for number, plus two reasons to refer (a fraud flag, and a declared
income more than 10% above the income on file). v2 is a separate file; v1
is never edited. Two tests hold them together: one requires every number
of v1 in v2, and one decides 73,920 combinations with both and requires
the same result.

A service that does not answer never approves and never by itself
declines: the application is referred with a reason that names the
service, and the decision can be run again.

### 7.2 Review, authority and maker-checker

`apps/api/src/review/`. A referral needs two people.

- The loan officer recommends approval at an amount and a tenor, or a
  decline. The API works out whether the recommendation differs from the
  system's; if it does, a reason code and a rationale are required.
- An approver approves, declines, returns or escalates. Approving and
  declining are allowed only when the amount is within the approver's
  stored authority limit. At the limit is within it; one centavo above is
  refused.
- Whoever made a recommendation cannot act on it. The API compares user
  ids, and a database constraint refuses the row.
- An approver cannot change the terms, and sees an application only once
  it has a recommendation. Before that it is answered as not found.

### 7.3 Booking

`apps/api/src/booking/`. Two steps by two people: loan operations submit,
a supervisor checks, and the check books the loan.

```
check or retry
   |
   1. core banking: open the loan account     (carries the booking's key)
   2. lending checks the answer against the booking
   3. disbursement: release the funds         (same key)
   4. lending checks that answer
   5. one transaction: lock the application, check it still awaits this
      act, store the account, every instalment and the disbursement, set
      BOOKED, write the history
```

- **The services are called outside any database transaction**, and the
  core is asked first. Funds are requested only after lending has
  accepted the account the core opened.
- **Lending holds no formula.** The simulated core calculates the
  schedule; lending verifies it (the same terms, a total that is principal
  plus interest, as many instalments as months, parts that add up) and
  stores what the core returned.
- **Three guards against booking twice.** Both services keep what they
  did under the key and answer a repeat with it. Of two requests at once,
  the row lock lets one store the loan and refuses the other with 409.
  The unique constraints are the last guard. Section 15 says what these
  do not cover.
- **A failure stores nothing.** The application becomes `BOOKING_FAILED`.
  A retry sends the same request with the same key: an account already
  opened is returned, not opened again, and funds already released are
  not released again.
- A simulated **timeout** of a service that changes something does the
  work and loses the answer. That is the case a retry has to survive, and
  the tests exercise it.

### 7.4 The offer, the signature and the checklist (edition 2.0)

`apps/api/src/offers/`.

1. As soon as an application is approved, lending prepares the offer. It
   asks core banking for a quote (no account is opened), the customer
   profile service for the receiving account, and the e-signature service
   to prepare the agreement.
2. The borrower accepts and signs in the app. The e-signature service
   records the signature, and the app tells lending.
3. **Lending takes nobody's word for it.** The acceptance carries nothing.
   Lending asks the e-signature service whether the agreement is signed,
   and by that customer, before it records anything.
4. The **pre-booking checklist** has four lines, each worked out by lending
   from its own records: approval complete, offer accepted, agreement
   signed, receiving account on file. Nobody ticks one. When all four are
   met the application becomes `READY_FOR_BOOKING`.

If a service does not answer while the offer is prepared, the application
stays approved with no offer, its history names the service, and loan
operations press **Prepare the offer**.

### 7.5 The funds reach the borrower's account (edition 2.0)

At the booking check, lending also verifies that the account the core
opened costs what the borrower signed. The disbursement service credits
the savings account at the customer profile service first, and only then
records the release, both under the booking's key. Because each service
does a keyed step once, a retry after any failure does not credit the
account a second time. The tests cover a credit whose answer was lost.

### 7.6 Bank statements (edition 2.0)

`apps/api/src/statements/`. On a referred application a loan officer may
ask the borrower for bank statements. The borrower answers in the app.
Lending then asks the customer profile service for three months of income
into that customer's account and compares the average with the declared
income. The service gives the figures; whether they confirm the income is
lending's rule. The analysis is evidence for the officer's recommendation:
the automated decision is not made again. No file is uploaded or read.

### 7.7 The console follows lending without a reload (edition 2.0)

`apps/api/src/live/`, `apps/backoffice/src/lib/live.ts`.

```
a change in lending
   --> the same transaction issues PostgreSQL NOTIFY
   --> the API's one listening connection receives it on commit
   --> GET /api/changes sends "changed" to signed-in staff (server-sent events)
   --> the console's server relays it to the browser
   --> the page reads its data again, and the API decides what that user sees
```

A notification is delivered when its transaction commits and discarded
when it rolls back, so a change that was rolled back is not announced.
The event the stream sends says that something changed and nothing about
what: the API drops the detail the database notification carries. So
every staff role may listen, and none learns of an application it may not
open.

## 8. Security

- **Passwords** are hashed with scrypt, each with its own salt. Only the
  hash is stored.
- **Sessions.** Sign-in returns a random 32-byte token. The database
  stores only its SHA-256 hash. A session lasts eight hours.
- **The browser never holds the token in script.** The console keeps it in
  an `httpOnly`, `SameSite=Lax` cookie, and every call to the API is made
  by the Next.js server. The cookie is HTTPS-only unless
  `SESSION_COOKIE_SECURE=false`, which is set only for the local run.
- **Every route declares who may call it.** A route with no access rule is
  refused by default, so a new route is closed until someone opens it. A test calls every
  route as every role and with no session, in both editions.
- **A record that is not a role's to see is answered as not found**, not
  as forbidden, so its existence is not disclosed.
- **Rate limit**: requests per client per minute, `RATE_LIMIT_PER_MINUTE`.
- **The borrower's app has its own identity.** Its backend sends a
  credential, `CHANNEL_API_KEY`, as a bearer token, compared in constant
  time. That identity may call only the `/api/channel` routes, and no
  staff role may call those. The credential is never in a browser.
- **What a borrower is told** is built by one function
  (`channel/borrower-view.ts`): a status, never a score, a reason code or
  a staff member's name.
- **The local run is local only.** It uses a known demo password and
  serves the API reference without a session, so `docker-compose.yml`
  publishes every port on `127.0.0.1`. The outside simulated services
  trust each other without authentication for the same reason. A shared
  copy needs its own configuration; the README says which settings.

## 9. External services: ports, adapters and failure

Lending reaches an external service only through an interface in
`packages/contracts`. The implementations are in
`apps/api/src/simulators/`, and a lint rule stops any other module
importing from there, except the root module that binds each port to its
adapter.

**To replace a simulator with a real provider:** write a new adapter that
implements the port in `packages/contracts`; bind it in place of the
simulator; and keep the port's contract, which for a service that changes
something means answering a repeated key with what was done the first
time. Workflow and decision code do not change.

| Port | Edition 1.0 | Edition 2.0 |
|---|---|---|
| Credit bureau | Simulator inside the API | The same |
| Screening (identity, sanctions) | Simulator inside the API | The same |
| Core banking | Simulator inside the API | The same, with a quote for the offer |
| Disbursement | Simulator inside the API | The same; it credits the account at the customer profile service |
| Fraud check | None | HTTP adapter to the process on :4005 |
| Customer profile | None | HTTP adapter to the process on :4004 |
| E-signature | None | HTTP adapter to the process on :4006 |

Everything a simulator returns is labelled simulated, and the label is
carried into the stored record and the console.

**Any service can be made to fail on its next call only**, as an outage
(nothing is done) or as a timeout (for a service that changes something,
the work is done and the answer is lost). The four inside the API are set
on the console's **Simulation** screen; the loan microservice, customer
profile and e-signature on the app's **Simulation** screen; the fraud
check with one `curl` command. Only a step in a flow uses a failure up
(applying, signing, a booking check). A page that refreshes its own data
does not, so a failure waits for the step it was set for. `PROVIDER_TIMEOUT_MS` (three seconds) is how
long lending waits.

The two outside services that keep state, customer profile and
e-signature, keep it in one file each, written whole at every change.
That is safe for one process for each service, which is what runs here.
The fraud check keeps none.

## 10. The staff console

`apps/backoffice/`, Next.js with the App Router.

- Pages are rendered on the server from what the API returns. Forms post
  to server actions, which call the API.
- **The console holds no lending rule.** Each answer from the API says
  what the signed-in user may do with that record, and the console shows
  those acts. Hiding a button is a courtesy; the API refuses the request
  whoever sends it.
- Forms use react-hook-form with Zod for well-formedness only. Amounts are
  formatted with integer arithmetic.
- The console reads the edition from the API's health answer. Edition 2.0
  wears the design of the project's prototype (`prototype-look.css`);
  edition 1.0 keeps its own frame. It draws nothing for a part of the
  product that is not built.

## 11. The borrower's app and the loan microservice

`simulated-borrower-app/`, plain JavaScript with no runtime dependency.

- **The page** (`app/`) shows the customer's savings account and loan
  application, an Apply screen, the offer to accept and sign, the request
  for bank statements, and notifications. The sign-in is a list to choose
  from, and the page says so.
- **The loan microservice** (`loan-service/`) is the page's only backend.
  It adds the income and obligations the customer profile service holds,
  sends the application to lending with a safe-retry key, and relays
  lending's answer in lending's words. It decides nothing: an amount above
  the product's limit is sent, and refused by lending.
- **The stack starts with one application already made**: Joel Reyes's,
  sent once for a database through the loan microservice's own route, so
  that the PRD's F2 begins where the PRD has it, at the referral
  (`app/prepare.js`).

## 12. Configuration

The variables of the API and the console are in committed `.env.example`
files, and the API refuses to start if one of its own is missing or
invalid. The variables of the simulated outside systems are set in
`docker-compose.yml`. The Docker Compose run needs no file: every
variable has a local default. The README has the
[full table](README.md#configuration). The ones that shape the system:

| Variable | Effect |
|---|---|
| `EDITION` | `1.0` (default) or `2.0`. `2.0` switches on the borrower's journey and requires the three service addresses and the channel credential |
| `PROVIDER_TIMEOUT_MS` | How long an external service is waited for |
| `DEMO_PASSWORD` | The seeded users' password, stored only hashed |
| `APP_ENV` | `local`, `test` or `demo`. Only `local` serves the API reference |

## 13. Testing and quality

The project's rule is that every scenario in a spec has a test. The
layers, with the counts of the last full pass recorded in the repository
(commit `1e8196f`, 29 November 2026: 3,536 tests, all passed, none
skipped). The generated report is the authority for these numbers:

| Layer | Tool | Tests | What it proves |
|---|---|---|---|
| API unit | Jest | 860 | The rules in isolation: policies at every boundary, schedules to the centavo, authority, maker-checker |
| API over HTTP | Jest, supertest | 1,250 | Real requests against a real PostgreSQL: every route as every role, every refusal, what the database itself refuses, migrations undone and applied again |
| Console unit | Vitest | 886 | The console's wording, forms and server actions |
| Outside services and borrower's app | Vitest | 313 | Each simulated service, its failure control, the loan microservice, the page's logic |
| Browser, edition 1.0 | Playwright | 87 | The flows in a real browser against the Docker Compose stack, at desktop and phone size |
| Browser, edition 2.0 | Playwright | 140 | The same, starting in the borrower's app: F1 and F2 whole, and each failure with its retry |

- `pnpm qa` runs every layer in order and writes
  `docs/qa/automation-test-report.md` from the runners' result files. The
  report is generated, never edited by hand.
- **CI** (GitHub Actions) runs lint, unit tests, HTTP-level tests and the
  build on every pull request and on `main`. The full browser pass runs
  on GitHub when it is started by hand.
- The project's rule is that a failing test is never skipped, retried or
  weakened to get a pass.

## 14. How a change is made

Behaviour is written first, as an OpenSpec change with scenarios, and
checked by an independent agent before any code. It is then implemented
with a test for every scenario, reviewed against its spec and reviewed as
code, each review by an agent that did not write it, and put through QA.
It is merged only when CI is green and neither review has an open blocker.
[AGENTS.md](AGENTS.md) has the full process, where each kind of change
goes, and the rules that are not negotiable.

GitHub enforces part of this on `main`, by two rulesets. They give nobody
a way to push to it directly, the owner included: a change arrives through
a pull request, and only once CI's `check` job has passed on it. Only the
repository's owner can merge one; the rule names the admin role, which on
a personal account is the owner alone, and an agent that merges does so
with the owner's account, as [AGENTS.md](AGENTS.md) allows. `main` cannot
be force-pushed or deleted. The owner can still change the rulesets
themselves. The reviews are a rule of the process, not one GitHub checks.

## 15. Known limits

Stated where they apply, and gathered in the README under
[What this release does not do](README.md#what-this-release-does-not-do).
The ones that matter technically:

- **Booking is not one atomic step.** The calls to the two services and
  lending's own write are separate. If both services succeed and lending's
  write fails, the next check or retry completes it with the same key;
  nothing does so by itself. A real system would add a reconciliation job.
- **One PostgreSQL instance for each edition and no distributed lock.** The
  row lock and the unique constraints are enough for that, and only for
  that.
- **Customer profile and e-signature keep state in one file each**, which
  limits each to one process.
- **Not load tested.** It is sized for a demonstration. The change stream
  uses one listening database connection for each API process.
- **No metrics, tracing or alerting.** The APIs and the simulated services
  each have a health check, and every process writes to its standard
  output; nothing collects either.
- **Nothing is purged or archived.** Case history and decision records are
  permanent by design, and there is no retention policy.
- **No documents.** No file is uploaded, generated or read. An agreement
  is a record that an envelope was sent and signed at a simulated service.
- **A demo sign-in**: one shared password, no single sign-on, no second
  factor, one tenant.
- **Nothing after booking**: no repayments, collections or closure, and a
  booking cannot be cancelled.
- **One product, and no configuration screens.** Limits and rates are
  seeded data; the decision policy is code with a version.
- **No hosted deployment.** The run is local, with one command. A shared
  copy needs the settings the README names.
