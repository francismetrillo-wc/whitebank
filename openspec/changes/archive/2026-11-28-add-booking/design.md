## Context

Slices one to four give an approved application with approved terms. This
change turns it into a loan. It is the slice in which money is calculated,
two external services change something that cannot be taken back, and a
repeated request must do nothing twice. Most of the brief's engineering
points are here.

## Goals / Non-Goals

**Goals:** a booking made by one person and checked by another; a loan
account and an exact schedule from the simulated core; one disbursement;
no duplicates under repetition, concurrency or failure; a failure that can
be retried safely; pages for loan operations.

**Non-Goals:** repayments, statements, restructuring. Fees and split or
third-party disbursement. Sending a booking back to its maker, or
cancelling one. A background retry, an outbox, or a reconciliation job.
E-signature and borrower acceptance.

## Decisions

**Statuses and moves.** Three statuses are added, and these moves, each
listed in the one table of moves: `AUTO_APPROVED` and `APPROVED` to
`BOOKING_PENDING_CHECK`; `BOOKING_PENDING_CHECK` to `BOOKED` or
`BOOKING_FAILED`; `BOOKING_FAILED` to `BOOKED`, or to `BOOKING_FAILED`
again (a retry that fails writes the status again, so the move to itself is
listed, as `REFERRED` to `REFERRED` is). `BOOKED` moves nowhere.

**The core calculates; lending copies (ADR-001 R5).** The schedule is
computed by the simulated core banking service, a pure function in the
simulators folder with a test at every boundary. The booking module asks
`CoreBankingPort` for an account and stores what comes back: the reference,
the totals and every instalment. No lending module contains a formula.

**Every division on money is done by `decimal.js` (ADR-001 R1, R3, R4).**
Interest is `principal x rateBp x tenor / 10000`, rounded half up to a
whole centavo: `new Decimal(principal).times(rateBp).times(tenor)
.dividedBy(10000).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)`. The rounding
mode is passed in that call; the library's global configuration is never
changed. Each instalment's part is the total divided by the tenor and
rounded down, with `dividedToIntegerBy`; the last instalment takes the
total minus what the others took. No `/` or `Math.floor` is applied to an
amount. Sums and differences are integer arithmetic on safe integers, and a
`Decimal` becomes a number again only through a check that it is one.

**What the core refuses, exactly.** It opens an account only when all of
this holds, and refuses with an error otherwise, before anything is stored:

1. the principal is a safe integer above zero;
2. the tenor is a safe integer from 1 to 600;
3. the rate is a safe integer of zero or more;
4. the opening date is written `YYYY-MM-DD` and is a real calendar date
   from 1900-01-01 to 2199-12-31, so that every due date, up to 50 years
   later, still has a four-digit year;
5. `principal x rateBp x tenor` is at most the largest safe integer
   (9007199254740991), compared as `BigInt`;
6. the principal plus the interest is at most the largest safe integer.

By 5 the product has at most 16 digits, within the 20 significant digits
`decimal.js` keeps by default, so the product, the division by 10000 and
the rounding are exact. By 6 the total to repay is a safe integer, and so
is every instalment and every part, each being no larger. A principal
smaller than the tenor gives instalments with a principal part of zero and
the whole of it in the last one; that is valid.

**Due dates are calendar dates.** The n-th instalment is due n months after
the opening date, on the opening day of the month or the month's last day.
The arithmetic is on year, month and day as integers, with the leap-year
rule, and never through a `Date`. A date is an ISO `YYYY-MM-DD` string in
the port and the API and a `date` column in the database. The opening date
lending sends is `philippineDate(clock.now())`: the API's own clock, which
tests replace, and the helper the decision already uses (`Asia/Manila`,
which has no daylight saving).

**One idempotency key for a booking's whole life (ADR-004, new).** The key
is created when the booking is submitted and stored with it. Every call to
the core and to the disbursement service, on the first attempt and on every
retry, carries that key. Both simulators keep what they did under the key
and answer a repeated key with what they did the first time.

**An attempt, step by step.** A check and a retry are the same attempt:

1. A first look, without a lock: 404 when the application does not exist
   or is not yet approved, 409 when its status does not allow the act, 403
   when a check is by the booking's maker. Nothing has been asked yet.
2. The core is asked for the account, outside any database transaction and
   within the waiting time, with the booking's key and terms and today's
   Philippine date. No answer (an outage, a timeout, an unexpected error)
   ends the attempt as a failure at core banking.
3. The core's answer is checked against the booking, at once. An answer
   that does not agree ends the attempt as a failure at core banking, of
   the kind "did not agree".
4. Only then is the disbursement service asked, with the same key, the
   account reference the core returned and the booking's principal. No
   answer ends the attempt as a failure at the disbursement service.
5. Its answer is checked: the amount is the booking's principal and the
   account is the core's. If not, the attempt is a failure at the
   disbursement service, of the kind "did not agree".
6. One transaction: lock the application row; make the checks of step 1
   again on what was just read, the maker's included (ADR-002 R2); store
   the result. (The maker's check cannot fail here if it passed at step
   1, since a booking's maker never changes; it is repeated because the
   rule is checked where the write is.) A success stores the loan account, the instalments, the
   disbursement, the status `BOOKED` and the history entries, all together.
   A failure stores the failure, the status `BOOKING_FAILED` and its
   history entries. With either, a check also stores who checked and when;
   a retry leaves the check as it is. Either adds one to the booking's
   attempts, which therefore counts results stored, not calls made.

No lock is held while a service is waited for, and the disbursement service
is never asked for a booking whose account lending would refuse. A submit,
a check or a retry that is not refused is answered with status 200 and the
application, whether the loan was booked or the booking failed.

**Two refusals with the same status.** A 409 at step 1 comes before any
service is asked, and the act has done nothing. A 409 at step 6 comes after
the services were asked, and the act has stored nothing. The spec keeps
them in two requirements, and only the first says "asks no service".

**A result is stored only while the application still awaits it.** Step 6
uses the same test as step 1. If another request has moved the application
on in the meantime, this one is refused with 409 and stores nothing, even
though it has asked the services. That covers the usual case (two checks,
both successful: one stores, the other finds `BOOKED`) and the unusual one:
a check that succeeded at the services loses to one that failed, and finds
`BOOKING_FAILED`. Its result is dropped. The application then shows a
failed booking while an account exists at the core and the funds are
released; a retry completes it with the same key. The alternative, letting
a late success overwrite a recorded failure, would have a check recorded
twice. Two retries are simpler: `BOOKING_FAILED` is what a retry needs, so
a retry that succeeds after another has failed stores its loan.

**Why two requests arriving together cannot book twice.** Both pass the
first look and both ask the services with the same key. Each simulator
inserts under the key with `ON CONFLICT (idempotency_key) DO NOTHING` and
then reads the row for the key, so the second call makes nothing and
returns what the first made: the core opens one account, the funds are
released once, and neither call fails. Both then reach the transaction; the
row lock lets one in. It stores the loan and commits. The other finds the
application `BOOKED` and is refused with 409. Unique constraints on the
booking, the loan account and the disbursement stand behind that (ADR-002
R7): were the lock ever removed, the second insert would fail and not
duplicate.

**The simulators, precisely.** Each keeps one row for each key in its own
table. `simulated_core_accounts`: the key, the account reference, the
application's reference and the borrower's as given, the principal, tenor
and rate, the interest, the total to repay, the opening date, and the
schedule as one JSON value, so that an account and its schedule become
visible together. `simulated_disbursements`: the key, the disbursement
reference, the account reference, the amount, and the time of the release.
The insert names the key as the conflict target, so a clash on anything
else is an error and is not swallowed. Insert and read are two plain
statements, each committed as it runs, on a connection of their own and
never inside lending's transaction. References come from a sequence: `LN-`
or `DSB-` and the number written with six digits (a number above 999999
would be written in full). A conflicting insert still takes a number, so
references are unique and not without gaps; tests reset the sequences with
the data. The disbursement service stamps the release with the API's clock
and returns that time, with the amount and the account, for the key ever
after. It refuses an amount that is not a safe integer above zero, and a
request with no account reference. Everything either returns names its
provider and the mode `simulated`.

**The failure switch.** An outage does nothing and reports the provider
unavailable. A timeout does the work, commits it, and then never answers,
holding no connection; lending gives up after the waiting time. An armed
failure is used up by the next call to that service, whatever its key and
whoever makes it: with two checks together, one takes it. An attempt asks
each service at most once and stops at the first that fails, so a failure
armed at the disbursement service survives an attempt that failed at the
core.

**Lending checks before it stores, and before it pays.** Lending never
calculates a schedule, but it checks the one it is given, in these seven
points, which the spec's requirement and task 3.1 repeat:

1. the same principal, tenor and rate as the booking;
2. a total to repay of the principal plus the interest;
3. as many instalments as months, numbered from 1 in order;
4. each due on a calendar date after the one before, the first after
   the opening date;
5. each the sum of its two parts;
6. parts that add up to the principal and to the interest;
7. every amount a whole number of centavos (a safe integer), none negative.

That is comparison and addition, not a formula. It is one pure function in
`booking-rules.ts`. The disbursement's answer is checked by a second: the
amount is the booking's principal, and the account is the one the core
returned.

**What an answer has to be before it is compared.** An answer comes from
outside lending, so nothing about its shape is assumed, and an answer that
is not well formed is an answer that does not agree. The same two
functions refuse, before they compare anything:

- an answer that is not an account, or not a release, at all;
- a schedule that holds something that is not an instalment, a place left
  empty included. A schedule of the wrong length is refused before it is
  read, so that one claiming billions of places is never gone through;
- a reference, or a provider's name, that is not 1 to 100 printable ASCII
  characters. That leaves out what the database would refuse (the
  character NUL), what it would store as another character (half of a
  surrogate pair), and a line break or a character that reverses the
  text, either of which could make one reference look like another on a
  screen. A space is printable and is accepted. The limit of 100 is
  lending's own: the columns have none;
- a release time that is not an instant written as ISO 8601 in UTC,
  ending in Z or +00:00, with a fraction of at most nine digits.
  `Date.parse` does not decide this: it reads "foo 1" as a date and 30
  February as 2 March. Lending keeps the time to the millisecond and drops
  finer digits;
- no provider, or a mode that does not exist.

Neither function throws, whatever value data can hold, so a faulty
provider fails the booking and never the request. Whatever lending would store from
an answer has been read by then, so the database is not the first to
refuse a value for its form. One thing only the database can know: a
reference already stored for another loan passes these checks and is
refused when the loan is stored, which fails the request (ADR-004 R7 and
its limitations). What is stored about a failure is read too: its mode is
the answer's own when that is a mode that exists, and `simulated`
otherwise.

What the check establishes is that the answer is consistent with itself
and carries the booking's terms. It does not establish that the core
applied the rules of ADR-001. A core that returned too little interest,
consistently, would pass; so would one whose due dates rise but are not a
month apart, or whose parts are split between instalments in another way,
or whose opening date is not today's. Checking any of those would put the
formula or the calendar rule in lending, which ADR-001 R5 rules out; the
guard there is the simulated core's own tests. The check does catch a key
reused for other terms: the core returns the account first opened, and it
does not agree.

**The latest failure stays.** A booking's latest failure is kept when a
later attempt succeeds: it says what the latest failure was, and the status
says whether the booking is failed now. A later failure replaces it. It is
never cleared, and the database refuses that. So a booked loan that needed
a retry still shows which service had failed and when; the console says so
as an earlier attempt, not as the state of the booking.

**Failures are of two kinds, and say so.** The booking stores its latest
failure: the service (`CORE_BANKING` or `DISBURSEMENT`), the kind
(`NO_ANSWER` or `DISAGREED`), the provider mode, and the time. A service
that did not answer can be retried and says so. A service whose answer did
not agree will give the same answer to the same key, so its wording does
not promise that a retry helps:

| Failure | History summary |
|---|---|
| core, no answer | "The booking could not be completed: core banking did not answer. No loan has been recorded. It can be retried safely: the same request is sent again." |
| disbursement, no answer | the same, with "the disbursement service did not answer" |
| core, did not agree | "The booking could not be completed: the answer from core banking did not agree with the booking, so no funds were requested. No loan has been recorded. A retry sends the same request again; core banking's answer has to be corrected first." |
| disbursement, did not agree | "The booking could not be completed: the answer from the disbursement service did not agree with the booking. No loan has been recorded. A retry sends the same request again; the disbursement service's answer has to be corrected first." |

"No loan has been recorded" is about lending. After a timeout an account
may exist at the core; the sentence does not say otherwise.

**A loan's dates are the core's.** Every call to the core carries the
Philippine date of that call. (A call to the disbursement service carries
no date: that service stamps its own time.) The core opens the account on
the date of the call that opens it and returns that account, with those
dates, for the key ever after. So a
retry the next day after a timeout keeps the first day's schedule, because
the account exists since then; after an outage it takes the retry's day,
because that is when the account is opened.

**The label travels with the record.** The loan account and the
disbursement store the provider's name and its mode, and return them. A
booking's latest failure stores the mode of the service that failed. The
history entries for a loan booked and a booking failed are marked
simulated.

**Lending stores a loan only when all of it exists.** After a failure
lending holds no account, no schedule and no disbursement, whatever the
services did. So "no loan account" always means "not booked", and the
records of a booked loan agree by construction: they are written in one
transaction from two answers that were checked against the booking.

**A timeout means the work was done and the answer was lost.** That is the
failure a retry must survive, so that is what the switch simulates for core
banking and disbursement. (For the two services of the decision, which
change nothing, a timeout stays what it was.)

**Maker-checker by user id, before any service is asked and again before
the write (ADR-002 R2, R3).** The booking row holds its maker and its
checker, and a CHECK constraint refuses a row in which they are the same
user. The seeded users cannot reach the rule, since only the supervisor may
check and only a loan operations user may submit; a test writes the
supervisor as the maker.

**The check stands across a failure.** The checker approved the booking;
that a service then failed does not undo it. The check is stored with the
failure, and a retry does not ask for it again. That is why either loan
operations role may retry, the maker included.

**What is permanent.** The loan account, its instalments and the
disbursement are a copy of what the services did: triggers refuse UPDATE,
DELETE and TRUNCATE on them, as on the case history and the decision
records. A booking changes as it is checked and attempted, so its trigger
is narrower, as the recommendation's is: the key, the terms and the maker
never change, the check is written once, the count of attempts never goes
down, a failure once recorded is never cleared, and a booking is never
removed, by DELETE or by TRUNCATE. A loan account refers to its booking,
so PostgreSQL itself refuses to empty the bookings table alone; the test
of the table's own guard empties it together with the tables that refer
to it, their guards switched off inside a transaction that is rolled back.

**Visibility by what has happened.** Loan operations may open an
application from its approval onwards, whole: the decision and the
recommendation that led to the approval are part of what they are booking.
Before that it is answered as not found (ADR-002 R6), as for approvers. The
role is refused first, by the route's guard, before the id is even read: a
role that may not take an act gets 403 whatever it names. The bookings
list, `GET /api/bookings`, is ordered by the application's time of last
change, latest first, which every booking act moves, then by reference,
highest first. Like the applications list it is not paged and returns the
first 200. Each entry carries the application's id, reference and status,
the applicant's name, the product's name, the approved terms, the booking
as below or null, and the time of last change. It carries no actions: the
application does.

**What the API returns.** An application gains `booking`, `loanAccount`,
`disbursement` and `bookingActions`:

- `booking`: `amountCentavos`, `tenorMonths`, `monthlyRateBp`,
  `idempotencyKey`, `madeBy`, `madeAt`, `checkedBy`, `checkedAt`,
  `attempts`, and `lastFailure` (`service`, `kind`, `mode`, `at`) or null.
- `loanAccount`: `accountReference`, `provider` (name and mode),
  `principalCentavos`, `tenorMonths`, `monthlyRateBp`, `interestCentavos`,
  `totalRepayableCentavos`, `openedOn`, `bookedAt`, and `schedule`, each
  instalment with `number`, `dueDate`, `principalCentavos`,
  `interestCentavos` and `amountCentavos`.
- `disbursement`: `disbursementReference`, `provider`, `amountCentavos`,
  `releasedAt`.
- `bookingActions`: `actions` among `SUBMIT`, `CHECK` and `RETRY`, and
  `blocked`, which is `OWN_BOOKING` only for a user whose role may check,
  who made the booking, while it awaits its check; otherwise null. It is
  computed with the same pure function the service uses to refuse.

`lastFailure` is the latest failure there has been, also on a booked loan;
null only when no attempt has failed.

The key is returned: it is not a secret, and showing it is how the page can
say that a retry sends the same request.

**Console.** A Bookings list; one confirmation page that serves the three
acts, a form posting to a server action; a booking card on the application
page. The acts have no fields, so the form needs no client-side checking.
As before, an address never says that something was done: it can only say
that an act did not go through (refused, asked too often, failed, or no
answer), and why an act was refused is read from the application. The
confirmation page is drawn only for an act the API offers this user now;
opened for any other, it sends the user to the application page and does
nothing. The page says what a booking is waiting for from the status and
the user's role; that is wording, and the API still decides what is
offered. A failed booking is shown with the service that failed, how, and
the word "Simulated"; on a booked loan the same failure is shown as an
earlier attempt, with the same mark.

**Tests.** The schedule and the rules are unit tests. The simulators are
tested in process against PostgreSQL, through their ports, with the API
started as for the HTTP-level tests. The booking is tested over HTTP. Where
requests must overlap, a lock is held until every one of them is waiting
for it: the application's row for the booking acts, the simulator's table
for the simulators. Where one request must finish while another is still
at a service, the core banking port is replaced by a stand-in that keeps a
chosen call waiting until the test lets it go and then hands it to the
simulated core, fails another chosen call at once, and hands every other
call straight to the simulated core; that makes "a success that comes
second to a failure" a fixed sequence, not a race. Those tests run with a
waiting time long enough for the call that is kept. Where a booking's
maker must be someone the seeded roles cannot make it, the stored booking
is rewritten with its trigger switched off for that one statement, keeping
the constraint that maker and checker differ: the maker alone on a pending
booking, the maker and the checker exchanged on a failed one. The test
support learns the new tables, sequences and services, and gains helpers
to bring an application to each booking status.

## Risks / Trade-offs

- A booking whose services succeeded but whose transaction failed leaves an
  account at the core and funds released, with nothing in lending. → The
  request fails with 500, the application stays as it was, and the next
  check or retry, with the same key, completes it. A test forces this. A
  real system would also need a reconciliation job; none is built.
- There is one PostgreSQL and no outbox: the calls to the services and the
  write to lending are not one atomic step. → The idempotency key makes the
  whole thing safe to repeat, which is the property that matters. Stated in
  ADR-004 as a limitation.
- An application can show a failed booking while the account exists and the
  funds are released: after a timeout, and when a successful check loses to
  a failed one. → The failure says that no loan has been recorded, not that
  nothing happened, and a retry completes it.
- A checker waits up to the waiting time, once, when a service times out:
  an attempt stops at the first service that does not answer. → Three
  seconds by default; the page says the booking failed and that retrying is
  safe.
- A checker cannot send a booking back, and a booking cannot be cancelled.
  → There is nothing in a booking to correct in this release (assumptions 3
  and 9).
- A provider whose answer never agrees leaves a booking that fails on every
  retry, with no way out, and at the core an account nobody uses. →
  Deliberate: that is a defect at the provider for a person to resolve, the
  alternative is storing figures that do not add up, and the failure says
  that a retry will not help.
- Nothing marks a booking as in progress, so Check stays offered while a
  first check is waiting for a service. → A second check is safe: same key,
  one loan, and the loser is told 409 (assumption 10).
- A booking records only its latest failure. → The case history holds each
  one, with the service that failed.
- The core's refusal of terms it will not accept reaches lending as "did
  not answer". → Lending never sends such terms: the product keeps an
  approved amount at or below ₱500,000.00 and a tenor at or below 36
  months, a rate is zero or more, and the date is today's, all far inside
  the six conditions.
- The schedule's last instalment differs from the others by up to
  `tenor - 1` centavos on each part. → Stated in ADR-001 and shown on the
  page.

## Migration Plan

One forward migration: three statuses; `bookings`, `loan_accounts`,
`repayment_instalments` and `disbursements` with their constraints and
triggers; the simulators' two tables and two sequences; two more rows in
the simulator settings and its wider CHECK. Its `down`, in this order:
removes the four lending tables, the simulators' two tables, the two
sequences and the trigger functions; returns booked or part-booked
applications to the approval they came from (`APPROVED` when the
application has a recommendation that was approved, `AUTO_APPROVED`
otherwise), and only then restores the narrower list of statuses; removes
the two new settings rows, and only then restores the narrower list of
services. The approved terms stay: the earlier constraint that ties them to
the status holds for both approvals. As with the earlier migrations, the
case history keeps its entries: it says what happened.

## Open Questions

None that block the build. The assumptions in the proposal are the author's
to accept or change.
