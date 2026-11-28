## Context

Slices one to three give a decided application. A referral is the only
outcome that needs people, and until now nothing could be done with one.
This change adds the two human steps and the rules between them.

## Goals / Non-Goals

**Goals:** recommendation with overrides; approval, decline, return and
escalation under an authority limit and maker-checker; approved terms that
booking can rely on; pages for the officer and the approver.

**Non-Goals:** booking (the next change). Authority by grade or product.
A second approver above an override threshold. Committee approval. SLA
timers and work assignment. Documents and borrower acceptance. An approver
editing terms.

## Decisions

**One pattern, again.** Each act is one transaction: lock the application
row, check its status and the rules against what was just read, write, add
the case-history entry, commit. Two requests for the same application run
one after the other, and the second is refused by the status it finds.

**A recommendation is a record, and it records how it ended.**
`recommendations` holds what the officer recommended: the outcome, the
terms, whether it is a counter-offer and an override, the reason, the maker
and the time. When an approver escalates or decides it, the same row takes
who and when, and how it was decided (approved, declined or returned). CHECK constraints
keep a row coherent: a decline has no terms and an approval has both, an
override has its reason and rationale, and how it ended is recorded whole
or not at all. Maker
and checker then sit in one row, so two CHECK constraints refuse a row in
which the maker is also the one who escalated or decided it (ADR-002 R3).
The service makes the check first; the constraint is there for whatever the
service did not foresee.

**What was recommended is permanent.** A trigger refuses any change to
what a recommendation recommends, its reason or its maker, and its removal;
who escalated it and how it ended are each written once. An approval reads
its terms from this row, so the row is what must not move. (Added after the
code review, which pointed out that the constraints kept a row coherent but
did not keep it unchanged.)

**On a recommendation that agrees with the system, a reason is optional.**
A reason code or a rationale may be given, alone or together, and is stored
and shown as given. Only an override needs both.

**Not visible is not found (ADR-002 R6).** The route that opens an
application allows approvers. An approver asking for an application that
has no recommendation gets the same 404 as for an id that does not exist,
so the answer does not say whether there is such an application. A role the
route does not allow at all still gets 403.

**The override is derived by the API, not sent by the console.** The API
compares the recommendation with the latest decision's recommended terms.
A caller cannot avoid the reason by not calling it an override.

**The rules are pure functions.** `review-rules.ts` decides, from plain
values, whether terms are allowed, whether a recommendation is an override
or a counter-offer, which amount the authority is compared with, and which
actions a given user may take. The service loads, calls them and stores.
Each has a unit test at its boundaries.

**The authority limit is compared in whole centavos.** At the limit is
within it; one centavo above is not. A limit of zero, or none, covers
nothing: such an approver can escalate and return, and decide no case.

**Refusals come in a fixed order.** A request that is not well formed is
refused first (400), before anything about the application is read. Then,
for a recommendation: the status, then the terms, then the override's
reason. For an approver's act: whether the
application exists and has ever been recommended (404), whether it awaits
approval (409), whether the caller made the recommendation (403), and last
the rule of the act itself (authority, or for an escalation that the case
is `RECOMMENDED` and above the caller's limit). The first that fails is the
answer, so a caller learns the most basic thing that is wrong.

**Returning is not deciding.** Any approver but the maker may return a
case, whatever its amount: sending work back grants and refuses nothing.

**Maker-checker compares ids (ADR-002 R3).** The service refuses any review
act by the user who made the recommendation, before it looks at authority.
The seeded users cannot reach this, so the test writes an approver's id as
the maker of a recommendation directly in the database and shows that the
API refuses that approver and accepts another.

**Approved terms live on the application.** Four columns, all empty or all
set, and a constraint ties them to the status: set for every status from
approval on, empty before. The decision service sets them when it approves
automatically; the review service sets them when an approver approves.
Booking will read them and nothing else, so there is one answer to "what
was approved".

**The API says what the caller may do.** `review.actions` on the
application is computed for the signed-in user with the same pure function
the service uses to refuse. The console shows buttons from it and decides
nothing (ADR-002 R4). The API still checks every request.

**Visibility by what has happened, not by status.** An approver may open an
application that has at least one recommendation. That one rule covers a
case awaiting approval, one they decided, and one they returned, and
excludes drafts, automatic approvals and automatic declines.

**Console: every act is confirmed on its own page.** The application page
links to a page for the act. That page says what will happen, holds any
fields the act needs, and has the one button that does it. A refusal of
what was typed is shown there. As in the earlier slices, an address never
says that something was done: after an act the user is shown the
application, read again. When an act is refused for another reason, the
address says only that it did not go through; why is read from the
application as the API has just described it (above the caller's authority,
their own recommendation, or changed), so an address cannot make the page
give a reason that is not true. (The code review found the first version,
which named the reason in the address.)

**Forms use react-hook-form with a Zod schema**, as the capture form does:
the browser checks that what was typed is well formed, the server action
checks the same schema again, and the API decides the rest.

## Risks / Trade-offs

- An approver cannot fix a small mistake in the terms; the case goes back
  to the officer. → Deliberate (assumption 4). It costs a round trip and
  keeps every set of terms checked by a second person.
- Declining above one's authority is refused, which is stricter than some
  banks. → Stated as an assumption; the rule is one line to change.
- If no approver had enough authority, an escalated case would wait for
  ever. → Cannot happen with the seed: one approver's limit is above the
  product's maximum.
- The history entry is the only record of an approver's act. → It is
  permanent and written in the same transaction as the status.

## Migration Plan

One forward migration: three statuses, the approved-terms columns with
their constraints (filled in for applications already approved
automatically, from their latest decision), and the `recommendations`
table. Its `down` returns reviewed applications to `REFERRED`, removes the
columns and the table, and restores the earlier list of statuses.

## Open Questions

None that block the build. The assumptions in the proposal are the author's
to accept or change.
