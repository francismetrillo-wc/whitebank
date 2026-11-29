## Why

On 29 November 2026 the engineer, testing F1 by hand in the borrower's
page, reported: "'Apply' button is enabled even tho the borrower hasn't
agreed with the 3 consents".

It was built so on purpose. The page holds no lending rule (ADR-005 R9):
it sent the application with each consent as it stood, lending refused it
with status 422, and the page showed lending's sentence. No application
was made. But a person looking at the screen sees a button that can be
pressed over three empty boxes, and reads it as a fault. The judges will
read it the same way.

## What Changes

- **Apply waits for what it needs.** The button is disabled until an
  amount, a tenor and the three consents are chosen, and the screen says
  what it is waiting for ("To apply, tick the three consents.").
- **Lending still decides.** The page not offering a button is a
  convenience, as it is in the staff console (ADR-002 R4): the loan
  microservice still sends what it is given and relays lending's refusal,
  and lending still refuses a consent not given. Those requirements and
  their tests stay.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `simulated-borrower-app`: the requirement "Applying for a loan" says
  when the page offers Apply.

## Impact

- `simulated-borrower-app/app`: the Apply screen and one pure function;
  its unit tests.
- `qa/tests/borrower-app.v2.spec.ts`: the test that pressed Apply with a
  consent missing now shows that Apply cannot be pressed.
- No change to the loan microservice, the API, the console or edition 1.0.
