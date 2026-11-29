## Context

F2's first box is the referral. The application before it is a
precondition, not a step of the flow. The stack is started with
`docker compose up --build`, and QA starts it with `--wait`.

## Goals / Non-Goals

**Goals:** after a start on fresh data, Joel Reyes's application of
₱200,000 over 36 months is referred and in Paolo Tan's work queue, with
nobody having pressed anything.

**Non-Goals:** preparing any later step of F2 (the request for statements
onward is what the demonstration shows); preparing anything for F1 or in
edition 1.0; a control to make another on demand (applying as Joel Reyes
in the app still does that).

## Decisions

1. **Through the front door.** The application is sent to the loan
   microservice's own route, which reads the income from the customer
   profile service and tells lending with the channel's credential. So it
   is received, decided and recorded exactly as one from the page, and
   lending gains no way to create an application that it did not have.
   Not chosen: a seed in lending's database (it would skip the decision,
   or need lending to call outside services at start), and a route of
   lending's for it.
2. **By the page's server, not a container of its own.** A container that
   runs once and exits makes `docker compose up --wait` fail on some
   versions of Compose, and QA and CI use `--wait`. The page's server
   already starts after the loan microservice is healthy. The work is in a
   module of its own, `prepare.js`, and `serve.js` calls it only when run
   as a program and only when `PREPARE_LOAN_SERVICE_URL` is set. The call
   is made after `listen` and is not awaited: the page answers while the
   preparation runs.
3. **Once for a database, by the safe-retry key.** The key is fixed
   (`prepared-f2-joel-reyes`). Lending answers a repeat with 200 and the
   application first made, so a restart makes nothing. A reset of
   edition 2.0's data forgets the key, and the next start makes it again.
   No file or flag of its own records that it was done.
4. **The body is the page's.** It is built by `applicationOf`, the
   function the Apply screen uses, from the amount, the tenor and the
   three consents as given. The consents are a synthetic customer's, in a
   simulation; the README says the stack gave them.
5. **A failure is not the page's failure.** It waits at most 20 seconds
   for each answer, and tries up to 10 times, 3 seconds apart, while the
   microservice cannot be reached, gives no answer or answers 5xx; then
   it gives up with one line in the log. The numbers can be given to the
   function, which is how the tests run it quickly; the program uses the
   defaults. A try that got no answer may have done the work: the next
   carries the same key, so lending answers it with the application
   already made. A 4xx is a refusal and is not tried again. The page is
   served throughout.
6. **Nothing of it reaches a browser.** `prepare.js` is not among the
   files the server serves, and the address it uses is not in
   `config.js`.

## Risks / Trade-offs

- The case history will say the application came from the borrower's
  app, at the time the stack started. That is what happened, by a
  stand-in for the borrower; the documents say so. Lending cannot tell it
  from one a person sent, by design.
- The loan microservice's one-call failure control applies to this call
  as to any other. A failure set and left unused when only the page's
  server is restarted is used up by the preparation, which then tries
  again and succeeds. A failure is normally set after the stack is up,
  from the page, for the step it is meant for.
- That the application is referred and in the work queue after a start on
  fresh data is checked by hand after a reset, and by lending's own tests
  of an application like it. The test in the running stack cannot check
  it, for the reason below.
- A test in the running stack can show that the application was there
  before the test asked (a repeat is answered 200), but on a stack that
  has been used it cannot show that it is still referred: someone may
  have taken it further by hand.
