## Context

See proposal.md for why. The API has users, sessions and three global guards
(rate limit, authentication, roles), a problem-document error format, a
clock that tests can replace, and a seeding service that upserts on start-up.
It has no lending data yet. The console has a signed-in frame and one function,
`callApiAsUser`, through which every page fetches data.

Binding rules this design applies: money is integer centavos (ADR-001 R1);
every route declares its roles (ADR-002 R1); a check that needs the record
runs in the service, in the same transaction, immediately before the write
(R2); every refusal has an HTTP-level test (R4); business limits come from
stored product data (R5); refusals are problem documents with stable types
(R6). The agent guide adds: every state change writes its history row in the
same database transaction.

## Goals / Non-Goals

**Goals**
- The record every later slice works on: an application with a status, and a
  history that later slices only add to.
- The transaction pattern later slices copy: lock the row, check, change,
  write history, commit.
- Rules small enough to test exhaustively and explain line by line.

**Non-Goals**
- The full lifecycle. This change knows two statuses, `DRAFT` and
  `SUBMITTED`. Each later change adds its own.
- Who else may see an application. Approvers and loan operations get access
  with the statuses that concern them, in the changes that add those statuses.
- Paging and search on the list. It returns the newest 200.

## Decisions

**Two modules: `applications` and `case-history`.** `applications` owns the
product, the applicants and the application. `case-history` owns the history
table and is the only code that writes to it. Decision, review and booking
will each be their own module and will use `case-history` the same way.
Alternative: history inside `applications`. Rejected because four later
modules would then reach into another module's table.

**The rules are pure functions; the service only orchestrates.**
`checkProductLimits(product, values)` and `missingForSubmission(application)`
take values and return a list of field problems. No database, no clock. They
are unit-tested at every boundary. The service loads, calls them, and writes.

**One pattern for every change to an application.** Inside one database
transaction: load the application with a row lock (`SELECT ... FOR UPDATE`),
check its status and the rules against what was just read, write the change,
write the history entry, commit. A second request for the same application
waits at the lock and then sees the new status, so two submissions at once
give one success and one 409. Alternative: a version column and an optimistic
check. It needs the caller to send the version back and gives a worse message
for the same result here. The row lock is also what booking will need.

**History is written through the transaction it belongs to.** The history
service's `record` method takes the transaction's entity manager as its first
argument, so it cannot be called without one, and the entry commits or rolls
back with the change. Alternative: database triggers or ORM subscribers that
write history automatically. Rejected: an entry needs the actor and a
readable summary, which only the service knows, and writing it explicitly
keeps it visible in the code that makes the change.

**History is made permanent by the database.** A trigger on `case_history`
raises an error on any `UPDATE` or `DELETE`. The table's key is a generated
sequence number, which is also the display order, because several entries can
share a timestamp. Alternative: rely on the code never updating it. A
database rule is checked on every statement from any source. A second trigger
refuses `TRUNCATE`, so the table cannot be emptied by one statement either.
Limit of this control: whoever owns the table can still disable or drop the
triggers first, as a separate, deliberate statement. That is for database
permissions and backups, and is listed as a limitation.

**The actor's name and role are copied into each entry.** The entry also
keeps the user id. A history must say who someone was when they acted, even
if their name or role later changes.

**An edit records what changed.** The update compares the stored values with
the new ones and stores the differences as a list of field, old value, new
value. If nothing differs, nothing is written: no update, no entry.

**Statuses are text with a database CHECK listing the known ones.** Each later
change extends the list in its own migration. Two more constraints back the
rules: a submitted application has a submitter and a time, and a draft has
neither; an application that is not a draft has every item submission
requires. The service enforces these first; the constraints are the backstop.

**Limits are checked on every save and again at submission, from the stored
product.** A draft therefore never holds a value the product does not allow,
and a limit changed after the draft was saved still applies when it is
submitted (ADR-002 R5).

**400 for a value that is not well formed, 422 for a rule not met.** The
DTOs accept whole numbers only, refuse negatives everywhere and a zero
income, and cap every amount at 100,000,000,000 centavos and the tenor at
1,200 months, so nothing can reach a `bigint` or `integer` column that the
column cannot hold. That is the 400. Whether a well-formed amount or tenor is
allowed is the product's business and comes from stored data: the 422. Zero
is a whole number, so an amount or tenor of zero is refused by the limits,
with the limit named.

**Changing a draft is a partial update.** A field that is not sent is left
alone; a field sent as `null` is cleared. Unknown fields, including the
applicant and the product, are refused by the DTO. Alternative: replace every
field on each save. It makes an API caller resend everything to change one
value, and makes "not sent" and "cleared" the same thing.

**Business refusals carry the same field list as validation failures.** The
problem document for `outside-product-limits` and `application-incomplete`
has an `errors` array of field and messages, the shape the 400 already uses.
The console then has one way to put a message next to a field. The type and
status still tell the two apart (400 malformed, 422 a rule not met).

**References come from a database sequence**, formatted `APP-000001`. A
rolled-back creation leaves a gap in the numbers. Accepted: a reference
identifies, it does not count. The primary key remains a UUID. The
application reference, the applicant reference and the product code each
have a unique constraint (ADR-002 R7), and the last two are what the seeding
upserts on.

**Every table carries `tenant_id`**, defaulting to `whitebank`, like the
tables already there (PRD LND-NFR-007).

**The terms version is stored when consent becomes binding.** The three
consent ticks are part of a draft and can change. At submission the
application records the version of the terms and conditions in force, a
fixed value in this release (3.2). A draft has none.

**Times come from the API's clock, not the database's.** Created, updated,
submitted and history times are set by the service from the injectable clock
already used for sessions, so tests can fix the time.

**What is on file for an applicant is a starting point, not an input.** The
application stores the income and obligations the officer declared. The
console pre-fills them from the applicant. The decision will read the
application, so a decision record can later hold exactly what was decided on.

**Console: server components read, server actions write, the API validates.**
Pages fetch through `callApiAsUser`. A form posts to a server action, which
turns form text into the API's shape with a Zod schema, calls the API, and
returns any refusal as field messages. No lending rule is repeated in the
browser.

**Every console step is a page, so nothing depends on client-side state.**
Choosing an applicant is a step: the form's address carries the applicant,
and the server fills in what is on file. Confirming a submission is a page
that shows what is about to be submitted, with one button that submits and a
link back. The whole flow therefore works the same with and without
JavaScript, and can be walked by a script while browser automation is
paused. Alternative: a client-side dialog and a client-side lookup. Both
would be invisible to every check available until the full QA pass.

**The form uses react-hook-form with Zod, as the kit names.** The first
draft of this design used Zod only and left react-hook-form out. The
engineer decided on 28 November to follow the reference stack as worded. One
Zod schema describes the form. It runs in the browser through
react-hook-form, so a malformed amount is pointed out before the round trip,
and it runs again in the server action, which trusts nothing the browser
sent. The schema checks only the shape of what was typed (a peso amount, a
whole number of months). The lending rules are not in it: they stay in the
API. react-hook-form only decides whether the form may be submitted; the
submission itself is the browser posting the form to the server action, the
same request that is made when JavaScript is unavailable. Cost: client-side
behaviour that the scripted walk cannot see. Mitigation: a component test in
a simulated browser (jsdom) covers both paths, a blocked malformed value and
a submitted well-formed one, and the real-browser check stays on the list
for the full QA pass.

**Peso amounts are parsed with integer arithmetic.** `parsePesos` accepts
digits with optional thousands separators and at most two decimals, and
builds the centavo integer from the two parts. It never converts the text to
a floating-point number (ADR-001 R6).

**The console hides what a role cannot use, and still expects to be refused.**
Navigation shows Applications only to a loan officer. A page whose API call
is answered 403 shows a notice and no data, so opening it by address shows
the API's decision, not the console's (ADR-002 R4).

**A history that cannot be written is a server failure, not a refusal.**
If the history insert fails, the transaction rolls back and the caller gets a
500. That is deliberate and outside the list of refusals in ADR-002 R6: the
caller did nothing wrong, and the change must not survive without its entry.

**Tests clear their own lending data.** HTTP-level test files empty
`applications` and `case_history` before they run. Seeded users, applicants
and the product are left in place. Because the history refuses to be
emptied, the test helper switches that one guard off for its one statement
and back on, in one transaction. That is the single deliberate way to empty
the history, and only the tests use it.

**Seeded data is put back at every start.** The product and the applicants
are upserted from the code when the API starts, like the staff users. A
value changed in the database is therefore reset by a restart. That is right
for demonstration data in a release with no screen to configure a product,
and it keeps a shared demo predictable. It would be wrong the day products
become configurable; the seeding would then only insert what is missing.

**Decisions added after the independent reviews.** A spec review and a code
review, by separate agents, found no blocker. What changed:

- *An id from an address or the browser is checked before any path is built
  from it.* An id of `..` was not encoded and turned
  `/api/applications/../submit` into a different route. It reached nothing,
  but an id must not be able to do that. Anything not shaped like an id is
  now answered as not found without calling the API.
- *The form sends itself once.* Two quick presses could both pass the check
  and send the form twice, which on a new application created two drafts. A
  press that arrives while a check is running is now ignored.
- *"Submit application" saves the form first, and the spec says so.* The
  confirmation must show what will be submitted, so what is in the form is
  saved before it opens. An edit made in the same step is therefore saved,
  with its history entry, even if the officer then goes back.
- *The confirmation page says only what it knows.* A second confirmation of
  an application already submitted used to be told "nothing was submitted,
  it is still a draft". It now opens the application. If the API cannot be
  reached, the page says the outcome is not known.
- *The README's route and refusal tables are checked by a test* against the
  API's own list of routes and problem types.

**Console details that are not scenarios.** Small things the pages do that
the specs do not spell out: a notice after a draft is saved and after an
application is submitted; a line on the start page for a role with nothing
to do yet; the product name in the header linking to the start page; a
sentence in place of an empty list; the confirmation page sending a
non-draft back to its application; and "nothing was found at this address"
for an application id that does not exist or is not an id at all.

## Risks / Trade-offs

- Two officers saving the same draft at once: the later save wins, with both
  saves in the history. → Accepted for a single-officer demo; a version check
  is the fix.
- The history trigger does not stop the database owner. → Stated as a
  limitation; production would add a separate database role without rights
  on that table.
- A submitted application waits with nothing able to act on it until the
  decision change lands. → The next change; the status is shown as
  "Submitted" meanwhile.
- The console scenarios cannot be seen in a real browser while browser
  automation is paused. → Their logic is unit-tested, the flows are walked by
  script against the containers, and what remains unseen is listed in
  tasks.md for the hand check and the full QA pass.

## Migration Plan

One forward migration creates the four tables, the sequence and the trigger.
It runs at start-up like the first one. Its `down` drops them. There is no
existing data to convert.
