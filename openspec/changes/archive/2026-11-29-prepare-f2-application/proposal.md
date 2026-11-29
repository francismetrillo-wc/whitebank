## Why

The PRD's F2 begins with Joel Reyes's case already referred and waiting
in the loan officer's queue. In this build somebody first had to apply as
Joel Reyes in the borrower's app. On 29 November 2026 the engineer asked
for that to be there already: "make joel already has a fresh application
for the loan, on the demo i don't need to show that joel is applying".

## What Changes

- When the Docker Compose stack starts, the server of the borrower's page
  sends one application for Joel Reyes, ₱200,000 over 36 months, through
  the loan microservice, as the page itself would. Lending receives and
  decides it as any application from the app: it is referred and waits in
  the loan officer's work queue.
- It is made once for a database. It carries one fixed safe-retry key, so
  a restart makes no second one. After the data of edition 2.0 is reset,
  the next start makes it again.
- Nothing changes in lending, in the loan microservice, in the console or
  in what the page shows. Edition 1.0 is not touched.
- The README and the manual test guide say that this application is put
  there by the stack, and by what.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `simulated-borrower-app`: the page's server may prepare one application
  when it starts.

## Impact

- `simulated-borrower-app/app`: a new module and its call from `serve.js`.
- `docker-compose.yml`: one setting on the `borrower-app` service.
- `qa/tests`: one test against the running stack.
- `README.md`, `docs/manual-test-guide.md`.
