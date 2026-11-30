# WhiteBank Lending MVP

A personal loan from application to booking, for bank staff: application
capture, automated credit decision, referral review, approval within an
authority limit, and booking into a simulated core banking service.

## Run it

Docker is the only thing to install: Docker Desktop, or Docker Engine with
the Compose plugin. Node and pnpm are not needed to run it, and there is no
`.env` file to make.

1. **Start Docker** and wait until it is running.

2. **Clone the repository** and go into it. The repository is private:
   clone with a GitHub account that has been given access.

   ```bash
   git clone https://github.com/francismetrillo-wc/whitebank.git
   cd whitebank
   ```

3. **Start everything** with one command. The first run builds the images,
   so it is the slow one.

   ```bash
   docker compose up --build
   ```

   Each API applies pending database migrations and seeds the demo data
   when it starts. Nothing else has to be set up. Leave this terminal
   open: the stack runs in it. The next steps are in a browser.

4. **Wait until it is ready.** Open http://localhost:4002/health and reload
   until it answers with `"preparedApplication":"made"`. The services of
   edition 2.0 are up by then, and
   [the application the stack starts with](#edition-20-the-borrowers-journey)
   is in the loan officer's work queue. On a later start with the same data
   it says `"already there"`. While it says `"pending"`, wait. If it says
   `"not made"`, the reason is one line of
   `docker compose logs borrower-app`. If a staff console does not answer
   yet, give it a few seconds: the consoles start on their own.

5. **Open it.** Use `localhost` as written, not `127.0.0.1`.

   | What | Where |
   |---|---|
   | Staff console, edition 2.0 | http://localhost:4000 |
   | Borrower's app (a web page that stands for it), edition 2.0 | http://localhost:4002 |
   | Staff console, edition 1.0 | http://localhost:3000 |

6. **Sign in to a console.** Five staff users are seeded, all synthetic.
   The password of every one is `whitebank-demo`, and the sign-in page
   lists them.

   | User | Username | Role |
   |---|---|---|
   | Paolo Tan | `paolo.tan` | Loan officer |
   | Rina Aquino | `rina.aquino` | Approver, authority limit ₱1,000,000 |
   | Ben Castro | `ben.castro` | Approver, authority limit ₱250,000 |
   | Marco Bautista | `marco.bautista` | Loan operations |
   | Ella Reyes | `ella.reyes` | Loan operations supervisor |

   The borrower's app has no password. On a first visit it opens with
   Maria Santos signed in, and "Signed in as" switches to the other seeded
   customers.

7. **Walk through it.** The next section,
   [Walk through it](#walk-through-it-f1-f2-and-one-failure), has the two
   main flows and one failure, step by step.

**Stopping.** Press Ctrl+C in the terminal, or run `docker compose down`.
The data is kept, and the next `docker compose up --build` continues from
it.

**Starting again.** Applications and their histories are permanent: nothing
in the system deletes them, and the database refuses to. To go back to the
seeded data alone, in both systems and in the simulated services that keep
state, remove the volumes with the containers and start again:

```bash
docker compose down -v
docker compose up --build
```

**If it does not start.**

- **A port is taken.** Ports 3000, 3001, 4000 to 4006, 5432 and 5442 have
  to be free. If PostgreSQL already uses 5432 on your machine, start with
  `DB_PORT=5433 docker compose up --build` (`DB_V2_PORT` does the same for
  the second database).
- **Another copy is on the same machine.** The Compose project is named
  `whitebank` whatever the folder is called, so a second copy uses the
  first one's containers and data. Run one copy at a time.

## Walk through it: F1, F2 and one failure

F1 and F2 are the first two flows of the PRD. Both run in edition 2.0. Use
two browser tabs: the borrower's app at http://localhost:4002 and the staff
console at http://localhost:4000 (password `whitebank-demo`). To change the
person in the app, use "Signed in as"; in the console, sign out and sign in
as the next user.

The figures below are those of a system as first started. To get back to
it, see "Starting again" above.

### F1: a loan approved automatically

About two minutes.

1. **App, as Maria Santos.** Note the balance of the savings account ending
   4821: ₱42,350.75. Press **Apply for a personal loan**, choose ₱150,000
   and 24 months, tick the three consents, and press **Apply**. The page
   says "Application received".
2. **App.** Press **Back to home**: the application reads **Offer ready**.
   Press **View your offer**: ₱150,000.00 over 24 months at 1.20% a month,
   24 instalments of ₱8,050.00. Press **Accept and sign**. It reads
   **Signed**.
3. **Console, as `marco.bautista`.** Open **Bookings**, then the
   application. It is **Ready for booking**, with four checklist lines
   met. Press **Submit for booking**, then **Confirm and submit for
   booking**. It is **Awaiting booking check**. Marco cannot check it:
   nobody checks their own booking.
4. **Console, as `ella.reyes`.** Open the application from **Bookings**.
   Press **Check and book**, then **Confirm, check and book**. It is
   **Booked**, with a loan account, and the disbursement reads "Released
   to the savings account ending 4821".
5. **App, as Maria Santos.** Without reloading: a notification says
   ₱150,000.00 was released; the balance is ₱192,350.75; the newest
   transaction is "Loan proceeds +₱150,000.00"; and **My loan** shows the
   loan account, 24 instalments of ₱8,050.00 and the first due date.

### F2: a referred applicant, bank statements and a counter-offer

The numbers in brackets are the boxes of the PRD's picture of F2.

1. **Nothing to do.** Joel Reyes's application for ₱200,000 over 36 months
   is already there. The stack sent it when it started (see "The
   application the stack starts with" under
   [Edition 2.0](#edition-20-the-borrowers-journey)), because the PRD's F2
   begins with his case already referred. In the app, as **Joel Reyes**
   (savings account ending 7356, ₱8,120.40), it reads **Received**; the
   page never says why. If his application was already taken further,
   apply as him again in the app, for ₱200,000 over 36 months.
2. **Console, as `paolo.tan`** [01, 02]. Open his case from the **Work
   queue**. It is **Referred for review**: score 612, reason
   `R-THIN-FILE`, recommended terms ₱100,000.00. Leave this page open.
3. **Console** [03]. Press **Request bank statements**, then **Confirm and
   request statements**. It is **Bank statements requested**, and
   **Recommend** is gone until they arrive.
4. **App, as Joel Reyes** [04]. Without reloading, it reads **Bank
   statements needed**. Press **Give bank statements**, then **Upload
   statements**. The page says "Statements received". No file is uploaded
   or kept: the press stands for the upload.
5. **Console** [05]. Without reloading, it is **Referred for review**
   again, and the **Bank statements** card reads **Income confirmed**:
   simulated, 3 of 3 months, an average of ₱54,800.00 against ₱56,000.00
   declared.
6. **Console** [06]. Press **Recommend**. Recommend approval at an amount
   of `120,000` over `36` months, with the reason `RV-INCOME-VERIFIED` and
   a rationale, and send it. It is **Recommended, awaiting approval**.
   Paolo cannot approve it.
7. **Console, as `rina.aquino`** [07]. Open it from **Approvals**. Press
   **Approve**, and confirm. It is **Approved**: ₱120,000.00 over 36
   months at 1.60% a month. Lending prepares the offer.
8. **App, as Joel Reyes** [08]. A notification says the offer is ready.
   Open it: 35 instalments of ₱5,253.33 and a last one of ₱5,253.45. Press
   **Accept and sign**.
9. **Console** [09, 10]. `marco.bautista` submits it for booking and
   `ella.reyes` checks it, as in F1. It is **Booked**, "Released to the
   savings account ending 7356".
10. **App, as Joel Reyes.** The balance is ₱128,120.40, with "Loan
    proceeds +₱120,000.00".

Steps 3 to 5 may be left out: Paolo may recommend straight from step 2.

### One failure: core banking does not answer when the loan is booked

A booking that fails must not leave half a loan behind, and the retry must
release the money once. Maria Santos may apply again after F1; her balance
then starts where F1 left it.

1. **App, as Maria Santos.** Note the balance. Apply for ₱150,000 over 24
   months, press **Back to home**, **View your offer**, and **Accept and
   sign**, as in F1.
2. **Console, as `marco.bautista`.** Open the application from
   **Bookings**. Press **Submit for booking**, then **Confirm and submit
   for booking**. It is **Awaiting booking check**.
3. **Console, as `ella.reyes`.** Open **Simulation**. On **Core banking
   service** press **Fail the next call: timeout**. Every page now says that a
   failure is armed. Do this step here and not earlier: a failure is used
   up by the service's next call, and preparing the offer in step 1 calls
   core banking too.
4. **Console.** Open the application from **Bookings**. Press **Check and
   book**, then **Confirm, check and book**. After about three seconds it
   is **Booking failed**: "Core banking did not answer. Lending has
   recorded no loan." There is no loan account, and in the app Maria's
   balance has not changed.
5. **Console.** Press **Retry**, then **Confirm and retry**. It is
   **Booked**, after "2 attempts", with the same booking key as before. In
   the app the balance is up by ₱150,000.00, once.

Every other flow, each failure with its retry, and what this build shows
of each of the PRD's eight flows are in
[docs/manual-test-guide.md](docs/manual-test-guide.md).

## Every address

The two systems share nothing: each has its own PostgreSQL.

| Edition | What | Where |
|---|---|---|
| 1.0 | Staff console | http://localhost:3000 |
| 1.0 | API health | http://localhost:3001/api/health |
| 1.0 | API reference (local run only) | http://localhost:3001/api/docs |
| 2.0 | Staff console | http://localhost:4000 |
| 2.0 | API health | http://localhost:4001/api/health |
| 2.0 | API reference (local run only) | http://localhost:4001/api/docs |
| 2.0 | Borrower's app (simulated) | http://localhost:4002 |
| 2.0 | Loan microservice | http://localhost:4003/health |
| 2.0 | Customer profile service | http://localhost:4004/health |
| 2.0 | Fraud check | http://localhost:4005/health |
| 2.0 | E-signature service | http://localhost:4006/health |

This is a run for your own machine. It uses a known demo password, shows it
on the sign-in page and serves the API reference without a session, so
`docker-compose.yml` publishes every port on `127.0.0.1` only. A shared or
hosted copy needs its own configuration: its own `DEMO_PASSWORD`, no
`DEMO_PASSWORD_HINT`, `APP_ENV=demo` and HTTPS.

## What this build is

How it is built, part by part, is in the
[technical documentation](TECHNICAL-DOCUMENTATION.md): the two editions, one
loan from end to end, the data model, the rules and where each one lives in
the code, the simulated services and how to replace one, the tests, and the
known limits.

**Status.** Both flows run from application to booking: an application
approved automatically, and one referred, recommended on, approved by an
approver and booked. Built: the foundation (API, staff console, database,
tests, CI), staff sign-in with roles enforced by the API, application
capture with a permanent case history, the automated credit decision (a
submitted application is approved, referred or declined at once, with reason
codes and a record that can be replayed), the review of a referral (a loan
officer recommends, and an approver decides within an authority limit), and
booking: a loan account with an exact repayment schedule, one disbursement,
and no duplicates whatever is repeated or fails. `openspec/` shows what is
specified and what is built.

**Two editions, side by side.** One command starts two systems from the
same code. **Edition 1.0** is everything above: a loan from a staff
member's form to a booked loan. **Edition 2.0** adds the borrower's side of
the same journey, through the systems around lending, each simulated as a
process of its own: a borrower's app (a web page that stands for it), the
app's loan microservice, a customer profile service, a fraud check and an
e-signature service. There the borrower applies, accepts and signs, and
sees the funds arrive in a savings account.
Edition 1.0 is unchanged by it and stays at its own address. See [Edition 2.0](#edition-20-the-borrowers-journey) and
[ADR-005](docs/adr/005-two-editions-and-outside-simulated-services.md).

**Everything external is simulated.** The credit bureau, KYC and AML
screening, core banking and disbursement are simulators inside the lending
API; the systems edition 2.0 adds are simulators that run beside it. All of
them are in this repository. No real provider is ever called, and all data
is synthetic.

### Sign in

Five staff users are seeded. All are synthetic. In the local run they share
the demo password `whitebank-demo`, and the sign-in page lists them. They
are in the table under [Run it](#run-it).

There are two approvers so that an authority limit can actually be exceeded
(a personal loan is at most ₱500,000), and a loan operations user and a
supervisor so that a booking is submitted by one person and checked by
another.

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

Every change to an application (created, edited, submitted, decided) adds an
entry to its case history: who, what, when, and for an edit the old and new
values. The entry is saved in the same database transaction as the change,
and the database refuses any attempt to alter, delete or empty the history.

### The automated decision

An application is decided as part of being submitted. The decision is made
by **policy v1**, a function of the application, the applicant on file, the
product, and the answers of two simulated services: screening (identity and
sanctions) and the credit bureau. It returns one of three outcomes.

1. **Knockouts.** Any one declines, and no score is calculated.

   | Code | Declines when |
   |---|---|
   | `K-AGE` | The applicant is younger than 21 or older than 65 on the day of the decision (the date in the Philippines) |
   | `K-SANCTIONS` | Screening reports a sanctions or watchlist match |
   | `K-DEFAULT` | The bureau file shows an existing default |
   | `K-DTI` | Monthly obligations are above 50% of declared monthly income |

2. **Score.** 350 points to begin with, plus:

   | For | Points |
   |---|---|
   | Bureau file | bureau score 740 or more: 235; 700 or more: 205; 660 or more: 170; 620 or more: 130; below 620: 80; a thin file: 145 |
   | Debt to income | below 20%: 87; below 30%: 70; below 40%: 45; 40% to 50%: 15 |
   | Years with the employer | 10 for each whole year, at most 100 |
   | A missed payment in the last 12 months | minus 70 |

   Grade A from 740, B from 700, C from 600, D from 560, E below.

3. **Outcome.** 700 or more approves, 600 to 699 refers (`R-SCORE-BAND`),
   below 600 declines (`D-SCORE`). An application that would be approved is
   referred instead when a person has to look:

   | Code | Refers when |
   |---|---|
   | `R-IDENTITY-UNVERIFIED` | Screening could not verify the applicant's identity |
   | `R-THIN-FILE` | The bureau file is thin; the recommended amount is at most ₱100,000.00 |
   | `R-DTI` | Obligations are above 40% of income |
   | `R-AMOUNT` | The amount is above the product's automatic approval limit, ₱300,000.00; the recommended amount is that limit |

A referral and an approval carry recommended terms and a price: 1.20% a
month for grade A, 1.40% for B, 1.60% for C. These are stored as 120, 140 and
160 basis points; nothing is calculated from them until a loan is booked. A
decline, and a referral made without a service, carry neither.

A service that does not answer never approves and never by itself declines:
the application is referred with `R-BUREAU-UNAVAILABLE` or
`R-SCREENING-UNAVAILABLE` and no score, and the decision can be run again
once the service is back. A knockout that can still be evaluated still
declines.

**Policy version 2, in edition 2.0.** The rules above are policy v1, which
is what edition 1.0 decides with. Edition 2.0 decides with policy v2: v1,
number for number, and two more reasons to refer an application that would
be approved. Neither can decline, and neither softens a decline.

| Code | Refers when |
|---|---|
| `R-FRAUD-FLAG` | The fraud check raised a flag on the applicant |
| `R-INCOME-MISMATCH` | The declared income is more than 10% above the income the bank has on file for the customer |
| `R-FRAUD-UNAVAILABLE` | The fraud check did not answer: no score, and the decision can be run again |
| `R-PROFILE-UNAVAILABLE` | The customer profile service, which holds the income on file, did not answer: the same |

The income comparison is made on whole centavos, with no rounding at the
line: for an income on file of ₱78,000.00, a declared ₱85,800.00 (exactly
10% above) passes and ₱85,800.01 refers. The fraud check's answer and the
income on file are stored in the decision record with everything else the
policy was given, so a v2 decision replays like any other, and a record
made under v1 is replayed under v1 in either edition. v1's file is not
edited to make v2: v2 stands beside it, and two tests hold them together.
One requires every number of v1 in v2, equal. The other decides 73,920
combinations with both, placed on each of v1's thresholds and one step to
each side, and requires the same result.

With the seeded files, on any day in December 2026:

| Applicant | Request | Outcome |
|---|---|---|
| Maria Santos | ₱150,000.00 over 24 months | Approved automatically: 742, grade A |
| Joel Reyes | ₱200,000.00 over 36 months | Referred: 612, grade C, thin file; ₱100,000.00 recommended |
| Ramon Cruz | ₱50,000.00 over 12 months | Declined: sanctions match |
| Nico Villareal | ₱250,000.00 over 24 months | Referred: 615, grade C, debt above 40% of income |
| Rafael Gomez | ₱500,000.00 over 36 months | Referred: 707, grade B, above the automatic approval limit; ₱300,000.00 recommended |

**Every decision is a record.** It holds everything the policy was given
(the application's figures, the applicant's dates, the product's limit and
rates, each service's answer or the fact that it did not answer), the policy
version, each rule's result, the make-up of the score, the reasons and the
recommended terms. The database refuses any change to a record. **Replay**
runs the record's own policy version on the record's own inputs and reports
whether the result is the same, so a decision can be explained and checked
long after the product, the applicant's file or the policy has changed.

In the console, the application page shows the latest decision in full, with
**Replay this decision**. When a decision was made without a service, or did
not run at all, the page says so and offers **Run the decision again** (or
**Run the decision**); each run adds a record and keeps the earlier ones.

### Review of a referral

A referred application needs two people.

1. **The loan officer recommends**: approval at an amount and a tenor, or
   decline. Terms other than the ones applied for are a counter-offer. The
   amount stays within the product's limits and is never more than was
   applied for.
2. **An override needs a reason.** A recommendation that differs from the
   system's (a decline, or another amount or tenor than the decision
   recommended) needs a reason code and a written rationale. The API works
   out whether it is an override; the request cannot say it is not.
3. **An approver decides, within an authority limit.** The approver approves
   at the recommended terms, declines with a reason and a note, or returns
   the case to the officer with a note. Approving and declining are allowed
   only when the amount is within the approver's limit: ₱250,000.00 for Ben
   Castro, ₱1,000,000.00 for Rina Aquino. At the limit is within it; one
   centavo above is refused, and nothing changes.
4. **Above the limit, the case is escalated.** The approver escalates it,
   and an approver whose limit covers the amount decides it.
5. **Nobody decides their own recommendation.** Whoever made a
   recommendation cannot approve, decline, return or escalate it. The API
   compares user ids, not roles, and a database constraint refuses a
   recommendation whose maker is also the one who decided it.

An approver cannot change the terms: that would be an override nobody
checks. An approved application carries the amount, the tenor, the grade and
the monthly rate it was approved at; one approved automatically carries what
its decision recommended. An approver sees an application only once it has
been recommended; before that it is answered as not found.

| Reason code | For an override, or a decline by a person |
|---|---|
| `RV-INCOME-VERIFIED` | Verified income supports different terms. |
| `RV-REPAYMENT-HISTORY` | Repayment history with the bank supports it. |
| `RV-AFFORDABILITY` | Repayment capacity is weaker than the figures show. |
| `RV-UNVERIFIED` | Information given could not be verified. |
| `RV-NEW-INFORMATION` | Information the automated decision did not have. |
| `RV-OTHER` | Other, explained in the note. |

To see it: submit Joel Reyes's application as `paolo.tan` (referred, with
₱100,000.00 recommended), recommend ₱120,000.00 over 36 months with a reason,
then sign in as `rina.aquino` and approve it under **Approvals**. For the
limit: submit Rafael Gomez's (the system recommends ₱300,000.00), recommend
those terms, and sign in as `ben.castro`: he can only escalate or return it.

### Booking a loan

An approved application becomes a loan in two steps, by two people.

1. **Loan operations submits it for booking.** The booking copies the
   approved amount, tenor and monthly rate, and is given one idempotency
   key for its whole life.
2. **A loan operations supervisor checks it, which books it.** The
   simulated core banking service opens the loan account and calculates the
   repayment schedule, the simulated disbursement service releases the
   principal, and the application becomes **Booked** with the account, every
   instalment and the disbursement stored together.

**Nobody checks their own booking.** Whoever submitted a booking cannot
check it. The API compares user ids, not roles, and a database constraint
refuses a booking whose maker is also its checker.

Loan operations see an application from its approval onwards, whole: the
decision and the recommendation that led to it are part of what they book.
Before that it is answered as not found. An approver or a loan officer
cannot book.

**How the amounts are calculated.** Money is whole centavos and rates are
whole basis points a month; no floating-point number touches an amount
([ADR-001](docs/adr/001-money-as-integer-centavos.md)).

- Interest is add-on: `principal x rate x tenor / 10000`, rounded **half
  up** to the centavo. The division is done with `decimal.js`, with the
  rounding mode named in the call.
- Each instalment's principal part is the principal divided by the tenor,
  **rounded down**; its interest part is the interest divided by the tenor,
  rounded down.
- **The last instalment takes what is left** of each, so the schedule adds
  up to the principal plus the interest exactly.
- The n-th instalment is due n months after the day the account was opened
  (the Philippine calendar date), on the same day of the month, or on the
  month's last day when the month is shorter.

| Loan | Interest | Instalments |
|---|---|---|
| ₱150,000.00 over 24 months at 1.20% a month | ₱43,200.00 | 24 of ₱8,050.00 |
| ₱120,000.00 over 36 months at 1.60% a month | ₱69,120.00 | 35 of ₱5,253.33, then one of ₱5,253.45 |
| ₱20,002.00 over 7 months at 1.20% a month | ₱1,680.17 (from 168016.8 centavos) | 6 of ₱3,097.44, then one of ₱3,097.53 |

The simulated core does this calculation, and lending stores what the core
returned: lending holds no formula. It does check the answer before it
stores anything: the same terms as the booking, a total that is the
principal plus the interest, as many instalments as months, each the sum of
its parts, parts that add up. An answer that does not agree is not stored.
An answer that is not well formed is treated the same way: text where an
account belongs, a reference that is not 1 to 100 printable ASCII
characters, a release time that is not an instant written in UTC. The
booking fails and says so; the request does not fail.
What that check cannot tell is whether the interest figure itself is right;
the simulated core's own tests (`repayment-schedule.spec.ts`) are the guard
for that.

**Why nothing is booked twice.** A request can be repeated by a second
press, by two people at the same moment, or by a retry after a service did
the work and lost the answer
([ADR-004](docs/adr/004-a-booking-is-idempotent-end-to-end.md)).

- Every call to core banking and to the disbursement service carries the
  booking's one key. Both services keep what they did under the key and
  answer a repeated key with what they did the first time.
- **The core is asked first.** Its answer is checked against the booking at
  once, and the funds are requested only if it agrees, so no money is
  requested for an account lending would refuse.
- The services are asked outside any database transaction. The result is
  then stored in one transaction that locks the application and checks
  again that it still awaits this act; of two requests in progress
  together, one stores the loan and the other is refused with 409.
- One application has at most one booking, one loan account and one
  disbursement, each by a unique constraint in the database.
- A loan's records cannot be changed or removed afterwards, and a booking
  keeps its key, its terms and its maker: database triggers refuse it.

**When a service fails.** A booking that cannot be completed becomes
**Booking failed** and stores no loan account, schedule or disbursement.
The check stands. Either loan operations role can **retry**: the same
request goes out with the same key, so an account already opened is
returned, not opened again, and funds already released are not released
again. A service whose answer did not agree with the booking is told apart
from one that did not answer: a retry is safe there too, but cannot succeed
until that answer is corrected.

To see a failure and its retry: sign in as `paolo.tan` and submit Maria
Santos's application (approved automatically); as `marco.bautista`, open
**Bookings** and submit it for booking; open **Simulation** and set core
banking to time out on its next call; as `ella.reyes`, check the booking.
After the waiting time (three seconds) it fails, although the simulated
core has opened the account. Choose **Retry**, as her or as
`marco.bautista`: the loan is booked under that same account, with one
disbursement.

**What this does not cover.**

- The calls to the two services and the write to lending are not one
  atomic step. If both services succeed and lending's own write then fails,
  the account exists and the funds are released while the application
  shows the booking as not made. The next check or retry completes it, with
  the same key; nothing does so by itself. A real system would add a
  reconciliation job.
- Nothing marks a booking as in progress. A second check while the first is
  waiting for a service is accepted, asks the services with the same key,
  and one of the two is refused. A check that succeeded can therefore lose
  to one that failed: the application then shows a failed booking until it
  is retried.
- There is one PostgreSQL instance and no distributed lock. The row lock
  and the unique constraints are enough for that, and only for that.
- A booking cannot be cancelled or sent back.

### The simulated services and how to make one fail

There are four, each behind its own interface in `packages/contracts`, so
that a real provider later is a new adapter and no change to the workflow.

- **The credit bureau and the screening service** are tables in this
  repository, keyed by the applicant's reference. They answer the same way
  every time.
- **Core banking** opens a loan account and calculates its schedule;
  **disbursement** records the release of the funds. Each keeps what it did
  in a table of its own, one row for each idempotency key.

They call nothing outside, and label everything they return as simulated;
the label is carried into the decision record, the loan account, the
disbursement, the case history and the console.

Any signed-in user can open **Simulation** in the console and set any of
them to fail on its **next call only**, as an outage or as a timeout (the
API stops waiting after `PROVIDER_TIMEOUT_MS`). For the credit bureau and
the screening service a timeout is simply no answer. For core banking and
disbursement, which change something, an outage does nothing and a timeout
**does the work and then loses the answer**: that is the failure a retry
has to survive. While a failure is armed, every page says so. To see the
decision's failure case: arm a credit bureau outage, submit Maria Santos's
application (referred, no score, `R-BUREAU-UNAVAILABLE`), then open it and
choose **Run the decision again** (approved, 742). The booking's is
described above.

### Edition 2.0: the borrower's journey

The PRD's flows begin in the borrower's app and pass through other systems.
Edition 2.0 shows that, without building any of those systems for real:
each is a small simulation that runs on its own, in plain JavaScript on
Node's standard library, and none calls a real provider. The brief is
"strictly web only", so the borrower's app here is **a web page that stands
for it**, and says so on every screen.

```
borrower's app (page) --> loan microservice --> lending API (edition 2.0)
   :4002                    :4003  | |             :4001  |
                                   | |                    +--> fraud check :4005
                                   | +--> customer profile service :4004 <--+
                                   +----> e-signature service :4006 <-------+
```

When lending decides an application in edition 2.0 it asks the fraud check
about the applicant and the customer profile service for the income on
file, beside the credit bureau and the screening service (see "Policy
version 2" under [The automated decision](#the-automated-decision)). When
an application is approved, lending prepares an offer for the borrower,
who accepts and signs it in the app (see "The offer, the signature and the
checklist" below). When the loan is booked, the simulated disbursement
service credits the borrower's savings account at the customer profile
service (see "The funds reach the borrower's account" below).

**The two flows, start to finish.** F1 and F2, step by step, are near the
top of this file, under
[Walk through it](#walk-through-it-f1-f2-and-one-failure), with one
failure and its retry.

To see an application that is not approved, apply as **Ramon Cruz**: the
page reads "Not approved" and gives no reason; the console shows the
reason code to staff.

**The application the stack starts with.** Edition 2.0 does not start
empty. When the borrower's page is started by `docker compose`, its server
sends one application: Joel Reyes, ₱200,000 over 36 months, the three
consents given. Nobody pressed Apply, and the consents are the stack's,
given for a synthetic customer. It goes through the loan microservice's
own route with the body the Apply screen builds, so lending receives and
decides it as any application from the app, and its history reads "Sent
by the WhiteBank app (simulated)" at the time the stack started. Lending
has no other way in for it and does not know the difference.

- It is made **once for a database**: it carries one fixed safe-retry key,
  and lending answers a key it has seen with the application first made.
  A restart makes no second one. After `docker compose down -v`, the next
  start makes it again.
- The page's server says what became of it in two places. Its health
  answer, http://localhost:4002/health, carries `preparedApplication`:
  `pending`, `made`, `already there`, `not made`, or `not asked`. And it
  logs one line: `prepared application: made`, `already there, nothing
  made`, or `not made` with the status the loan microservice answered or
  that it could not be reached. The page is served, and healthy,
  whichever it is.
- It tries up to ten times, three seconds apart, waiting at most 20
  seconds for each answer. If it gave up, `docker compose restart
  borrower-app` tries again, safely.
- It is a call like any other to the loan microservice, so it uses up a
  failure set on **Simulation** for the loan service or the customer
  profile service, if one was left set when the page's server starts.
- The setting is `PREPARE_LOAN_SERVICE_URL` on the `borrower-app` service
  in `docker-compose.yml`. Without it nothing is sent
  (`simulated-borrower-app/app/prepare.js`).

**Every flow, to follow by hand.** [docs/manual-test-guide.md](docs/manual-test-guide.md)
has thirteen flows as numbered steps with what to expect at each: these two,
a staff-assisted application with an income mismatch stopped at an
authority limit, the decline, a return, each failure with its retry, and
edition 1.0. It also says, for each of the PRD's eight flows, what this
build shows and what it defers.

- **The borrower's app** (http://localhost:4002) opens with Maria Santos
  signed in; "Signed in as" switches to the other seeded customers. The
  sign-in is simulated: nobody types a password, and that is stated, not
  hidden. It shows the customer's savings account and loan application,
  an Apply screen (an amount, a tenor, three consents), the offer to
  accept and sign, and notifications. Apply is offered once an amount, a
  tenor and the three consents are chosen, and until then the screen says
  what it is waiting for. That is a courtesy of the page, not a rule:
  lending refuses an application with a consent missing whoever sends it.
- **The loan microservice** is the page's only backend. It holds the
  credential that lets the app reach lending, so none is ever in a
  browser, and **it holds no lending rule**: it sends what the borrower
  chose, with the income and obligations the customer profile service
  holds, and relays lending's answer in lending's words. An amount above
  the product's limit is sent, and refused by lending.
- **Lending** receives the application as "WhiteBank app (simulated)", an
  identity that is not staff and may do nothing else. It checks it by the
  rules that check a staff member's, records the three consents with their
  time, the version of the terms and **the channel**, and decides it at
  once. The staff console at http://localhost:4000 shows the channel in
  the applications list and on the application.
- **A safe-retry key** travels with every application from the app. Apply
  twice after no answer and there is still one application.

**The offer, the signature and the checklist.** In edition 2.0 an approved
application is not yet ready for booking: the borrower has to accept.

1. **Lending prepares the offer** as soon as an application is approved,
   by the policy or by an approver. It asks the simulated core banking
   service for the cost of the loan (a quote: no account is opened, and
   lending calculates none of it), the customer profile service for the
   account that will receive the funds, and the e-signature service to
   prepare the agreement. The application keeps its status, **Approved
   automatically** or **Approved**, while the offer awaits the borrower.
2. **The borrower opens the offer** from the dashboard of the app. It is
   already filled in: the name, the amount, the term, the monthly rate,
   the instalments, the total to repay, the receiving account, and the
   name as signature. There is nothing to type and nothing to attach.
   **Accept and sign** has the e-signature service record the signature,
   and then tells lending.
3. **Lending takes nobody's word for it.** The acceptance carries nothing:
   lending asks the e-signature service whether the agreement is signed,
   and by that customer, before it records anything. Not signed is refused
   (422, `/problems/agreement-not-signed`); no usable answer is refused
   with nothing recorded (503, `/problems/service-unavailable`), and can
   be sent again. Pressing twice signs once and accepts once.
4. **The pre-booking checklist** has four lines, each worked out by lending
   from its own records, and nobody ticks one: the approval is complete,
   the offer is accepted, the agreement is signed, a receiving account is
   on file. It runs when the borrower signs; when all four are met the
   application becomes **Ready for booking**, and only then can loan
   operations submit it. Submitting earlier is refused (422,
   `/problems/checklist-not-passed`) with each line not met listed.

The staff console at http://localhost:4000 shows all of it on the
application: the offer with its cost, **Documents**, and the checklist
line by line. To see it: apply as Maria Santos for ₱150,000 over 24 months
in the app, open **View your offer** (₱193,200.00 to repay in 24
instalments of ₱8,050.00), then look at the application as
`marco.bautista`: two lines met, two waiting for her, and no **Submit for
booking**. Sign in the app, and the console shows four lines met.

**An offer that could not be prepared.** If the core, the customer profile
service or the e-signature service does not answer, the application stays
approved with no offer, its history says which service it was, and loan
operations or the supervisor presses **Prepare the offer** on the
application. To see it: on the borrower's Simulation screen set the
e-signature service to an outage, apply as Maria Santos, then open the
application as `marco.bautista`. A customer with no account on file gets
no offer, and the console says why; the borrower's page keeps reading
"Received". Asking for an offer is refused for an application that is not
approved (404, as one that is not loan operations' to see) and for one
that already has an offer (409, `/problems/wrong-state`). An acceptance is
refused for an application that does not exist or is still a draft (404)
and for one with no offer awaiting the borrower (409).

**What a document is here.** A line under Documents: the agreement, its
envelope reference at the simulated e-signature service, and, once signed,
the signature reference and the time. **No file is generated, kept or
shown**, and there is no template and no certificate. An offer cannot be
declined, withdrawn or changed, and does not expire.

**The funds reach the borrower's account.** In edition 2.0 a booking
carries the receiving account of the offer the borrower signed, and the
database refuses a change to it, as it refuses a change to the booking's
terms. When the supervisor checks the booking:

1. lending asks the simulated core to open the loan account, as in edition
   1.0, and then checks one thing more: **the account costs what the
   borrower signed**. Its total to repay must equal the offer's. If not,
   nothing is stored and no funds are asked for;
2. lending asks the simulated disbursement service to release the funds to
   the receiving account. That service **credits the account at the
   customer profile service first**, as "Loan proceeds", and only then
   records the release, both under the booking's one key;
3. lending checks that the answer names the account it asked for, and
   stores the loan. A release that names another account, or none, is not
   stored: the booking fails, saying the answer did not agree.

**A retry credits once.** Every step carries the booking's key, and each
service does a keyed step once. So whatever fails and is retried, the
account is credited one time: if the customer profile service is
unavailable, nothing is credited and the booking fails; if it credits and
its answer is lost, the booking fails with the money already in the
account, and the retry finds the credit made and adds nothing. To see it:
bring Maria Santos's application to **Awaiting booking check**, set the
customer profile service to a **timeout** on the borrower's Simulation
screen, and check the booking as `ella.reyes`. It fails after three
seconds; the balance has already risen. Retry as `marco.bautista`: the
loan is booked, and the account has one "Loan proceeds" line.

The simulated services outside lending keep their state in **one file
each**, written whole at every change, on a volume. That is safe for one
process for each service, which is what runs here, and it is the limit:
two copies of a service would not share a key. `docker compose down -v`
empties them with the databases, and the balances start again from the
seeded ones.

**Making one of them fail.** Open **Simulation** in the borrower's app. The
loan microservice, the customer profile service and the e-signature
service can each be set to fail their **next call only**: an outage
answers 503 at once and does nothing; a timeout does the work and gives no
answer, so the caller gives up and reports 504. **A failure is used up by
a step, never by a screen refreshing itself.** Applying, accepting and
signing, and every call lending makes (the income on file, the receiving
account, the credit of a loan's funds) are steps. The dashboard and the
list of customers are not: the loan microservice marks those reads, and a
simulated service answers a marked read normally and leaves its setting
alone. So a failure waits for the step it was set for, however many
borrower's pages are open. While one is set the page also says so and
stops refreshing by itself. To see it: set the customer profile service to an outage,
apply as Maria Santos (the page says which service was unavailable, and
nothing is created), then press Apply again. Every simulated service also
has the same control on its own address (`GET` and `PUT /control`).

The fraud check has no screen. It is set from the command line:

```bash
curl -X PUT http://localhost:4005/control -H 'Content-Type: application/json' -d '{"nextCall":"OUTAGE"}'
```

Then submit an application in the staff console at http://localhost:4000:
it is referred with `R-FRAUD-UNAVAILABLE` and no score, and **Run the
decision again** decides it once the fraud check answers. To see the
income check, capture Maria Santos's application there with a declared
income of ₱85,800.01: it is referred with `R-INCOME-MISMATCH`.

Open the page at `http://localhost:4002`, as written: the loan
microservice allows that origin and no other, so the same page opened as
`http://127.0.0.1:4002` cannot reach it.

**The console follows lending without being reloaded.** In edition 2.0 a
list (Applications, Approvals, Bookings) and an application's page show a
change made elsewhere as it happens: leave Bookings open as
`marco.bautista`, apply as Maria Santos in the app, and her application is
on his list about a second later. Nothing is asked on a timer. How it
works:

1. **Lending announces every change, in the transaction that makes it.**
   Every change to an application writes its case-history entry in its
   own transaction, and in edition 2.0 that same transaction issues a
   PostgreSQL `NOTIFY`.
   The database delivers a notification when its transaction commits and
   discards it otherwise, so a change that is rolled back announces
   nothing, and none commits unannounced. An event raised in the API's own
   memory could do neither, and would reach only the process that made the
   change.
2. **The API passes each announcement on** to signed-in staff as a stream
   of server-sent events (`GET /api/changes`). One connection of the API's
   own listens on the database's channel; if it is lost, the API listens
   again and tells everyone to look, since something may have been missed.
3. **The event says that something changed, and nothing about what.** So
   every staff role may listen, and none learns of an application it may
   not open. The page then reads its data again, and the API decides what
   that user sees, as on any read.
4. **The console's server relays the stream**, so the browser asks only
   the console and holds no token. A page with a form somebody is filling
   in is not read again under them.

A stream ends after five minutes and is opened again, so that a session is
checked at least that often. Edition 1.0 announces nothing, has no such
route (404) and its console opens no stream. The borrower's page is a
different program and still asks its own backend every three seconds.

**A loan officer can ask for bank statements (the PRD's F2, steps 03 to
05).** On a referred application, after reading the case, the loan officer
presses **Request bank statements** and confirms. The application becomes
"Bank statements requested" and leaves his work queue: it now waits for
its borrower. The borrower's page shows the request; **Upload statements**
answers it. Lending then asks the customer profile service, by itself, for
the last three months of income into that customer's account, compares the
average with the income declared, and returns the application to review
with the result: "Income confirmed", or not. The officer sees it on the
application's page and again on the page where he recommends.

- **What is simulated, plainly.** No file is uploaded or kept. The bank
  already holds its own customer's account, so the "upload" is a press and
  the statements are the customer profile service's record of three
  months of income, which is synthetic. The page and the case history
  both say so.
- **Who decides what.** The service gives months and an average. Whether
  they bear out the declared income is lending's: confirmed when every
  month asked for is covered and the declared income is at most 10% above
  the average, the tolerance policy v2 already uses, stored with the
  result. The automated decision is not made again: the analysis is
  evidence for a person's recommendation.
- **If the service does not answer**, the statements are still received,
  the analysis reads "not available", and the loan officer can run it
  again. A run that still gets no answer records nothing and can be
  repeated.
- One request for an application. The borrower is told that statements
  are needed and that they were received, and nothing of the analysis.

**The console of edition 2.0 looks like the project's prototype.** The
project team's prototype shows staff one shell: a dark sidebar of grouped
links, a top bar, its own palette and type, counts above each list, and an
application's page in two columns under a row of stages. The Program
Mechanics calls the prototype "for reference only: use it to understand the
intended screens and flows, but build your own MVP", so the console of
edition 2.0 takes that design, in code written here, for the pages this
build has:

- **The frame.** A sidebar with the signed-in role's links in groups, and a
  top bar with where the page is, "Simulated services", "Edition 2.0", who
  is signed in and the way out. On a phone the sidebar opens from a button.
- **Bookings, as the prototype's Booking screen.** Counts across the top;
  "Ready to book" and "Waiting for checker" as lists of their own, then
  the rest; and beside them the pre-booking checklist of one application
  with the act the API allows the signed-in user. The act still opens the
  page where it is confirmed.
- **Views of a role's own list.** Loan operations also get Work queue,
  Documents and signing, Disbursements and Booking exceptions; a loan
  officer gets Work queue. Each is that role's list, filtered by status
  (`/bookings?view=signing`): the API is asked nothing new.
- **Stages.** An application's page shows Application, Decision, Review,
  Approval, Offer, Booking, Released, with the stage it stopped at marked
  when it was declined or its booking failed.

What it leaves out, on purpose: SLA watch, the credit committee,
collateral, collections, reports, configuration, search, notifications, the
role switcher and the tenant's name. None of those is built, and a link
that led nowhere would misstate the build. The prototype's bank-wide
figures ("booked today", "median approval to cash") are not shown either:
the counts on a page are counts of the rows that page lists, never sums of
money.

The look decides nothing. Which rows a user is given and what they may do
are the API's to say; a view, a count and a stage are read from what it
returned. The type (Manrope, JetBrains Mono) is installed with the console
and served by it, so no page asks another site for anything. The console
has no setting for the look: it reads the edition from the API's health
answer. Edition 1.0's console keeps the header and the look it had.

**What is simulated, plainly.** The borrower's sign-in; every figure and
account; that the services trust each other without authentication (every
port is published on this machine only). Edition 1.0 has none of this: its
answers, its console and its tests are as they were, and the routes of
edition 2.0 answer 404 there.

### What this release does not do

It is one personal loan, from application to booking. Left out on purpose:

- **The borrower's side, for real.** Edition 1.0 has none: the loan
  officer captures the application. Edition 2.0 simulates what is described
  above: the application, the dashboard with its savings account, the
  offer with its signature, the loan and the notifications. It is not a
  borrower-facing product, the sign-in is a list to choose from, and
  there is no mobile app.
- **Documents.** No uploads and no generated loan documents. No bank
  statement is read: in edition 2.0 the borrower's "upload" is one press,
  and the analysis is of three invented months of income that the
  simulated customer profile service holds for each seeded customer.
  Edition 1.0 has no statement step at all. Edition 2.0 records that an
  agreement was sent and signed at a simulated e-signature service; there
  is no file behind it.
- **After booking.** No repayments, collections, restructuring or closure,
  and a booking cannot be cancelled.
- **Other products and configuration.** One seeded Personal Loan. Its
  limits and rates are seeded data and the decision policy is code, with a
  version; there are no screens to change them.
- **A learned score.** The score is a small, fixed scorecard on simulated
  bureau data.
- **Production concerns.** A demo sign-in with one shared password (no
  single sign-on, no second factor), one tenant, no notifications, reports
  or regulatory extracts, and no hosted deployment.

The limits of what is built are stated where they apply: under
[Booking a loan](#booking-a-loan), in the decisions in `docs/adr/`, and in
each change's design note under `openspec/changes/archive/`.

## API

Every route needs a session except sign-in and the health check. "Any
signed-in user" below means any staff member. Money is
integer centavos in every request and response (`...Centavos`).

The routes under `/api/channel` exist in edition 2.0 only, and are for
the borrower's app and nobody else: its backend sends the channel
credential as a bearer token, not a session, and no staff role may call
them ([ADR-005](docs/adr/005-two-editions-and-outside-simulated-services.md)).
In edition 1.0 they answer 404 to everyone.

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
| `GET /api/applications/:id` | loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved | One application with its case history, and what the caller may do |
| `PATCH /api/applications/:id` | loan officer | Changes a draft: a field not sent is left alone, `null` clears it |
| `POST /api/applications/:id/submit` | loan officer | Submits a complete draft and decides it |
| `POST /api/applications/:id/decision` | loan officer | Runs the decision again: for an application whose decision did not run, or was made without a service |
| `GET /api/applications/:id/decisions` | loan officer | Every decision record of an application, oldest first |
| `POST /api/decisions/:id/replay` | loan officer | Runs a record's policy version on its stored inputs and compares the results; stores nothing |
| `POST /api/applications/:id/recommendation` | loan officer | Recommends approval at an amount and a tenor, or decline, on a referral |
| `POST /api/applications/:id/approve` | approver | Approves at the recommended terms, within the caller's authority limit |
| `POST /api/applications/:id/decline` | approver | Declines, with a reason code and a note, within the caller's authority limit |
| `POST /api/applications/:id/return` | approver | Returns the case to the loan officer, with a note |
| `POST /api/applications/:id/escalate` | approver | Passes up a case above the caller's authority limit |
| `GET /api/approvals` | approver | The applications awaiting an approver, longest waiting first |
| `GET /api/review/reason-codes` | loan officer, approver | The reason codes for an override or a decline |
| `POST /api/applications/:id/booking` | loan operations | Submits an approved application for booking, at its approved terms |
| `POST /api/applications/:id/booking/check` | loan operations supervisor | Checks a pending booking, which books the loan; answered with the application, booked or failed |
| `POST /api/applications/:id/booking/retry` | loan operations, loan operations supervisor | Tries a failed booking again, with the same idempotency key |
| `GET /api/bookings` | loan operations, loan operations supervisor | Applications approved or further along towards being booked, the latest change first (at most 200) |
| `GET /api/simulation` | any signed-in user | How each simulated service will answer its next call |
| `PUT /api/simulation/:service` | any signed-in user | Sets `CREDIT_BUREAU`, `SCREENING`, `CORE_BANKING` or `DISBURSEMENT` to `OK`, `OUTAGE` or `TIMEOUT` for its next call |
| `POST /api/channel/applications` | the borrower's app, in edition 2.0 only | Receives a complete application for a customer, on the customer's behalf: created, submitted and decided in one request. Needs an `Idempotency-Key` header; a repeat creates nothing |
| `POST /api/channel/applications/:id/offer/acceptance` | the borrower's app, in edition 2.0 only | The borrower accepted the offer and signed. Lending asks the e-signature service before it records anything; an offer accepted before is answered as it stands |
| `POST /api/applications/:id/offer` | loan operations, loan operations supervisor, in edition 2.0 only | Asks for the offer of an approved application that has none to be prepared; answered with the application, prepared or not |
| `POST /api/applications/:id/statement-request` | loan officer, in edition 2.0 only | Asks a referred applicant for the last three months of bank statements, through the borrower's app. The application then waits for them. One request for an application |
| `POST /api/channel/applications/:id/statements` | the borrower's app, in edition 2.0 only | The customer's statements are given. Lending has them analysed by the customer profile service, for its own applicant, and returns the application to review; received before, it is answered as it stands |
| `POST /api/applications/:id/statement-analysis` | loan officer, in edition 2.0 only | Runs again an analysis that was not available. An answer is recorded; none is refused with 503 and records nothing |
| `GET /api/changes` | any signed-in user, in edition 2.0 only | A stream of server-sent events: `ready` when it opens, `changed` whenever a change in lending is committed, `ping` now and then. An event says that something changed and nothing about what. It ends by itself after `CHANGE_STREAM_MAX_MS` |
| `GET /api/channel/customers/:customerReference/applications` | the borrower's app, in edition 2.0 only | Where a customer's applications stand, from every channel, newest first: no decision, score, reason or staff name |

A refusal is an RFC 9457 problem document (`application/problem+json`) with a
stable `type`, and an `errors` list when it concerns particular fields.

| Status | `type` | When |
|---|---|---|
| 400 | `/problems/validation-failed` | A value is not well formed: not a whole number, negative, too large, a zero income, an unknown field, a malformed id |
| 401 | `/problems/not-signed-in` | No session, or one that is unknown or expired |
| 401 | `/problems/invalid-credentials` | Wrong username or password |
| 403 | `/problems/not-permitted` | The role may not do this, or the route declares no access rule |
| 403 | `/problems/above-authority` | The amount is above the approver's authority limit, with both amounts stated |
| 422 | `/problems/checklist-not-passed` | Edition 2.0: submitting for booking an approved application whose pre-booking checklist is not passed, each line not met listed |
| 422 | `/problems/agreement-not-signed` | Edition 2.0: accepting an offer whose agreement the e-signature service does not show as signed by the customer |
| 503 | `/problems/service-unavailable` | Edition 2.0: an acceptance for which the e-signature service gave no usable answer. Nothing was recorded, and the request can be sent again |
| 409 | `/problems/safe-retry-key-reused` | Edition 2.0: the borrower's app sent a safe-retry key that was already used for another customer |
| 403 | `/problems/maker-checker` | The caller made the recommendation, or submitted the booking, and so cannot act on it |
| 404 | `/problems/not-found` | No application, decision record or simulated service with this id or name, or an application that is not this role's to see |
| 409 | `/problems/wrong-state` | The application is not in a status that allows this: no longer a draft, already decided, not referred, not awaiting approval, not awaiting this booking act, or just changed by another request |
| 422 | `/problems/outside-product-limits` | An amount or tenor outside the product's limits, with the limit stated |
| 422 | `/problems/application-incomplete` | Submitting without every required item, each one listed |
| 422 | `/problems/terms-not-allowed` | Recommended terms outside the product's limits, or an amount above the one applied for |
| 422 | `/problems/override-reason-required` | A recommendation that differs from the system's, without a reason code and a rationale |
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

`pnpm dev` runs edition 1.0. Edition 2.0 needs the outside services beside
it, and is run with `docker compose up --build`.

| Command | What it does |
|---|---|
| `pnpm lint` | ESLint for the API, the console and the simulated outside systems; type-check for the contracts |
| `pnpm test` | Unit tests: Jest for the API, Vitest for the console and for the simulated outside systems |
| `pnpm test:e2e` | HTTP-level API tests against a real PostgreSQL (needs `pnpm db:up`) |
| `pnpm build` | Builds every package in dependency order |
| `pnpm qa` | The full QA pass: everything above, then a browser driving the Docker Compose stack. Writes the test report |

## Quality gate

Every change must pass lint, the unit tests and the HTTP-level API tests
before it is committed, and CI runs the same checks, all of them, on every
pull request and on `main`. The tests run again each time they are asked
for: no result is replayed from a cache.

Where the tests for each thing are:

| What is tested | Where |
|---|---|
| The decision rules: knockouts before any score, every band at its boundary, each referral trigger; approve, refer and decline | `apps/api/src/decisioning/policy/policy-v1.spec.ts`, `apps/api/test/decisions.e2e-spec.ts` |
| Edition 2.0: policy v2's fraud flag and income mismatch at their boundaries; that v2 has every number of v1 and decides as v1 does over 73,920 combinations on v1's lines and 5,184 more with other tenors, incomes and amounts; a fraud check or profile service that does not answer; replay of a v1 record in edition 2.0 | `apps/api/src/decisioning/policy/policy-v2.spec.ts`, `apps/api/test/decisions-v2.e2e-spec.ts`, `apps/api/src/simulators/outside-adapters.spec.ts` |
| A stored decision replays to the same result, and one that was altered does not | `apps/api/test/decisions.e2e-spec.ts`, `apps/api/src/decisioning/decision.service.spec.ts` |
| Amounts and tenors outside the product's limits; incomplete applications | `apps/api/test/applications.e2e-spec.ts`, `apps/api/src/applications/application-rules.spec.ts` |
| Role boundaries: every route, as every role and with no session | `apps/api/test/access-matrix.e2e-spec.ts`, `apps/api/test/access-rules.e2e-spec.ts`, and with each feature's tests |
| Authority limits and maker-checker | `apps/api/test/review.e2e-spec.ts`, `apps/api/src/review/review-rules.spec.ts`, `apps/api/test/booking.e2e-spec.ts` |
| Exact interest, rounding and repayment schedules | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| No duplicate booking or disbursement; a failed booking and its safe retry | `apps/api/test/booking.e2e-spec.ts`, `apps/api/test/booking-simulators.e2e-spec.ts` |
| Each simulated service made to fail, by an outage and by a timeout | `apps/api/test/simulation.e2e-spec.ts`, `apps/api/test/decisions.e2e-spec.ts`, `apps/api/test/booking-simulators.e2e-spec.ts` |
| The case history of every state change | `apps/api/test/case-history.e2e-spec.ts`, and with each feature's tests |
| What the database itself refuses; migrations undone and applied again | `apps/api/test/lending-schema.e2e-spec.ts`, `apps/api/test/migrations.e2e-spec.ts` |
| The staff console: its wording, forms and server actions | `apps/backoffice/src/**/*.test.ts` and `*.test.tsx` |
| Edition 2.0: the app's identity, an application from the app by the same rules, the safe-retry key, what the app is told, and that edition 1.0 has none of it | `apps/api/test/channel.e2e-spec.ts`, `apps/api/test/access-matrix.e2e-spec.ts` (every route in both editions) |
| Edition 2.0: the offer prepared after every kind of approval, its cost the core's quote; an offer that could not be prepared, and prepared again; acceptance on the e-signature service's word alone; the four lines of the checklist; a booking refused until they are met; what the database refuses of an offer | `apps/api/test/offers.e2e-spec.ts`, `apps/api/src/offers/offer-rules.spec.ts`, `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| Edition 2.0: the funds released to the account the offer names, credited once whatever is retried; a release to another account, or an account that costs more than was signed, not stored; the loan in what the app is told | `apps/api/test/release.e2e-spec.ts` |
| Edition 2.0: a committed change is announced and one that is rolled back is not; the stream of changes, who may listen, that it says nothing of what changed, that it ends, and that the listener recovers when its connection is cut; the console's relay and when a page is read again | `apps/api/test/changes.e2e-spec.ts`, `apps/backoffice/src/lib/live.test.ts`, `apps/backoffice/src/app/live/route.test.ts`, `apps/backoffice/src/components/live-updates.test.tsx`, `qa/tests/live.v2.spec.ts`, and for edition 1.0 having none of it `qa/tests/live.ui.spec.ts` |
| Edition 2.0: the console's frame and look after the prototype; each role's links and that every one leads to a page; the views, counts and stages; the Bookings page and that its panel offers a user only the API's act; that the stylesheet cannot reach edition 1.0 and no page asks another site for anything | `apps/backoffice/src/lib/console-look.test.ts`, `list-views.test.ts`, `navigation.test.ts`, `src/app/prototype-look.test.ts`, `src/components/console-shell.test.tsx`, `shell-frame.test.tsx`, `bookings-board.test.tsx`, `look-parts.test.tsx`, `qa/tests/frame.v2.spec.ts`, and for edition 1.0 having none of it `qa/tests/frame.ui.spec.ts` |
| Edition 2.0: asking a referred applicant for bank statements; who may and when; the receipt from the app and that another customer's is refused; the analysis and exactly where "confirmed" ends; a service that does not answer and the analysis run again; what the borrower is and is not told; the database's guards; and that edition 1.0 has none of it | `apps/api/src/statements/statement-rules.spec.ts`, `apps/api/test/statements.e2e-spec.ts`, `apps/api/src/simulators/outside-adapters.spec.ts`, `apps/backoffice/src/lib/statements.test.ts`, `src/components/statements-card.test.tsx`, `simulated-services/customer-profile/test`, `simulated-borrower-app/*/test`, `qa/tests/statements.v2.spec.ts` |
| The simulated outside services: each one's behaviour, its one-call failure control, and state that survives a restart | `simulated-services/*/test` |
| The loan microservice relays and decides nothing; the page's own logic, and that no credential is in it; the one application the page's server sends when the stack starts, its tries, and that the page is served whether or not it could be made | `simulated-borrower-app/*/test`, and in the running stack `qa/tests/prepared.v2.spec.ts` |

`pnpm qa` is the full pass on top of that. The browser tests of the two
editions run side by side, since the two systems share nothing; inside
each, tests run one at a time. It runs its layers in order:
static checks, API unit tests, console unit tests, the tests of each
simulated outside system, HTTP-level API tests against a real PostgreSQL,
and system tests in which Playwright drives a browser (at desktop and phone
size) against the containers a reviewer would run: the console of edition
1.0, and the borrower's app with the console of edition 2.0. It then writes `docs/qa/automation-test-report.md` from the result
files the test runners produced. That report is generated, never edited.
Its header says which code it covered and when.

The browser tests in `qa/tests` take every flow through the console as
its users would: signing in as each role, capturing an application, a loan
approved automatically and booked, a referred loan reviewed, approved within
an authority limit and booked, and a service that fails with its retry. The
tests named `*.v2.spec.ts` do the same for edition 2.0, starting in the
borrower's app: applying, the offer, signing, what the console shows at
each step, and both flows whole, from the borrower's screen to the
borrower's balance (`qa/tests/journey.v2.spec.ts`). To watch them in a visible browser, slowed enough to follow:

```bash
pnpm --filter @whitebank/qa system-test:watch      # edition 1.0
pnpm --filter @whitebank/qa system-test:watch:v2   # edition 2.0, with the borrower's app
```

They add applications to the database they run against. See "Starting
again" above to empty it.

First time on a machine, run `pnpm qa:install` to download the browser.

## Layout

```
apps/
  api/          NestJS 11: rules, permissions, state changes, simulators
  backoffice/   Next.js 16: the staff console
packages/
  contracts/    Port interfaces for the external services (types only)
simulated-borrower-app/   Edition 2.0, outside lending, plain JavaScript:
  app/          the borrower's app as a web page (HTML, CSS, JavaScript)
  loan-service/ its own backend, the loan microservice
simulated-services/       Edition 2.0, outside lending, plain JavaScript:
  kit/          what they share: HTTP server, failure control, file store
  customer-profile/  fraud-check/  e-signature/
qa/             QA automation: browser and whole-system tests, and the report generator
openspec/       Behaviour specs and change proposals
docs/adr/       Binding decisions, with numbered rules
docs/qa/        The automation test report, written by `pnpm qa`
docs/           AI evidence log, manual test guide
TECHNICAL-DOCUMENTATION.md   How the system is built, part by part
```

The lending modules depend only on the interfaces in `packages/contracts`.
The simulators that implement them live in `apps/api/src/simulators`, and a
lint rule stops any other module importing from there, so a real provider can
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
| `PROVIDER_TIMEOUT_MS` | API | How long an external service is waited for before it is treated as not answering, in milliseconds (default 3000) |
| `CHANGE_STREAM_MAX_MS` | API, edition 2.0 | How long a stream of changes stays open before it ends and the console opens the next, in milliseconds (default 300000, at least 100) |
| `EDITION` | API | `1.0` or `2.0` (default `1.0`). `2.0` switches on the borrower's journey and requires the four below |
| `CUSTOMER_PROFILE_URL`, `FRAUD_CHECK_URL`, `ESIGNATURE_URL` | API, edition 2.0 | Where the simulated outside services answer. Services of this repository, never a real provider |
| `CHANNEL_API_KEY` | API and loan microservice, edition 2.0 | The credential the borrower's app's backend sends to lending: at least 32 letters, digits, `-` or `_`. A local default is in `docker-compose.yml`; set your own for any shared copy |
| `LENDING_URL`, `APP_ORIGIN` | Loan microservice | Where lending is, and the one page allowed to call the service from a browser |
| `LOAN_SERVICE_PUBLIC_URL` | Borrower's app | Where the browser finds the loan microservice (default `http://localhost:4003`) |
| `DATA_DIR` | Customer profile and e-signature services | Where the service keeps its one state file. Unset, it keeps its state in memory |
| `API_INTERNAL_URL` | Console | Address of the API as seen from the Next.js server |
| `DEMO_PASSWORD_HINT` | Console | Optional, local only: when set, the sign-in page lists the seeded users and shows this password |
| `SESSION_COOKIE_SECURE` | Console | The session cookie is HTTPS-only unless this is `false`; set to `false` only for the plain-HTTP local run |
| `TEST_DATABASE_URL` | API tests | Overrides the default test database |

## Stack

Node 22, NestJS 11, TypeScript 5, TypeORM 0.3 on PostgreSQL 16, Jest.
Next.js 16, React 19, Tailwind CSS 4, shadcn/ui on Radix, Vitest, ESLint 9.
pnpm 9 workspaces, Turborepo, GitHub Actions, OpenSpec.

The simulated outside systems of edition 2.0 are deliberately outside this
stack: plain JavaScript on Node 22's standard library, with no runtime
dependency and no build. They stand for systems that are not lending.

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
