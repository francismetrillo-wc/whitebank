## Why

On 29 November 2026 the engineer asked for every user flow to be tested in
a visible browser and then tested again by QA, so that a person going
through the flows by hand meets few faults or none. Two QA agents that did
not write the code explored the running system, one in each edition, with
scripts of their own, awkward sequences and bad input. Neither found a
wrong result, a rule the API did not enforce, or a flow that could not be
completed. Between them they found six things that would mislead someone
using the system. This change corrects them.

## What Changes

**The borrower's page (edition 2.0)**
- **Every offer that waits can be opened.** The dashboard showed the
  newest application only. A borrower who applied again before signing an
  earlier offer could no longer reach that offer. Offers of earlier
  applications that still wait are now listed under the newest, each with
  its own link.
- **The terms shown are the offer's.** For a counter-offer the card read
  "Released" beside the amount that was asked for, not the amount that was
  released. Once there is an offer the card shows its terms, and says what
  was asked for when the two differ.

**The staff console (both editions)**
- **An error is said in words.** An income of zero, and a recommended
  amount or tenor of zero, were refused in the API's own field names
  ("declaredMonthlyIncomeCentavos must not be less than 1"). The console
  now says each plainly at its field, before anything is sent.
- **A table that scrolls on a phone says so.** A table wider than a phone
  scrolls sideways inside its own box, with nothing to show there was more
  to the right; the instalment column of a schedule was out of sight. The
  table of a decision's rules, which on a phone squeezed a rule's name
  into a word a line, is given a width to be read at and scrolls like the
  others.
- **The server's earlier word is dropped once it is out of date.** After
  the server had refused a recommendation, its message stayed above the
  form while the browser reported a different fault with what was typed
  next.
- **A booked loan's terms are not headed "To be booked".**

**Edition 1.0 and the rule that it does not change.** Four of these are in
the console, which both editions share, so they change what edition 1.0's
console says. ADR-005 R4 forbade any change to edition 1.0. It is amended:
a fault found in edition 1.0 is corrected, in both editions, and recorded;
what the rule forbids is edition 2.0 altering what edition 1.0 does.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `simulated-borrower-app`: an added requirement on what the dashboard
  shows of an offer.
- `system-editions`: an added requirement on correcting a fault of edition
  1.0, which applies in place of "Edition 1.0 is the system as it was" for
  such a correction.

## Impact

- `simulated-borrower-app/app`: the dashboard's application card.
- `apps/backoffice`: the two forms' checks, a hint above five tables, the
  review forms' message, one label. No change to the API.
- ADR-005 R4 amended.
- Tests: unit tests of each, and browser tests of the dashboard.
