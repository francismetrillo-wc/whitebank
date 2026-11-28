## Why

The finished build ("1.0") carries a personal loan from a staff member's
application form to a booked loan. The PRD's first flow, F1, begins and
ends somewhere else: the application "arrives from the mobile app with
consent recorded; known data pre-filled from core", fraud and income checks
run with the others, the borrower "accepts the offer and e-signs", loan
operations "sees the case pass the pre-booking checklist", and the funds
are disbursed "to the borrower's account". Of F1's twenty steps 1.0 shows
ten, two in part and eight not at all, and every one it does not show is a
step where another system acts.

The engineer has decided to show the whole of F1, and F2 the same way, by
adding the systems around lending as simulations that run as their own
processes: a borrower's app, the app's own backend, a customer profile
service, a fraud check and an e-signature service. That build is "2.0". It
is added beside 1.0, not in place of it: one command starts both, each with
its own address and its own database, so a reviewer can use either.

The brief is explicit that this is a simulation and nothing more: "Build
every external service as a simulation within your own solution, and do not
call a real provider's API", and "This challenge is strictly web only: do
not build a mobile app". The borrower's app is therefore a web page,
labelled as a simulation of the WhiteBank app, and every service it or
lending talks to lives in this repository.

## What Changes

- **Two editions from one codebase.** The API reads `EDITION`, `1.0` or
  `2.0`, `1.0` when unset. In `1.0` nothing below exists: the routes answer
  not found, the policy is v1, and an approved application goes to booking
  as it does today. The existing specs, tests and browser tests describe
  edition 1.0 and pass unchanged.
- **One command starts both.** `docker compose up --build` starts the 1.0
  system as today (console 3000, API 3001) and the 2.0 system beside it
  (console 4000, API 4001, its own PostgreSQL), with the borrower's app
  (4002), the loan microservice (4003), the customer profile service
  (4004), the fraud check (4005) and the e-signature service (4006).
- **A simulated borrower's app.** A page of plain HTML, CSS and JavaScript
  drawn as the WhiteBank app, with Maria Santos already signed in and a
  "signed in as" switch to the other seeded customers. It has a dashboard
  (savings account, balance, latest transactions, the loan application, the
  loan), an Apply flow (amount, tenor, three consents), an offer screen
  already filled in, and notifications. It lives in
  `simulated-borrower-app/` at the repository root.
- **A loan microservice.** The app's own backend, at its own address. It
  holds the app's credential for lending, so that none is in the browser,
  and holds no lending rule: it completes an application with the
  customer's profile and relays it, and relays lending's answers as they
  are.
- **A customer profile service.** Holds each customer's monthly income,
  monthly obligations and savings account with its balance. The loan
  microservice reads it to complete an application; lending reads it for
  the income check and for the account that receives the funds; the
  simulated disbursement service credits it.
- **An application can arrive from the app.** A seeded identity, "WhiteBank
  app (simulated)", may submit an application on a customer's behalf and
  nothing else. The application records its channel (`STAFF_ASSISTED` or
  `WHITEBANK_APP`), is validated by the same rules as a staff member's, and
  carries a safe-retry key so that a repeat creates no second application.
- **Policy version 2**, current in edition 2.0 only. It is v1 with two more
  referral triggers: a flag from the fraud check, and a declared income
  more than 10% above the income on file. A fraud check or a customer
  profile service that does not answer refers the application, as the
  bureau does. Records made under v1 replay under v1.
- **Offer, disclosure and e-signature.** In 2.0 an approved application is
  offered to the borrower before it can be booked. Lending asks the
  simulated core for the cost of the loan, the customer profile service for
  the receiving account and the e-signature service to prepare the
  agreement. The borrower accepts and signs in the app; lending asks the
  e-signature service whether the agreement is signed before it records
  anything. The signed agreement is listed under Documents: a reference and
  a time, marked simulated, with no file.
- **Pre-booking checklist.** Four lines worked out by lending from its own
  records: approval complete, offer accepted, agreement signed, receiving
  account on file. It runs when the borrower signs, is saved in the case
  history, and booking is refused until every line passes.
- **Release to the borrower's account.** The booking names the receiving
  account; the simulated disbursement service credits it at the customer
  profile service exactly once, also when a booking is retried. The
  borrower sees the balance rise, a "Loan proceeds" line and the loan.
- **Every simulated service can be made to fail once.** Each of the new
  services answers its next call with an outage (503 at once) or a timeout
  (silence until the caller gives up and reports 504), then answers
  normally again. The loan microservice, the customer profile service and
  the e-signature service are set from a page of the borrower's app; the
  fraud check from the command line.
- **Console (2.0).** A Channel column and line, the fraud and income rules
  on a decision, the offer with its cost, Documents, the pre-booking
  checklist, the receiving account on a booked loan, and an "Edition 2.0"
  mark.

## Capabilities

### New Capabilities
- `system-editions`: the two editions, what each switches on, and the one
  command that starts both systems.
- `channel-intake`: the channel identity, an application submitted by the
  app on a customer's behalf, its safe-retry key, the channel recorded on
  every application, and what the channel may read.
- `borrower-offer`: the offer and its cost, the agreement and its
  signature, acceptance, Documents and the pre-booking checklist.
- `standalone-simulated-services`: the customer profile service, the fraud
  check and the e-signature service, each a process of its own with a
  one-call failure control.
- `simulated-borrower-app`: the page and the loan microservice behind it.

### Modified Capabilities
- `credit-decision`: policy version 2 and its two triggers, added beside
  v1. In edition 2.0 the added requirements apply in place of the order of
  codes in "Reason codes" and of the version an earlier scenario names.
- `booking`: in edition 2.0 a booking needs a passed checklist, names the
  receiving account, and fails when the account the core opens costs
  something other than what the borrower signed. The added requirements
  apply in place of the statuses of "Submitting a booking", the order of
  "A booking act needs an application that can be booked" for a
  submission, and the approved step of "The application states what the
  caller may do about booking", and say so.
- `simulated-services`: the simulated core quotes a loan without opening
  an account, and the simulated disbursement service credits the receiving
  account.
- `case-history`: entries for an application's arrival from the app, an
  offer prepared or not prepared, an offer accepted and signed, and the
  checklist passed. In edition 2.0 an arrival is one entry in place of a
  creation and a submission, and the summaries of a decision and of a loan
  booked name the policy version and the receiving account.

No existing requirement is rewritten. An existing requirement describes
both editions unless an added one says that it applies in its place in
edition 2.0; besides those above, `channel-intake` does so for
`staff-access` "Sessions" and `loan-applications` "Capturing is for loan
officers…" on the channel routes, and `standalone-simulated-services` for
`simulated-services` "Console simulation controls". An approved
application keeps its status while its offer awaits the borrower, so the
requirements about the status after an approval hold in both editions.

## Impact

- **API** (`apps/api`): `EDITION` and the addresses of the three outside
  services in `config`; a `channel` module (identity, intake, the
  borrower's view); an `offers` module (offer, acceptance, checklist,
  documents); `decisioning/policy/policy-v2.ts` beside v1 and a registry
  that picks by edition; `booking` reads the checklist and carries the
  receiving account; `auth` accepts the channel's service credential.
  New routes, all answering not found in edition 1.0:
  `POST /api/channel/applications`,
  `GET /api/channel/customers/:customerReference/applications`,
  `POST /api/channel/applications/:id/offer/acceptance`,
  `POST /api/applications/:id/offer`.
- **Contracts** (`packages/contracts`): `FraudCheckPort`,
  `CustomerProfilePort`, `ESignaturePort`; `LoanQuotePort` for the core's
  quote;
  an optional receiving account on a release and its receipt.
- **Simulators** (`apps/api/src/simulators`): adapters that reach the three
  outside services over HTTP, a quote in the simulated core, and the credit
  step in the simulated disbursement service.
- **Database**: one migration. `applications.channel` and
  `channel_idempotency_key`; `applicants.core_customer_reference`; an
  `offers` table; one more status (`READY_FOR_BOOKING`); the receiving
  account on `bookings`, on `disbursements` and on the simulator's release
  table; the channel identity's row.
- **New packages**, plain JavaScript on Node's standard library with no
  runtime dependency: `simulated-borrower-app/app`,
  `simulated-borrower-app/loan-service`,
  `simulated-services/customer-profile`, `simulated-services/fraud-check`,
  `simulated-services/e-signature`, and `simulated-services/kit` (the HTTP
  server, the failure control and the file store they share).
- **Console** (`apps/backoffice`): the pages named under What Changes.
- **Compose, CI and QA**: eight more services in `docker-compose.yml`;
  the new packages in the workspace, so CI lints and tests them; browser
  tests of the 2.0 journeys in `qa/tests`, beside the 75 that keep testing
  1.0.
- **Decision**: ADR-005, the two editions and the outside simulated
  services. It amends ADR-002 R6 (status 503, for one case) and ADR-004
  R2, R3 and R9 (a quote carries no key and no date; a file store stands
  for a unique constraint in a service with no database).
- **PRD references**, each delivered in part and as a simulation:
  LND-INT-002 (pre-fill from core), LND-INT-006 (consent with timestamp,
  terms version and channel), LND-IH (fraud and income adapters, simulated
  providers and failure switches), LND-DOC-004 and LND-DOC-005 (agreement
  and e-signature, without a file or a certificate), LND-BKG-001
  (pre-booking checklist), LND-BKG-003 (disbursement to the borrower's
  account).
- **Out of scope, deferred**: a real sign-in for the borrower; declining,
  withdrawing or expiring an offer; a signature taken by staff in person;
  a document file, template or certificate; document upload, OCR and
  checklists of received documents (LND-DOC-001 to 003, 006, 007); bank
  signatories; split or third-party disbursement; repayments; any change
  to edition 1.0's behaviour.

## Assumptions

Each is the engineer's to accept or change.

1. The channel is called `WHITEBANK_APP` and its identity "WhiteBank app
   (simulated)", not "mobile app": the brief forbids building a mobile app,
   and the page is a web page that stands in for one.
2. The borrower's sign-in is simulated. The page names the customer it
   acts as, and the loan microservice believes it. Every port is published
   on 127.0.0.1 only; this is not an authentication scheme.
3. All five seeded applicants are customers in the customer profile
   service, with the income and obligations lending has on file for them,
   so the switch can show each path. Maria Santos starts with ₱42,350.75
   and Joel Reyes with ₱8,120.40.
4. A repeated safe-retry key returns the application first made with it,
   whatever the repeat carries. The key is not compared with the content.
5. The borrower's app shows where an application stands (received, offer
   ready, signed, released, or closed as not approved) and never a score,
   a reason or a rule.
6. In edition 2.0 every approved application is offered to the borrower,
   whichever channel it came through. An application captured by staff is
   signed in the app too.
7. An offer needs an account to pay into. A customer with no account on
   file gets no offer, and the application stays approved, saying why.
8. An offer cannot be declined, withdrawn or changed, and does not expire.
9. The quote gives amounts and no dates: an instalment's date depends on
   the day the account is opened, which is the day of booking.
10. The e-signature service's failure control is on the borrower's
    simulation page with the loan microservice's and the customer profile
    service's. The fraud check has no page and is set by a command.
11. The outside services keep their state in a file each, on a volume, so
    a restart keeps a balance and a signature. `docker compose down -v`
    clears them with the databases.
12. The outside services and the borrower's app are plain JavaScript,
    outside the reference stack, on purpose: they stand for systems that
    are not lending, and the engineer asked for the app to be plain HTML,
    CSS and JavaScript. Lending itself stays on the reference stack.
13. The staff console's simulation page keeps showing the four services
    inside lending and nothing else.
14. The work is delivered in four pull requests, each of which leaves
    `main` green and edition 1.0 untouched: (A) the two systems and
    arrival from the app; (B) policy version 2; (C) offer, signature and
    checklist; (D) release to the account. The change is archived with the
    last.
