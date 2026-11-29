## Why

On 29 November 2026 the engineer, about to test the flows by hand, compared
the staff console of edition 2.0 with the prototype the project team
supplied and asked for the same interface: "I want our
http://localhost:4000/ to have same UI".

The prototype had been read for what it holds (the product, the people, the
rules, the numbers), not for how it looks. The console was built on the
component library's defaults: black on white, a bar of links across the
top, one column of cards. The prototype is a staff shell with a dark
sidebar of grouped navigation, a top bar, a type family and a palette of
its own, coloured status pills, a row of counts above each list, and an
application page in two columns under a row of stages.

The Program Mechanics says of the prototype: "for reference only: use it
to understand the intended screens and flows, but build your own MVP", and
that visual polish has no score of its own. So this change takes the
prototype's design, in code written here, for the pages this build has. It
copies none of the prototype's code and draws no page the build does not
have.

The engineer then showed the prototype's Booking screen as Marco Bautista
and said: "I need our UI to be like this, this is what is expected when
Marco Bautista is logged in." The PRD agrees about where a role starts and
what it sees: "Each role lands on the screen it uses most and sees only its
navigation groups", and for loan operations those are My work and Closing
and booking, landing on Booking. So the Bookings page of edition 2.0 is
laid out as that screen, and the sidebar offers the screens of those
groups that this build has the data for.

## What Changes

In the console of edition 2.0, and not in that of edition 1.0:

- **The frame.** A dark sidebar at the left with the product's name, the
  signed-in role's links in named groups, and who is signed in; a top bar
  with where the page is, the "Simulated services" and "Edition 2.0"
  marks, the user's name and role, and the way out. On a narrow screen the
  sidebar is closed and opens from a button.
- **The links each role has today, and views of the same lists.** Each
  role keeps its link (Applications, Approvals, Bookings, Simulation). A
  loan officer also gets a work queue and New application; loan operations
  get a work queue, Documents and signing, Disbursements and Booking
  exceptions. Each of those is the role's own list, filtered by status:
  no new route in the API and no new data. A link shows how many rows its
  view has.
- **Nothing for what is not built.** No SLA watch, credit committee,
  collateral, reports, search, notifications, tenant or role switcher: a
  link that led nowhere would misstate the build.
- **The Bookings page as the prototype's Booking screen.** Counts across
  the top; "Ready to book" and "Waiting for checker" as tables of their
  own, then the rest; and beside them the pre-booking checklist of one
  application, with the act the API allows the signed-in user on it. The
  act still opens the page where it is confirmed.
- **Type and colour.** The prototype's palette, radii and type (Manrope,
  with JetBrains Mono for references and codes), served by the console
  itself: no page asks another site for a font.
- **Status in colour.** A status keeps its words and gains a tone: green
  for approved and booked, gold for one waiting on a person, blue for one
  on its way to a booked loan, red for declined and failed.
- **Stages.** An application's page shows how far it has come: Application,
  Decision, Review, Approval, Offer, Booking, Released, with the stage it
  stopped at marked when it was declined or its booking failed.
- **Two columns.** On a wide screen an application's page puts what was
  asked and decided at the left, and what happens next and the history at
  the right. On a narrow screen it is one column, as now.
- **Counts.** Each list is headed by counts of the rows it lists. They
  are counts, never sums of money, and the bank-wide figures of the
  prototype (loans booked today, median time to cash) are not shown: this
  build does not hold them.
- **The sign-in page** wears the same look.

**Edition 1.0 does not change** (ADR-005 R4). Its console keeps its header
of links and its look. What the two consoles share gains attributes that
draw nothing, so that one stylesheet can dress edition 2.0.

**ADR-005 R2** lists everything that differs between the editions. The
console's look is added to that list.

## Capabilities

### New Capabilities
- `console-look`: how the staff console of edition 2.0 is laid out and
  dressed, what it must never draw, and that edition 1.0 is left as it
  was.

### Modified Capabilities
None. The links each role is offered (`referral-review`, `booking`), the
"Edition 2.0" mark (`system-editions`) and sign-in and sign-out
(`staff-access`) keep their requirements: each role is still offered its
own list and not another role's. This change says where on the page they
are in edition 2.0, and adds views of a role's own list. The top bar is
a header element, so "in its header" (`system-editions`) stays true as
written; the sign-in page is shown to nobody signed in, so `staff-access`'s
"on every page shown to a signed-in user" does not reach it.

## Impact

- `apps/backoffice`: a frame for edition 2.0 beside the present one, a
  stylesheet scoped to it, two type packages (`@fontsource-variable/manrope`,
  `@fontsource-variable/jetbrains-mono`, both under the SIL Open Font
  License), three small pure modules (navigation groups, stages, counts),
  and attributes on shared markup.
- No change to the API, the database, the simulated services or the
  borrower's app. No lending rule moves: a tone, a stage and a count are
  read from what the API returned.
- `qa/tests`: browser tests of the frame at both sizes and in both
  editions; the earlier tests keep passing unchanged, because the names,
  roles and test ids they use stay. One exception, in a helper both
  editions' tests share (`support.ts`, the check that a table says it
  scrolls): the Bookings page of edition 2.0 has several tables where it
  had one, so the helper takes the first. For edition 1.0, which has one,
  that changes nothing it expects.
- `docs/adr/005`, `AGENTS.md`, `README.md`, the evidence log.
