## Why

A referred application currently stops: nobody can act on it. The brief's
fourth required capability is the review of a referral. A loan officer sees
the case and recommends approval, a counter-offer or decline. A
recommendation that differs from the system's needs a recorded reason. An
approver then acts, within a configured authority limit; a case above the
limit is blocked and can be escalated. Whoever prepared a recommendation
cannot be the one who decides it. This change delivers that, and with it
most of flow F2: application, decision, review, approval.

## What Changes

- **Recommending.** For a `REFERRED` application whose decision is complete,
  a loan officer recommends approval at an amount and a tenor, or decline.
  The application becomes `RECOMMENDED`. Terms that differ from what was
  applied for are a counter-offer.
- **Limits on the terms.** The amount and the tenor stay within the
  product's limits, and the amount is never more than was applied for.
- **Overrides need a reason.** A recommendation that differs from the
  system's (a decline, or a different amount or tenor than the decision
  recommended) needs a reason code from a fixed list and a written
  rationale. The API refuses it without both.
- **Approving within authority.** An approver approves at the recommended
  terms, declines with a reason, or returns the case to the officer with a
  note. Approving and declining are allowed only when the amount is within
  the approver's authority limit, which is data on the user. Above it the
  request is refused and nothing changes.
- **Escalating.** An approver whose authority is below the amount escalates
  the case: `ESCALATED`. An approver with enough authority then decides.
- **Maker-checker.** The user who made a recommendation cannot approve,
  decline, return or escalate it. The check compares user ids, not roles.
- **Approved terms.** An approved application carries the amount, the tenor,
  the grade and the monthly rate it was approved at. An application approved
  automatically carries the decision's recommended terms and price.
- **Who sees what.** An approver can open an application once it has been
  recommended, and not before. Loan operations still see none: their work
  arrives with booking. An approvals list shows what awaits an approver.
- **What may be done is stated by the API.** Each application says which
  review actions the caller may take now, and why approving is blocked when
  it is, so that the console never works a permission out.
- **Case history** gains an entry for each of these acts.
- **Console.** The officer's application page offers "Recommend" on a
  referral. Approvers get an Approvals list and, on the application page,
  the actions the API allows them. Every action is confirmed on its own page
  before it happens.

## Capabilities

### New Capabilities
- `referral-review`: recommending on a referred application, overrides and
  their reasons, approval within an authority limit, escalation,
  maker-checker, approved terms, and the pages for both roles.

### Modified Capabilities
- `loan-applications`: opening an application is no longer for loan
  officers only; an approver may open one that has been recommended.
- `credit-decision`: an approver who may open an application is shown its
  latest decision with it. The decision routes stay with loan officers.
- `case-history`: the list of changes that are recorded grows by the five
  review acts.

## Impact

- API: a `review` module; five new routes on applications
  (`recommendation`, `approve`, `decline`, `return`, `escalate`), an
  approvals list and a list of reason codes; four new refusal types.
- Database: one migration. A `recommendations` table, four approved-terms
  columns on `applications`, three more statuses.
- The decision service sets the approved terms when it approves.
- Console: two new pages and an Approvals list; the application page and
  the navigation change.
- PRD references, each delivered in part: LND-WF-004 (authority by amount),
  LND-WF-005 (maker-checker), LND-WF-006 (case view), LND-WF-009
  (recommendation), LND-AIS-011 (override reason), LND-CMP-011 (enforced by
  the backend).

## Assumptions

Each is the author's to accept or change.

1. An override is measured against the system's recommended terms, not its
   outcome: on a referral the outcome is always "refer", so only the terms
   can differ. A recommendation to decline is always an override.
2. Authority is by amount only, compared with the recommended amount, or
   with the amount applied for when the recommendation is to decline. It
   applies to declining as well as approving: a case above an approver's
   limit is not theirs to decide either way.
3. Approving above the limit and escalating are two requests. The refused
   approval changes nothing; escalating is the approver's own act.
4. An approver cannot change the terms. Changing them would be an override
   nobody checks. The approver returns the case with a note instead.
5. Every decline by a person needs a reason code and a note.
6. One list of six reason codes serves overrides and declines.
7. A counter-offer never lends more than was applied for.
8. An approver sees an application from its first recommendation onwards,
   including after it is decided or returned.
9. A referral made without a service cannot be recommended on until the
   decision has been run again.
10. Maker-checker cannot occur between the seeded users, because each has
    one role. The service checks it all the same, and a test proves it by
    making an approver the recorded maker of a recommendation.
