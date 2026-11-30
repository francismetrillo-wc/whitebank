# Manual test guide

Every user flow this build has, as steps to follow by hand, with what to
expect at each. Each flow below is also a browser test in `qa/tests/`,
named at its end, so a step that goes wrong by hand can be compared with
one that is known to pass.

## Before you start

```bash
docker compose up --build        # both systems; the first run builds the images and is the slow one
```

| | Edition 1.0 | Edition 2.0 |
|---|---|---|
| Staff console | http://localhost:3000 | http://localhost:4000 |
| Borrower's app (a web page that stands for it) | none | http://localhost:4002 |

Open the app as `localhost`, as written, not `127.0.0.1`.

Staff, in both editions, password `whitebank-demo` for all:

| User | Role | Notes |
|---|---|---|
| `paolo.tan` | Loan officer | captures applications, recommends on referrals |
| `rina.aquino` | Approver | authority ₱1,000,000 |
| `ben.castro` | Approver | authority ₱250,000 |
| `marco.bautista` | Loan operations | submits bookings |
| `ella.reyes` | Loan operations supervisor | checks bookings |

Customers, with what the decision does for each:

| Customer | Savings account | What happens |
|---|---|---|
| Maria Santos | ending 4821, ₱42,350.75 | approved automatically: score 742, grade A |
| Joel Reyes | ending 7356, ₱8,120.40 | referred: thin credit file, score 612, grade C |
| Ramon Cruz | ending 1190 | declined: sanctions match, no score |
| Nico Villareal | ending 6602 | referred: debt at 43% of income |
| Rafael Gomez | ending 9047 | referred when asking for more than ₱300,000 |

**To start again from nothing**: `docker compose down -v`, then
`docker compose up --build`. That empties both editions.

Use two browser tabs for the flows of edition 2.0: the app in one, the
console in the other. The console follows what happens in the app without
being reloaded.

The console of edition 2.0 (port 4000) looks like the project's prototype:
a dark sidebar at the left with your role's links, and a top bar with your
name and **Sign out**. Where a step below says **Bookings**,
**Applications** or **Approvals**, that is the link of that name in the
sidebar. On a phone the sidebar opens from the button at the top left. The
console of edition 1.0 (port 3000) has its links across the top, as before.

## The PRD's eight flows, and what this build shows of each

The brief scores a narrow slice done correctly, from application to
booking, and gives nothing for breadth. So two flows are built whole, two
are shown as far as the slice reaches, and four are deferred on purpose.

| PRD flow | In this build | Tested below as |
|---|---|---|
| F1 Auto-approved personal loan | **Whole**, from the borrower's screen to the borrower's balance | Flow 1 |
| F2 Referred applicant with counter-offer | **Whole**, all ten steps: the referral, the review, the request for bank statements, the borrower giving them in the app, their analysis, the counter-offer, approval, signature, booking and release. The statements are not files: the "upload" is a press and the analysis is the simulated customer profile service's | Flow 2 |
| F3 Branch-assisted application with income mismatch | **The pipeline**: a staff-assisted application, the income mismatch, the referral, review and approval. The loan officer captures it; there is no branch officer role and no scanned payslip | Flow 3 |
| F4 Email or file intake | Deferred: no intake of files, no extraction | none |
| F5 Home loan through committee | Deferred: one product, no collateral, no committee. What it shares with this build, an amount above an approver's authority being stopped and passed up, is in Flow 3 | Flow 3, in part |
| F6 Auto-decline and compliance escalation | **The decline**: knocked out with a reason code, read-only for staff, and a plain "Not approved" for the borrower. There is no compliance role or queue | Flow 4 |
| F7 Delinquent loan through restructuring | Deferred: nothing after booking | none |
| F8 Configuration and model change | Deferred as screens. What exists: two policy versions in the code, and a decision replays under the version that made it | Flow 13, in part |

## Flow 1 · F1: a loan approved automatically (edition 2.0)

1. **App, as Maria Santos.** Note the balance, ₱42,350.75. Press
   **Apply for a personal loan**, choose **₱150,000** and **24 months**,
   tick the three consents, press **Apply**. (Until all three are ticked
   **Apply** cannot be pressed, and the screen says what it is waiting
   for.)
   *Expect:* "Application received" and a reference, `APP-…`.
2. **Back to home.** *Expect:* the application reads **Offer ready**.
   Press **View your offer**. *Expect:* ₱150,000.00, 24 months, 1.20% a
   month, 24 instalments of ₱8,050.00, ₱193,200.00 to repay, the account
   ending 4821, her name as signature, nothing to type.
3. **Console, as `marco.bautista`, Bookings.** *Expect:* her application
   is already in the list. Open it. *Expect:* **Approved automatically**;
   the offer "Sent to the borrower, awaiting acceptance"; the checklist
   2 of 4 met; no **Submit for booking**.
4. **App:** press **Accept and sign**. *Expect:* "Signed", and in the
   console tab, without reloading, **Ready for booking**, 4 of 4 met, and
   **Submit for booking**.
5. **Console:** **Submit for booking**, confirm. *Expect:* **Awaiting
   booking check**, and no "Check and book" for Marco: nobody checks
   their own booking.
6. **Console, as `ella.reyes`:** open it from Bookings, **Check and book**,
   confirm. *Expect:* **Booked**; a loan account `LN-…`; 24 instalments of
   ₱8,050.00; "Released to the savings account ending 4821".
7. **App.** *Expect, without reloading:* a notification that ₱150,000.00
   was released; balance **₱192,350.75**; "Loan proceeds +₱150,000.00";
   **My loan** with the loan account and the first due date; four
   notifications under the bell, newest first.

Browser test: `journey.v2.spec.ts`, "F1: …".

## Flow 2 · F2: a referred applicant, bank statements and a counter-offer (edition 2.0)

The numbers in brackets are the boxes of the PRD's F2.

1. **Nothing to do.** Joel Reyes's application for **₱200,000** over
   **36 months** is already there: the stack sent it when it started,
   once for a database, because the PRD's F2 begins at the referral. In
   the **app**, as **Joel Reyes** (₱8,120.40), *expect* **Received**; the
   page never says why. (On a system where it was already taken further,
   apply as him again, or start from fresh data with
   `docker compose down -v` and `docker compose up --build`.)
2. **Console, as `paolo.tan`, Work queue** [01, 02]. *Expect:* his case is
   there. Open it. *Expect:* **Referred for review**, the **Review**
   stage, score 612, grade C, reason `R-THIN-FILE`, recommended terms
   ₱100,000.00, and a **Bank statements** card saying none were asked for.
3. **Request bank statements** [03], then **Confirm and request
   statements**. *Expect:* **Bank statements requested**; the card says
   Paolo Tan asked and that it waits for the borrower; no **Recommend**;
   the case is gone from **Work queue** and still in **Applications**.
   Leave the application's page open.
4. **App, as Joel** [04]. *Expect, without reloading:* **Bank statements
   needed**, and "WhiteBank needs the last 3 months of bank statements
   for APP-…". Press **Give bank statements**. *Expect:* the savings
   account ending 7356, and that no file is uploaded or kept. Press
   **Upload statements**. *Expect:* "Statements received"; back home,
   **Received** again; under the bell, **Bank statements needed** and
   **Statements received** above the one for the application.
5. **Console** [05]. *Expect, without reloading:* **Referred for review**
   again, back in the **Work queue**, and on the card **Income
   confirmed**, Simulated: 3 of 3 months, an average of ₱54,800.00
   against ₱56,000.00 declared. The case history has the receipt, by the
   app, and the analysis, by the system.
6. **Recommend** [06]. *Expect:* the same analysis on this page. Amount
   `120,000`, tenor `36`, reason `RV-INCOME-VERIFIED`, a rationale. Send.
   *Expect:* **Recommended, awaiting approval**, and no Approve for Paolo.
   (Leave the reason out first to see it asked for.)
7. **Console, as `rina.aquino`:** Approvals, open it [07]. *Expect:*
   "₱120,000.00 against your authority of ₱1,000,000.00". **Approve**,
   confirm. *Expect:* **Approved**, ₱120,000.00 over 36 months at 1.60% a
   month.
8. **App, as Joel** [08]. *Expect:* "Your offer is ready". Open it: 35
   instalments of ₱5,253.33 and a last one of ₱5,253.45, ₱189,120.00 to
   repay. **Accept and sign**.
9. **Console:** `marco.bautista` submits for booking, `ella.reyes` checks
   [09, 10]. *Expect:* **Booked**, 36 instalments, the last ₱5,253.45,
   "Released to the savings account ending 7356".
10. **App.** *Expect:* balance **₱128,120.40**, "Loan proceeds
    +₱120,000.00".

To see the analysis fail safely: before step 4's **Upload statements**,
open **Simulation** in the app and set the customer profile service to an
outage. *Expect* in the console: **Analysis not available**, and **Run
the analysis again**, which gives **Income confirmed**.

Steps 3 to 5 may be left out: Paolo may recommend straight from step 2,
as before.

Browser tests: `statements.v2.spec.ts` (steps 2 to 6) and
`journey.v2.spec.ts`, "F2: …" (the rest).

## Flow 3 · F3: a staff-assisted application with an income mismatch, stopped at an authority limit (edition 2.0)

1. **Console, as `paolo.tan`:** Applications, **New application**, choose
   **Maria Santos**. Amount `300,000`, tenor `36`, **Declared monthly
   income** `95,000` (the bank has ₱78,000.00 on file), tick the three
   consents. **Save draft**, then **Submit application** and confirm.
   *Expect:* **Referred for review**, Policy v2, reason
   `R-INCOME-MISMATCH`, and the rule "₱95,000.00 declared against
   ₱78,000.00 on file".
2. **Recommend** at `300,000` over `36` with the reason
   `RV-INCOME-VERIFIED`. *Expect:* **Recommended, awaiting approval**.
3. **As `ben.castro`:** open it. *Expect:* "₱300,000.00 is above your
   authority of ₱250,000.00", no Approve. **Escalate**, confirm.
   *Expect:* **Escalated to a higher authority**.
4. **As `rina.aquino`:** **Approve**, confirm. *Expect:* **Approved**, and
   the offer "Sent to the borrower, awaiting acceptance".
5. **App, as Maria Santos:** **View your offer**, **Accept and sign**. An
   application captured by staff is signed in the app too.
6. **Console:** `marco.bautista` submits, `ella.reyes` checks.
   *Expect:* **Booked**, 36 instalments, released to the account ending
   4821; the app's balance up by ₱300,000.00.

The boundary: a declared income of `85,800.00` (exactly 10% above) is
approved; `85,800.01` is referred.

Browser tests: `console.v2.spec.ts`, "F3: …"; `decision-v2.v2.spec.ts`.

## Flow 4 · F6: an automatic decline (edition 2.0)

1. **App, as Ramon Cruz:** apply for **₱50,000** over **12 months**.
   **Back to home.** *Expect:* **Not approved**, "We are not able to offer
   you this loan.", and no reason, score or code anywhere.
2. **Console, as `paolo.tan`:** open it. *Expect:* **Declined**, reason
   `K-SANCTIONS`, "No score was calculated.", and nothing to recommend,
   run again, offer or book.
3. **As `marco.bautista`:** Bookings. *Expect:* it is not listed.

Browser tests: `console.v2.spec.ts`, "F6: …"; `journey.v2.spec.ts`, "an
application that was not approved …".

## Flow 5 · An approver declines (edition 2.0)

1. **App, as Nico Villareal:** apply for **₱200,000** over **24 months**.
2. **Console, as `paolo.tan`:** open it (**Referred for review**, a debt to
   income reason). **Recommend** at `200,000` over `24` (the system's own
   terms need no reason).
3. **As `rina.aquino`:** **Decline**. Confirm with nothing filled in to
   see the reason asked for; then choose `RV-AFFORDABILITY`, write a note,
   confirm. *Expect:* **Declined**, "Declined by Rina Aquino", the note in
   the case history.
4. **App, as Nico.** *Expect:* **Not approved**, and none of the note.

Browser test: `console.v2.spec.ts`, "an approver declines …".

## Flow 6 · An approver returns a case (edition 2.0)

1. **App, as Joel Reyes:** apply for **₱200,000** over **36 months**.
   **As `paolo.tan`:** recommend `120,000` over `36` with a reason.
2. **As `rina.aquino`:** **Return to the loan officer**, write a note,
   confirm.
3. **As `paolo.tan`:** *Expect:* **Referred for review** again, the note in
   the history, **Recommend** offered. Recommend `100,000` over `36`.
4. **As `rina.aquino`:** **Approve**. *Expect:* **Approved**, an offer for
   ₱100,000.00; in the app, **Offer ready**.

Browser test: `console.v2.spec.ts`, "an approver returns …".

## Flow 7 · An amount above the automatic limit (edition 2.0)

1. **App, as Rafael Gomez:** apply for **₱400,000** over **36 months**.
   *Expect:* **Received**.
2. **Console, as `paolo.tan`:** *Expect:* **Referred for review**, an
   amount reason, recommended terms ₱300,000.00. Recommend `300,000` over
   `36`. **As `rina.aquino`:** approve.
3. **App, as Rafael.** *Expect:* **Offer ready** for ₱300,000.00, to the
   account ending 9047.

In the app, **₱600,000** is above the product's limit: applying is refused
in lending's words, and nothing is created.

If a customer applies again before signing an earlier offer, the dashboard
shows the newest application, and under it "Another offer is waiting for
you" with a link to the earlier one. For a counter-offer the card shows
what is offered and says what was asked for beside it.

Browser tests: `console.v2.spec.ts`, "Rafael Gomez asks …";
`borrower-app.v2.spec.ts`, "an amount outside the limits …".

## Flow 8 · A service fails when the offer is prepared (edition 2.0)

1. **App:** open **Simulation**, press **Fail the next call: outage** for
   the **E-signature service**. Go **Home** and apply as Maria Santos for
   ₱150,000 over 24 months. *Expect:* **Received** (approved, but no
   offer could be prepared).
2. **Console, as `marco.bautista`:** open it. *Expect:* **Approved
   automatically**, "No offer has been prepared.", which service did not
   answer, and **Prepare the offer**. Press it. *Expect:* "Sent to the
   borrower, awaiting acceptance"; in the app, **Offer ready**.
3. **Signing with the service down:** open the offer in the app, set the
   e-signature service to an outage again on **Simulation**, go back and
   press **Accept and sign**. *Expect:* "The e-signature service is
   unavailable (503)", the offer still there. Press again. *Expect:*
   signed, once.

Browser test: `offer.v2.spec.ts`.

## Flow 9 · A service fails when the loan is booked (edition 2.0)

Bring Maria Santos's application to **Awaiting booking check** (Flow 1,
steps 1 to 5). Then one of:

- **Core banking does not answer.** As `ella.reyes`: **Simulation**, set
  **core banking** to a **timeout**; **Check and book**. *Expect, after
  three seconds:* **Booking failed**, "Core banking did not answer.
  Lending has recorded no loan.", the balance unchanged. **Retry**.
  *Expect:* **Booked**, "2 attempts", the same booking key, the balance up
  once.
- **The disbursement service is down.** Set **disbursement** to an
  **outage**; check. *Expect:* **Booking failed**, nothing released. As
  `marco.bautista`: **Retry**. *Expect:* **Booked**.
- **The credit is made and its answer lost.** In the app's **Simulation**,
  set the **Customer profile service** to a **timeout**; as `ella.reyes`
  check the booking. *Expect:* **Booking failed**, yet the balance has
  already risen. **Retry** as `marco.bautista`. *Expect:* **Booked**, the
  balance unchanged by the retry, one "Loan proceeds" line.

Set a failure just before the step it is for. A screen that refreshes
itself does not use a failure up; a step does.

Browser tests: `console.v2.spec.ts` (the first two); `journey.v2.spec.ts`,
"a credit whose answer was lost …".

## Flow 10 · A service fails when the decision is made (edition 2.0)

- **The credit bureau is down.** As `paolo.tan`: **Simulation**, set the
  **credit bureau** to an **outage**; capture and submit an application
  for Maria Santos (₱150,000, 24 months). *Expect:* **Referred for
  review**, `R-BUREAU-UNAVAILABLE`, "No score was calculated.", no
  Recommend. **Run the decision again**. *Expect:* **Approved
  automatically**, score 742, two decisions kept, and the offer prepared.
- **The fraud check is down.** Run the command the README gives
  (`curl -X PUT http://localhost:4005/control …`), then submit. *Expect:*
  `R-FRAUD-UNAVAILABLE`; **Run the decision again** decides it.
- **The customer profile service is down when applying in the app.** In
  the app's **Simulation**, set it to an outage; apply. *Expect:* "The
  customer profile service is unavailable (503)", nothing created; press
  **Apply** again and it goes through.
- **The loan service itself does not answer.** Set the **Loan service** to
  a **timeout**; apply. *Expect:* "Sending…" for about eighteen seconds,
  which is how long the page waits, then "The loan service did not
  answer" and that it is safe to try again. Press **Apply** again:
  *expect* one application, not two.

Browser tests: `console.v2.spec.ts`, `decision-v2.v2.spec.ts`,
`borrower-app.v2.spec.ts`.

## Flow 11 · The console follows lending without being reloaded (edition 2.0)

1. **Console, as `marco.bautista`:** leave **Bookings** open.
2. **App, in another tab:** apply as Maria Santos. *Expect:* her
   application appears in Marco's list within a second or two.
3. Open it, then **Accept and sign** in the app. *Expect:* the page moves
   to **Ready for booking** by itself.
4. A page with a form being filled in (a new application, a
   recommendation) is not read again under whoever is typing.

Browser test: `live.v2.spec.ts`.

## Flow 12 · The Bookings screen and the sidebar (edition 2.0)

Do Flow 1 as far as step 4 first, so that Maria Santos has signed.

1. **Console, as `marco.bautista`.** *Expect:* a sidebar with **Work
   queue**, **Documents and signing**, **Bookings**, **Disbursements**,
   **Booking exceptions** and **Simulation**, and nothing else; a number
   beside a link is how many rows that view has.
2. **Bookings.** *Expect:* four counts across the top; her application
   under **Ready to book**; beside the lists, **Pre-booking checklist ·
   Maria Santos** with four lines, each met, and **Submit for booking**.
3. Press **Checklist** on another row. *Expect:* the panel changes to that
   application, and offers an act only if there is one for you.
4. Press **Submit for booking** in the panel, and confirm. *Expect:* the
   application's page, **Awaiting booking check**, with **Booking** as the
   present stage in the row of stages under its name.
5. **Bookings** again. *Expect:* it is now under **Waiting for checker**,
   and the panel offers you nothing: nobody checks their own booking.
6. **As `ella.reyes`, Bookings.** Press **Checklist** on its row.
   *Expect:* **Check and book**. Press it and confirm. *Expect:*
   **Booked**, and **Released** as the present stage.
7. **Disbursements.** *Expect:* the booked loan. **Booking exceptions.**
   *Expect:* "No booking has failed", unless one has.
8. Each link of the sidebar, as each of the four roles. *Expect:* every
   one opens a page. Nothing in the sidebar leads to something not built.

Browser test: `frame.v2.spec.ts`.

## Flow 13 · Edition 1.0: staff only, from form to booked loan

Edition 1.0 has no borrower's app, no offer and no checklist: an approval
goes straight to booking. Sign in at http://localhost:3000.

1. **A loan approved automatically.** As `paolo.tan`: new application for
   Maria Santos, `150,000` over `24`, three consents, save, submit.
   *Expect:* **Approved automatically**, Policy v1, score 742. Press
   **Replay this decision**. *Expect:* "it matches the stored decision".
   As `marco.bautista`: **Submit for booking**. As `ella.reyes`: **Check
   and book**. *Expect:* **Booked**, 24 instalments of ₱8,050.00,
   ₱193,200.00 to repay, one disbursement of ₱150,000.00.
2. **A referred loan.** As `paolo.tan`: Joel Reyes, `200,000` over `36`.
   Recommend `120,000` over `36` with a reason. As `rina.aquino`:
   approve. Book as above. *Expect:* 36 instalments, 35 of ₱5,253.33 and a
   last one of ₱5,253.45.
3. **An authority limit.** Rafael Gomez, `500,000` over `36`; recommend
   `300,000`. As `ben.castro`: blocked, **Escalate**. As `rina.aquino`:
   approve.
4. **A decline.** Ramon Cruz, `50,000` over `12`. *Expect:* **Declined**,
   `K-SANCTIONS`.
5. **Capture.** An amount of `600,000` is refused with the limit named and
   what was typed kept; a draft with a consent missing is not submitted
   and lists what is missing; a saved draft is unchanged after signing out
   and in.
6. **Failure and retry.** On **Simulation**: the credit bureau down, then
   **Run the decision again**; core banking timing out at the check, then
   **Retry** (same loan account, no second one); the disbursement service
   down, then **Retry**.
7. **Roles.** Each user sees their own work and is told plainly when a
   page is not theirs; a signed-out browser is sent to sign in.

Browser tests: every `*.ui.spec.ts` in `qa/tests/`.

## If something does not match

Run the same flow's browser test in a visible browser and watch it:

```bash
pnpm --filter @whitebank/qa system-test:watch      # edition 1.0
pnpm --filter @whitebank/qa system-test:watch:v2   # edition 2.0
```

A flow that passes there and not by hand usually means a step was done in
another order, or a failure switch was left set: the app's **Simulation**
screen and the console's **Simulation** page show what is set, and
**Answer normally** sets it back.
