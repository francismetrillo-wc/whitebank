## Context

Edition 1.0 is merged, tested and backed up (`backup/1.0`). Lending is a
NestJS API with a Next.js console; every external service is a simulator
inside the API process, bound to a port in `packages/contracts` by the
simulators module (ADR-003 R8). A decision is a pure, versioned function of
a stored snapshot (ADR-003). A booking is idempotent end to end (ADR-004).
Every rule is enforced in the API (ADR-002).

This change adds the systems around lending as simulations that run on
their own, and the steps of F1 and F2 that pass through them. It must not
change what edition 1.0 does.

## Goals / Non-Goals

**Goals**
- F1 and F2 can be shown whole, starting in a borrower's app and ending
  with the funds in the borrower's account.
- Edition 1.0 keeps working, at its own address, exactly as merged.
- Each new simulated service can fail once, as an outage or a timeout, and
  every retry is safe.
- Lending remains the only place a lending rule is decided.

**Non-Goals**
- A real borrower sign-in, a mobile app, a document file, or any call to a
  real provider or sandbox.
- Changing v1, the 1.0 booking flow, or any existing requirement.
- Production concerns for the outside services (authentication between
  them, scaling, a database).

## Decisions

### D1. One codebase, an `EDITION` switch, two running systems

`EDITION` is `1.0` or `2.0`, `1.0` when unset, read once at start-up and
validated like every other variable. It is recorded as ADR-005.

- **What the switch does.** In edition 2.0 and not in 1.0: the current
  policy is v2; a decision also asks the fraud check and the customer
  profile service; the channel and offer routes exist; the channel
  identity is seeded and its credential accepted; an approval is followed
  by an offer; an application carries its offer, documents and checklist;
  a booking starts from `READY_FOR_BOOKING` and carries a receiving
  account. That is the whole list, and ADR-005 states it. One provider,
  `Edition`, reads the variable; everything else asks it.
- **Routes.** A 2.0 route in edition 1.0 answers 404 `/problems/not-found`
  before anything else is looked at, the role included, so that 1.0 does
  not reveal what it lacks.
- **One schema.** Both systems run the same migrations. What 2.0 adds is
  new nullable columns, a new table and wider CHECK constraints; 1.0 never
  writes them.
- **Why a switch and not a branch or a fork.** One codebase keeps one set
  of fixes and one CI. The existing 1,958 tests run with the switch at
  `1.0` and are the proof that 1.0 did not move.
- **Why default `1.0`.** A forgotten variable gives the proven behaviour.
  `2.0` also requires the three service addresses and the channel
  credential, and start-up fails without them.

The health answer gains `edition`. The console reads it from there and
shows "Edition 2.0" in the header in 2.0; in 1.0 the header is unchanged.

### D2. Where the new code lives

```
apps/api, apps/backoffice, packages/contracts   lending (reference stack)
simulated-borrower-app/
  app/             the page: HTML, CSS, JavaScript, served as files
  loan-service/    the app's backend ("loan microservice")
simulated-services/
  kit/             shared: HTTP server, failure control, file store
  customer-profile/
  fraud-check/
  e-signature/
```

The five runnable packages are plain JavaScript (ES modules, `// @ts-check`
with JSDoc types) on Node 22's standard library, with no runtime
dependency and no build step. They are linted with the workspace's ESLint 9
and tested with Vitest, which the workspace already has and whose result
file the QA report already reads. They are workspace packages, so
`turbo run lint test` covers them in CI.

Alternative considered: NestJS services. Rejected: they would look like
lending, cost a build and a Dockerfile each, and the point of these
packages is to be visibly something else.

### D3. Ports and adapters for the outside services

Three ports are added to `packages/contracts`:

- `FraudCheckPort.check(subject)` returns `{ provider, flagged }`.
- `CustomerProfilePort.getProfile(customerReference)` returns
  `{ provider, customerReference, monthlyIncomeCentavos,
  monthlyObligationsCentavos, account: { accountReference } | null }`.
- `ESignaturePort.prepare({ idempotencyKey, applicationReference, signer })`
  returns `{ provider, envelopeReference }`, and
  `ESignaturePort.getEnvelope(envelopeReference)` returns
  `{ provider, envelopeReference, signed, signedAt, signatureReference,
  signerReference }`.

The core's quote is a port of its own, `LoanQuotePort.quoteLoan({
principalCentavos, tenorMonths, monthlyRateBp })`, bound to the same
simulated core, so that nothing written against `CoreBankingPort`,
existing tests' stand-ins included, changes. It returns the interest, the total to repay, the number
of instalments, the regular instalment and the last instalment. It opens
nothing, belongs to no booking, and takes no key and no date. ADR-004 R2
and R9 say every call to core banking carries the booking's key and the
date of the call; they were written when the only call opened an account.
ADR-005 amends both to "every call that opens or changes something", and
ADR-004 gets an "(Amended …)" line, as ADR-002 has.

`ReleaseFundsRequest` gains an optional `receivingAccountReference`, and
`DisbursementReceipt` returns it (null when none was given).

The adapters for the three outside services live in
`apps/api/src/simulators` and are bound in the simulators module, like
every other adapter (ADR-003 R8). Each makes one HTTP call with a deadline
of `PROVIDER_TIMEOUT_MS`, and maps the outcome onto what `askProvider`
already understands: 503 is `ProviderUnavailableError('…', 'OUTAGE')`, a
deadline passed is `'TIMEOUT'`, anything else that is not a well-formed
answer is thrown and becomes `'ERROR'`. Lending code still sees a port and
an `Asked<T>` and nothing of HTTP.

The simulated disbursement service's credit (D10) is one simulator calling
another: a small client in the simulators folder, not a port, because no
lending module ever asks for a credit.

"Never call a real provider" (AGENTS.md) holds: the addresses are those of
services in this repository, set in the compose file.

### D4. The channel identity is a service credential, not a session

The loan microservice calls lending with `Authorization: Bearer <key>`,
where the key is `CHANNEL_API_KEY`, at least 32 characters, of those a
bearer token may carry (letters, digits, `-` and `_`), set on both sides
by the compose file. The authentication guard compares it in
constant time and, on a match, sets the request's user to the seeded
channel identity (`whitebank.app`, "WhiteBank app (simulated)", role
`CHANNEL_APP`). Anything else is looked up as a session, as today.

- `CHANNEL_APP` is not in `STAFF_ROLES`, so `@AnyRole()` (any staff member)
  does not admit it. Only routes that declare `@Roles('CHANNEL_APP')` do,
  and those admit no staff role. Access stays denied by default (ADR-002
  R1).
- The identity has no password and cannot sign in: sign-in answers it as
  it answers an unknown username.
- It is a row in `users` because an application's `created_by` is a user,
  and the case history names who acted.
- In edition 1.0 the row is not seeded and the key is not read.

Alternative considered: the app signs in like staff and holds a session.
Rejected: a session expires after eight hours, and a second password would
sit beside the demo password with a different purpose.

### D5. An application from the app

`POST /api/channel/applications` creates and submits in one request,
because an application from the app is complete when it arrives. It runs
the same checks as a staff member's draft and submission, in the same
service functions, then the decision, as a submission does today. As
today, a decision that cannot run is a server failure, status 500, and
leaves the application `SUBMITTED`; the app's repeat with the same key
then finds it and answers 200.

- **The customer** is named by core customer reference (`CUS-0001`). Each
  seeded applicant has one (PRD data model: a party is "linked to core
  customer ID when known"). An unknown reference is 422
  `/problems/unknown-applicant`.
- **The safe-retry key** is the `Idempotency-Key` header: 1 to 100
  printable ASCII characters, required. It is stored on the application
  under a unique constraint (ADR-002 R7). A request whose key exists
  for the same customer returns that application with 200 and writes
  nothing. Two that arrive together: one inserts, the other meets the
  constraint and returns the first. A key belongs to one customer: one
  that was used for another customer is refused with 409
  `/problems/safe-retry-key-reused`, and tells nothing of the application
  it made. (An independent review found the first build returning one
  customer's application to another.)
- **Created** answers 201; a repeat answers 200.
- **Channel.** `applications.channel` is `STAFF_ASSISTED` for everything
  created through the staff routes (the column's default, so 1.0's rows
  have it) and `WHITEBANK_APP` here. A trigger refuses a change to it.
- **Consent** is recorded as today at submission: the three consents, the
  time and `TERMS_VERSION`. The channel is the third fact LND-INT-006 asks
  for.

`GET /api/channel/customers/:customerReference/applications` returns that
customer's applications from every channel, newest first, each as a
borrower's view: reference, channel, requested amount and tenor, a
borrower status, the times of its milestones, the offer once prepared and
the loan once booked. It never carries a decision, a score, a reason, a
recommendation or a staff name.

| Lending state | Borrower status |
|---|---|
| `SUBMITTED`, `REFERRED`, `RECOMMENDED`, `ESCALATED`; `AUTO_APPROVED` or `APPROVED` with no offer | `RECEIVED` |
| `AUTO_APPROVED` or `APPROVED` with an offer awaiting the borrower | `OFFER_READY` |
| `READY_FOR_BOOKING`, `BOOKING_PENDING_CHECK`, `BOOKING_FAILED` | `SIGNED` |
| `BOOKED` | `RELEASED` |
| `DECLINED` | `NOT_APPROVED` |

Every part of the view that a simulated service produced (the cost, the
receiving account, the envelope, the loan, the release) names its provider
and the mode `simulated`, as the staff's view does.

A draft is not returned: it is staff's unfinished work.

### D6. Policy version 2

`policy-v2.ts` sits beside `policy-v1.ts`, which is not edited, not even
to export a helper (ADR-003 R3). v2 is a file that stands on its own: it
copies v1's rules and numbers and adds to them. Two tests hold the copy to
the original. One requires every number of v1 to be in v2, equal. The
other runs 73,920 combinations through both, with a clear fraud answer and
an income on file equal to the declared one, and requires of v2 v1's
result but for the version and the two extra rules. Its values sit on v1's
lines and one step to each side: the ages 21 and 65, debt at 20%, 30%, 40%
and 50% of income, the bureau scores 620, 660, 700 and 740, the automatic
approval limit, and the ten-year cap on years with the employer. It also
requires that the combinations reach every outcome, every grade and every
line of points the scorecard has. (The first version of this test had
6,048 combinations and reached too few of those lines; both independent
reviewers of pull request B said so.) That test is what "decides exactly as v1
does" means. v2 adds:

- inputs `fraud: Asked<FraudResult>` and
  `incomeOnFile: Asked<{ monthlyIncomeCentavos }>`;
- trigger `FRAUD_FLAG`, code `R-FRAUD-FLAG`, "The fraud check raised a
  flag.";
- trigger `INCOME_MISMATCH`, code `R-INCOME-MISMATCH`, "Declared income is
  more than 10% above the income on file.", decided on whole centavos as
  `declared × 100 > onFile × 110`, so exactly 10% above is not a mismatch;
- codes `R-FRAUD-UNAVAILABLE`, "The fraud check did not answer.", and
  `R-PROFILE-UNAVAILABLE`, "The customer profile service did not answer.".

Everything else in v2 is v1's, number for number. The order of codes is
v1's with the new ones in their groups: services that did not answer in
the order bureau, screening, fraud, profile; triggers in the order
identity, fraud, thin file, debt, income, amount.

A service that does not answer is handled as v1 handles it (ADR-003 R7):
the knockouts that can be evaluated are, no score is calculated, the
application is referred with one code for each service that did not
answer, and the record is incomplete, so the decision can be run again.

The registry holds both versions in both editions. `current()` is v1 in
edition 1.0 and v2 in 2.0. A replay uses the record's own version, so a
v1 record replays under v1 in a 2.0 system.

The decision service asks the fraud check and the customer profile service
in the same phase as the bureau and the screening service, in parallel,
outside any transaction (ADR-003 R6), and only in edition 2.0.

The new triggers put no cap on the recommended terms.

### D7. The offer

In edition 2.0 an approval is followed by an offer. An approved
application keeps its status, `AUTO_APPROVED` or `APPROVED`, while its
offer awaits the borrower, so that every existing requirement about the
status after an approval stays true. One status is added,
`READY_FOR_BOOKING`, with the moves `AUTO_APPROVED → READY_FOR_BOOKING`,
`APPROVED → READY_FOR_BOOKING` and
`READY_FOR_BOOKING → BOOKING_PENDING_CHECK`. They are a second table,
`EDITION_2_MOVES`, beside the first, which is left as it is, so that the
existing tests of the first ("an approval goes only to booking") still
say what edition 1.0 does. A service asks for a move in its edition.

Alternative considered: a status `OFFER_PENDING` between approval and
acceptance. Rejected: it would change what six existing requirements say
an approval leaves behind, for a fact the offer already records.

**Preparing.** After the transaction that approved an application has
committed (a decision's, at submission or run again, or an approver's),
the same request prepares
the offer:

1. first look, no lock: approved, no offer yet;
2. ask, outside any transaction and in parallel: the core for a quote, the
   customer profile service for the receiving account;
3. only if both answered and there is an account: ask the e-signature
   service to prepare the agreement, with the offer's key;
4. in one transaction: lock the application, check it is still approved
   with no offer, insert the offer and write the history entry. The
   status does not change.

If a service does not answer, or there is no account, nothing is stored
but a history entry saying which and why, the application stays approved,
and the request that approved it still succeeds. The application then
states `canPrepareOffer`, and `POST /api/applications/:id/offer` (loan
operations or supervisor, who "generate documents" in the PRD) tries
again. This is the pattern a decision that did not run already follows.

The offer's key is made before step 3 and derived from the application's
id, so a second attempt asks for the same envelope and the e-signature
service returns the one it made.

**The `offers` table.** One per application (unique), with the tenant
identifier every lending record has. The key; the amount,
tenor and rate copied from the approved terms; the quoted interest, total,
regular and last instalment and number of instalments; the receiving
account reference; the envelope reference; each provider's name and mode;
when prepared; and, written once, when accepted, when signed, the
signature reference and the checklist as it stood. A trigger keeps
everything but the acceptance fields, lets those be written once, and
refuses DELETE and TRUNCATE, as the bookings table's does. The four
acceptance fields are all set or all null, by a CHECK.

**Answer checks.** A quote agrees when its total is the principal plus its
interest, its instalments number the tenor, and the regular instalment
times one fewer than the tenor plus the last instalment is the total. An
envelope reference and a signature reference are 1 to 100 printable ASCII
characters; a signing time is a UTC instant. An answer that is not well
formed is treated as no answer.

### D8. Accepting and signing

`POST /api/channel/applications/:id/offer/acceptance`, channel identity
only, no body.

1. First look, in this order: not found, or a draft, 404;
   `READY_FOR_BOOKING` or later on the booking path answers 200 with the
   borrower's view and changes nothing (the safe repeat); anything else
   but an approved application whose offer awaits the borrower is 409.
2. Outside any transaction: ask the e-signature service for the envelope.
3. No answer, or one not well formed: 503
   `/problems/service-unavailable`, nothing stored, safe to repeat. The
   envelope is not signed, or is signed by someone other than the
   application's customer: 422 `/problems/agreement-not-signed`.
4. In one transaction: lock and look again. If another request has
   accepted meanwhile, answer 200 as in step 1 and write nothing.
   Otherwise write the acceptance fields and the checklist on the offer,
   set `READY_FOR_BOOKING`, and
   write two history entries: the offer accepted and the agreement signed
   (the channel identity, on the customer's behalf, marked simulated), and
   the checklist passed (the system).

Lending never takes the app's word that an agreement is signed: the fact
comes from the e-signature service.

503 is new to lending's refusals. ADR-005 adds it to ADR-002 R6's list for
one case: an act that needs an outside answer to be recorded at all, that
got none, and that stored nothing. ADR-002 R6 itself gets an "(Amended …)"
line naming this change, so the two decisions do not disagree.

### D9. The pre-booking checklist

A pure function of the application and its offer, in `offers`, returning
four lines, each `{ id, label, met, detail }`:

| Line | Met when |
|---|---|
| `APPROVAL` | the application was approved; detail names the approver, or the policy |
| `OFFER_ACCEPTED` | the offer has an acceptance time |
| `AGREEMENT_SIGNED` | the offer has a signature reference and time |
| `RECEIVING_ACCOUNT` | the offer names an account |

It is returned on every application a 2.0 system returns to staff from
approval onwards. It is evaluated at acceptance and stored on the offer.
It is evaluated again inside the transaction that submits a booking
(ADR-002 R2): in 2.0, submitting needs `READY_FOR_BOOKING` and four lines
met. An approved application whose checklist is not passed
(`AUTO_APPROVED` or `APPROVED`, or one that is `READY_FOR_BOOKING` whose
stored offer no longer bears it out) is refused with 422
`/problems/checklist-not-passed`, listing the lines not met, after the
refusals for the role, the request, a missing application and a status
past the submission. Nobody ticks anything, and no route takes a
checklist.

### D10. Release to the borrower's account

Submitting a booking in 2.0 copies the offer's receiving account onto the
booking. Checking it passes the account to the disbursement port. The
simulated disbursement service then, in this order:

1. takes its failure switch, as today (an outage does nothing);
2. credits the account at the customer profile service, with the
   booking's key;
3. records the release, with the account, under the same key;
4. answers, or on an armed timeout does not.

Both steps are idempotent on the key, so any retry converges: an account
is credited once and a release recorded once (ADR-004 R3). If the credit
gets no answer the service reports itself unavailable and the booking
fails at the disbursement service, as it does today. A credit refused
because the account does not exist is a release refused, as an unusable
amount is today.

Lending's agreement checks gain two (ADR-004 R10): the receipt names the
account the booking asked for; and the account the core opened costs what
the borrower signed, that is, its total to repay equals the offer's. A
disagreement fails the booking, as the existing ones do.

`bookings`, `disbursements` and the simulator's release table gain the
receiving account, null in edition 1.0. The bookings trigger keeps it as
it keeps the terms: a changed receiving account would send the funds
elsewhere.

The words are kept apart everywhere: the *loan account* is the one the
core opens (`accountReference`, as today); the *receiving account* is the
borrower's deposit account (`receivingAccountReference`).

### D11. The outside services

Each is one process built on `simulated-services/kit`:

- **Server.** `node:http`, JSON in and out, a small router, request bodies
  capped at 10 kB, unknown routes 404, wrong methods 405, malformed JSON
  400. Every answer carries `provider: { provider, mode: 'simulated' }`.
- **Failure control.** `GET /control` and `PUT /control` with
  `{ nextCall: 'OK' | 'OUTAGE' | 'TIMEOUT' }`. The setting is used up by
  the next call to any other route but `/health`. An outage answers 503 at
  once and does nothing. A timeout does the work the call asked for and
  never answers; the connection is closed after 60 seconds or when the
  caller goes. This is what ADR-004 R8 already says of the simulators
  inside lending.
- **Store.** One JSON file in `DATA_DIR`, read at start, written whole to a
  temporary file and renamed on every change, synchronously. A process
  handles one request's change at a time, so "exactly once" needs no lock:
  the key is looked up and the change written in one synchronous step.
  ADR-004 R3 asks a simulated provider for a unique constraint on its key;
  ADR-005 states this store as the equivalent for a service with no
  database, and its limit: one process. A test may start a service on a
  data file it wrote itself, which is how a customer with no account is
  made.
- **Customer profile** (4004). `GET /customers`,
  `GET /customers/:reference` (name, income, obligations, account with
  balance and its twenty latest transactions),
  `POST /accounts/:reference/credits` with
  `{ idempotencyKey, amountCentavos, description }`: 201 the first time,
  200 with the same transaction for a key already used, 404 for an unknown
  account, 400 for an amount that is not a whole number of centavos above
  zero or a key that is not 1 to 100 printable ASCII characters.
- **Fraud check** (4005). `POST /checks` with a subject: always
  `{ flagged: false }`.
- **E-signature** (4006). `POST /envelopes` (idempotent on its key;
  `ENV-` and six digits), `GET /envelopes/:reference`,
  `POST /envelopes/:reference/signature` with the signer's reference:
  signs once (`SIG-` and six digits, a time), returns the same signature
  to a repeat, and refuses a signer who is not the one the envelope was
  prepared for with 422.

There is no authentication between these services. They are published on
127.0.0.1 only, like everything in the compose file.

### D12. The loan microservice and the page

The loan microservice (4003) serves JSON to the page (4002, another
origin, allowed by CORS for that origin only) and calls three systems: the
customer profile service, the e-signature service and lending.

| Route | What it does |
|---|---|
| `GET /customers` | the customers for the switch, from the profile service |
| `GET /customers/:c/dashboard` | profile and account from the profile service; applications from lending; notifications derived from the applications' milestones |
| `POST /customers/:c/applications` | reads the profile, then submits to lending with the page's `Idempotency-Key` |
| `POST /customers/:c/applications/:id/offer/acceptance` | has the e-signature service record the signature, then tells lending |
| `GET /simulation`, `PUT /simulation/:service` | reads and sets the failure control of itself, the profile service and the e-signature service |

It holds `CHANNEL_API_KEY` and no rule. It validates nothing about a loan:
an amount lending would refuse is sent, and lending's refusal is relayed
with its status and its sentence. A service that answered 503 is relayed
as 503 naming it; one that did not answer in time as 504 naming it. The
wait is 3 seconds for the customer profile service and the e-signature
service, and 15 for lending (`LENDING_TIMEOUT_MS`), because lending may
itself wait 3 seconds for each of the services a decision and an offer
ask. A 504 naming lending can mean lending finished after the wait; the
same key then finds the application. The page itself waits 18 seconds
for the loan microservice, longer than that, so that a slow answer is
reported by the service that knows what happened.

The page keeps nothing but the customer it acts as and which notifications
have been seen (`localStorage`, optional). It makes the safe-retry key
when the Apply screen opens and keeps it until lending has answered, so
pressing Apply again after a timeout cannot make a second application. It
asks for the dashboard every three seconds. Money arrives as whole
centavos and is formatted with integer arithmetic (ADR-001 R6).

Signing is safe to repeat at every step: the e-signature service returns
the signature it has, and lending's acceptance answers an accepted offer
with 200.

### D13. Compose

`docker-compose.yml` gains `db-v2` (its own volume), `api-v2`,
`backoffice-v2`, `borrower-app`, `loan-service`, `customer-profile`,
`fraud-check` and `e-signature`. `api-v2` and `backoffice-v2` reuse the
images `api` and `backoffice` build. Every port is published on 127.0.0.1.
The five plain packages share one small image (`node:22-alpine`, the
package copied in). `pnpm dev` keeps starting 1.0 only.

### D14. Tests

- **Unit** (Jest): `policy-v2.spec.ts` for every new boundary, and v1's
  spec unchanged; the checklist; the answer checks; the borrower status.
- **HTTP-level** (Jest and supertest): new files start the API with
  `EDITION=2.0` through the existing `startApi` override, and start the
  three outside services as child processes on free ports with a fresh
  data directory, so the adapters are tested against the real services.
  Failures are armed through each service's own control route. Existing
  files are not edited, and one new test proves every 2.0 route answers
  404 in edition 1.0.
- **Outside packages** (Vitest): each service through its HTTP interface,
  the kit's failure control and store, the loan microservice against
  stand-ins for the three systems it calls, and the page's own logic
  (formatting, the key, the notifications).
- **Browser** (Playwright): new projects against 4000 and 4002, at desktop
  and at phone size: F1 from the app to the balance, F2 with Joel, each
  failure and its retry, the income mismatch, an amount outside the
  limits. The 75 existing tests keep running against 3000.
- The access matrix test reads the README's route table and gains the
  channel identity and the four routes.

## Risks / Trade-offs

- **Time.** Three days remain and this is the largest change yet. →
  Four pull requests, each complete in itself; edition 1.0 is never at
  risk, and a pull request that does not land leaves the earlier ones
  usable. D is the first to drop.
- **A switch can leak.** A 2.0 path could run in 1.0. → One place reads
  the switch; a test calls every 2.0 route in 1.0; all existing tests run
  at `1.0`.
- **Two stores for one fact.** Income is in lending's applicant record and
  in the customer profile service. → That is the point of the income
  check; the seeds are equal and a test compares them.
- **One-shot failure controls are shared.** A failure armed at the
  customer profile service is used by whichever call comes next, a
  dashboard poll included. → The page pauses its polling while a failure
  is armed there, and the README says so.
- **File store.** Not safe for two processes. → One process per service,
  stated in ADR-005 as a limit of a simulation.
- **No authentication between simulated services.** → Local only, stated,
  and nothing in lending relies on it: lending authenticates the channel
  and verifies the signature itself.
- **The credit and the release are two steps.** A crash between them
  leaves an account credited and no release recorded. → A retry with the
  same key completes it and credits nothing more.

## Migration Plan

One migration, additive: columns with defaults or nulls, a new table,
wider CHECK constraints, a trigger. It runs in both systems. Rolling back
is the migration's `down`, and `backup/1.0` is the build before any of it.
Each pull request is merged only with CI green on its head commit and both
independent reviews clear, then CI on `main` is checked.

## Open Questions

None that block. The assumptions in the proposal are the engineer's to
change.
