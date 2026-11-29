## Context

The Apply screen is plain JavaScript drawn by `applyScreen` in
`simulated-borrower-app/app/src/views.js`. Choosing an amount or a term
redraws the screen; ticking a consent only records it, so the checkbox
keeps the keyboard's focus.

## Decisions

**1. One pure function says what Apply waits for.**
`applyWaitsFor(chosen)` in `logic.js` returns a sentence, or null when
nothing is missing. The button is disabled while it returns a sentence or
a request is on its way, and the sentence is shown under the consents and
named as the button's description.

**2. Ticking a consent does not redraw the screen.** It updates the button
and the sentence in place, so a keyboard user stays on the box they
ticked.

**3. The page does not start deciding.** What it sends is unchanged
(`applicationOf`): each consent as it stands. The page knows that there
are three consents because it draws three; it does not know what lending
does with them. Considered: leaving the button enabled and marking the
boxes as required. Refused: the engineer's report is about the button.

## Risks / Trade-offs

- [Lending later needs fewer consents] → the page would ask for more than
  lending does. It draws the three boxes from one list; the same list
  says what Apply waits for.
- [The refusal for a missing consent can no longer be reached from the
  page] → it is still tested where the rule is: the API's HTTP-level
  tests (`channel-intake`, "A missing consent is refused") and the loan
  microservice's ("A missing consent is lending's to refuse").
