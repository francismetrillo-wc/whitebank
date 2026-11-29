## Context

One console codebase serves both editions. It learns its edition from the
API's health answer (`isEditionTwo(await systemStatusOnce())`), never from
a setting of its own. Its pages are written with utility classes over the
component library's tokens (`bg-muted`, `text-muted-foreground`,
`border`), and its components carry `data-slot` and `data-testid`
attributes. 100 browser tests of edition 2.0 find things by role, name and
test id.

The prototype is one HTML file: a stylesheet of about 400 lines and a
script that draws 50 screens for nine roles. Its final look ("Retail Back
Office") sets Manrope for everything and JetBrains Mono for references.

## Goals / Non-Goals

**Goals**
- The console of edition 2.0 reads as the prototype: frame, palette, type,
  pills, tables, cards, the stages row, the two columns, the counts.
- Edition 1.0's pages look and behave as they did. Its frame is the
  header it had, element for element. Markup the editions share gains two
  attributes that draw nothing (`data-page`, `data-status`, `data-tone`),
  and nothing else.
- Every existing browser test of edition 2.0 passes without being changed.

**Non-Goals**
- No screen, link or control for anything not built.
- No copy of the prototype's script, markup or brand drawing.
- No change to what any page says or does, to the API, or to the
  borrower's app.
- Not pixel-for-pixel: our pages hold other content than the prototype's.

## Decisions

**1. The look is switched by where the markup sits, not by a setting.**
The frame of edition 2.0 has `data-look="prototype"` on its root, and so
does the sign-in page's wrapper. One stylesheet, `prototype-look.css`, has
every rule under `[data-look="prototype"]`. The element that carries the
attribute fills the window and sets the background and the type itself, so
nothing has to reach up to the document's root (no `:has()`). In edition
1.0 the attribute is nowhere, so no rule applies. Considered: a
`CONSOLE_LOOK` setting on the container. Refused: ADR-005 R2 has one
reader of the edition, and the console already takes it from the API.

**2. The stylesheet is not in a cascade layer.** Tailwind's utilities are
in `@layer utilities`; an unlayered rule wins over a layered one whatever
its specificity. So the look restyles the existing markup (cards by
`data-slot`, tables, lists of facts, notices by `data-tone`) without a
second copy of each component. Where the shared markup had nothing to
select by, it gains an attribute that draws nothing (`data-page` on a
page's `main`, `data-status` and `data-tone` on a status).

**3. The frame is new markup, chosen on the server.** `ConsoleShell`
awaits the API's health answer and renders the frame of edition 2.0 or the
present header, moved unchanged into `ClassicShell`. The layout wraps it in
`Suspense`. Cost: edition 1.0's header is now sent with the health answer
and not ahead of it. Its markup is the same. An API that does not answer,
or states no edition, gives the classic frame: `isEditionTwo` is true only
for an answer that states `2.0`, as it already is for the edition mark and
the live updates.

**4. Three small client components.** The sidebar's open state on a narrow
screen and its closing when a link is followed; the current link
(`aria-current`); the breadcrumb. Each reads the address with
`usePathname`. Everything else in the frame is drawn on the server.

**5. One "Sign out" and one name, in the top bar.** The browser tests
press the one button named "Sign out" and read the one element with the
user's name, at both sizes. The sidebar's user block repeats the name for
the eye and is hidden from the accessibility tree.

**6. The links are `navigationFor(role)`, grouped, with views of the
same lists.** `navigationGroups(role)` puts each role's links under the
prototype's headings ("My work", "Applications", "Closing and booking",
"Demonstration"). A view is the role's own list page with `?view=`: the
page filters the rows the API returned by status. The API is not asked
anything new and refuses as before; a view the page does not know shows
the whole list. The headings are text, not headings, so no page gains a
second heading named "Applications".

**6a. The Bookings page of edition 2.0.** The list the API returns is
grouped by status into "Ready to book", "Waiting for checker", "Booking
exceptions", "Awaiting the borrower's signature" and "Booked", each a
table of its own in a card; every row keeps the test id `booking-row` and
its link by reference, so the existing tests find it. Beside them is the
checklist panel for one application: the one named by `?open=<id>`, or
else the first that is ready to book or waiting for its check. The panel
reads that application from the API (`getApplication`), shows the
checklist lines the API returned, and offers the booking links the API
allows the signed-in user (`bookingLinks`), which lead to the present
confirmation pages. The panel decides nothing. Cost: one more call to the
API when the page is drawn.

**6b. Counts beside a link.** The sidebar asks for the role's list once
for a request (React `cache`, shared with the page that shows the list)
and counts rows by status. A count is of the rows the API returned, which
are the newest 200 at most.

**7. Stages, tones and counts are pure functions of what the API
returned.** `stagesFor(application)` maps the status to one of seven
stages; `statusTone(status)` to one of five tones; the counts are counts
of the rows on the page, and say so. None is a lending rule: a status the
console does not know gets no stage, a neutral tone, and is counted under
no heading. A declined application stops at Decision when its latest
decision declined it, and at Approval otherwise.

**8. Type is installed, not fetched.** `@fontsource-variable/manrope` and
`@fontsource-variable/jetbrains-mono`, imported by the stylesheet, so the
font files are built into the console and the build works offline, as the
present stylesheet's comment requires.

**9. The mark is drawn here.** A rounded tile with a "W" in the type
family, not the prototype's drawing.

## Risks / Trade-offs

- [A rule of the look meets markup written later] → the rules select by
  `data-slot`, `data-testid`, `data-tone`, element and attribute, and a
  browser test photographs nothing; `AGENTS.md` names the stylesheet as
  the place to look.
- [The look is checked by eye] → one browser test reads computed styles
  (the sidebar's colour, the two type families), so a stylesheet that is
  not loaded or not scoped fails a test and not only a picture.
- [The frame waits for the health answer] → the API is on the same
  network and the answer is asked once for a request.
- [Two frames to keep] → the classic one is frozen with edition 1.0.

## Migration Plan

None: no data, no route and no setting changes. To go back, revert the
pull request.
