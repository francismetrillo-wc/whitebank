## Why

An approved application currently ends there. The brief's fifth required
capability is booking: loan operations book an approved loan into a
simulated core banking service, which produces a loan account and a
repayment schedule, and the funds are disbursed. Principal, interest and
every instalment must be exact and must reconcile; a repeated request must
never create a second account or a second disbursement; whoever prepares a
booking cannot be the one who approves it; and at least one failure and
retry must be shown. This change delivers that and completes both flows, F1
and F2, from application to booking.

## What Changes

- **Submitting a booking.** For an approved application (`AUTO_APPROVED` or
  `APPROVED`), a loan operations user submits it for booking:
  `BOOKING_PENDING_CHECK`. The booking request copies the approved terms and
  is given an idempotency key, once, for its whole life.
- **Checking a booking.** A loan operations supervisor checks it, which
  books it: the simulated core banking service opens the loan account and
  calculates the schedule, the simulated disbursement service releases the
  principal, and the application becomes `BOOKED` with the account, the
  schedule and the disbursement record stored together.
- **The core first, the funds second.** The core is asked first. Lending
  checks its answer against the booking at once (the same terms, a schedule
  that adds up) and asks for the funds only when it agrees. The
  disbursement's answer is checked too before anything is stored.
- **Maker-checker.** The user who submitted a booking cannot check it. The
  service compares user ids, and a database constraint refuses a booking
  whose maker and checker are the same user.
- **Exact money.** Add-on interest, rounded half up to the centavo; each
  instalment's principal and interest parts rounded down; the last
  instalment takes what remains of each (ADR-001). The simulated core
  calculates; lending stores what the core returned and never calculates a
  schedule itself.
- **No duplicates.** One booking request per application, one loan account
  per booking, one disbursement per booking: each a unique constraint. Both
  simulated services are idempotent on the request's key, so a repeated call
  returns what the first call made.
- **Failure and retry.** Either service can be made to fail on its next
  call: an outage (nothing happened), or a timeout (the work was done and
  the answer was lost). A booking that cannot be completed becomes
  `BOOKING_FAILED` and stores no loan account, schedule or disbursement.
  Retrying uses the same key: an account already opened is returned, not
  opened again, and funds already released are not released again.
- **Who sees what.** Loan operations see applications from approval
  onwards, whole, and a Bookings list of them all, booked ones included. An
  approver or a loan officer cannot book.
- **Permanent records.** The loan account, its instalments and the
  disbursement cannot be changed or removed. A booking keeps its key, its
  terms and its maker.
- **Case history** gains entries for a booking submitted, checked, booked,
  failed and retried.
- **Console.** A Bookings list, one confirmation page that serves
  submitting, checking and retrying, and on a booked application the loan
  account, the schedule and the disbursement, each labelled simulated.

## Capabilities

### New Capabilities
- `booking`: booking requests, maker-checker, the loan account, the exact
  schedule, the disbursement, duplicate protection, failure and retry, and
  the pages for loan operations.

### Modified Capabilities
- `simulated-services`: two more simulated services (core banking and
  disbursement), each idempotent, each with the one-call failure switch;
  the simulation page shows all four.
- `loan-applications`: loan operations may open an application from its
  approval onwards. The requirement about who may capture and open
  applications is replaced by one under a name that is still true.
- `case-history`: the list of changes that are recorded grows by the
  booking acts.
- `credit-decision`: loan operations who may open an application are shown
  its latest decision with it. The decision routes stay with loan officers.

## Impact

- API: a `booking` module; three routes on applications (`booking`,
  `booking/check`, `booking/retry`) and a bookings list, `GET /api/bookings`; ports
  `CoreBankingPort` and `DisbursementPort` in `packages/contracts`; two more
  simulators with their own tables.
- Database: one migration. `bookings`, `loan_accounts`,
  `repayment_instalments`, `disbursements`, the simulators' two tables,
  three more statuses, two more switch rows.
- New dependency: `decimal.js`, used by the simulated core for every
  division on money, with an explicit rounding mode (ADR-001 R3). The Port
  Kit names it for money.
- Console: two new pages (the Bookings list, and one confirmation page for
  the three acts), a booking card on the application page, and two more
  services on the simulation page.
- PRD references, each delivered in part: LND-BKG-002 (booking into the
  core), LND-BKG-004 (idempotent booking), LND-BKG-005 (reconciliation),
  LND-WF-005 (maker-checker), LND-IH-003 (retry), LND-IH-007 (failure
  switches).

## Assumptions

Each is the author's to accept or change.

1. The n-th instalment is due n months after the day the core opened the
   account, on the same day of the month; a month too short for that day
   uses its last day.
2. The whole principal is disbursed once, to the borrower. No fees are
   deducted and nothing is split.
3. A checker either books a booking or leaves it. There is nothing in a
   booking to correct, so there is no "send back".
4. Retrying a failed booking is open to both loan operations roles. The
   check was given before the failure and is not given again.
5. A timeout means the provider did the work and the answer was lost. That
   is the case a retry must survive, so that is what the switch simulates.
6. Lending stores its own account, schedule and disbursement records only
   when the whole booking has succeeded. A failed booking leaves none.
7. Maker-checker cannot occur between the two seeded loan operations users,
   because only the supervisor may check. The service checks it all the
   same; a test makes the supervisor the recorded maker.
8. A loan's dates are those of the day the core opened the account. A retry
   on a later day keeps them when the account was already opened, and takes
   the later day when it was not.
9. A booking cannot be cancelled or withdrawn, and an approved application
   that nobody submits for booking simply stays approved: there is no
   expiry in this release.
10. Nothing marks a booking as "in progress". A second check while the
    first is still waiting for a service is accepted and calls the services
    with the same key; one of the two stores its result and the other is
    refused.
11. The funds are requested only once the core's answer agrees with the
    booking. A service whose answer never agrees leaves the booking failed
    until the service is corrected; the failure says that a retry is safe
    but cannot succeed before that.
12. A result is stored only if the application still has the status the act
    needs. A check whose calls succeeded but which comes second to one that
    failed is refused, and its result dropped; a retry then completes the
    booking with the same key.
13. The simulated core accepts a monthly rate of zero. No grade is priced
    at zero in this release.
14. A booking's latest failure stays on it after a retry has booked the
    loan. The page then shows it as an earlier attempt, not as the state of
    the booking.
