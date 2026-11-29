## Why

Each simulated service outside lending can be set to fail its next call,
once, so that a failure can be shown at a chosen step (ADR-005 R7). The
setting is used up by whichever call comes next. The borrower's page reads
its dashboard every three seconds, and that read goes through the loan
microservice to the customer profile service: two services whose failure
it can use up.

The page that set the failure knows, and stops refreshing until it is
used. Any other open page does not know in time. On 29 November 2026 a
browser test set the customer profile service to lose the answer to its
next call, for the credit of a loan's funds; a borrower's page left open in
another browser refreshed in that instant and took the failure; the credit
went through and the test, rightly, failed. The same would happen to
someone showing a failure by hand with the borrower's page open in two
windows, one for each customer.

A failure is set for a step. A screen that refreshes itself is not a step.

## What Changes

- **A read made only to show a screen does not use a failure up.** A
  simulated service answers such a read normally and leaves its setting as
  it is. A caller marks the read with a request header.
- **The loan microservice's two reads for the page are such reads**: the
  list of customers and a customer's dashboard. They no longer use up the
  loan microservice's own failure, and the reads they make of the customer
  profile service carry the mark.
- **A step still meets the failure set for it**: applying (which reads the
  profile to complete the application), accepting and signing, and every
  call lending makes (the income on file, the receiving account, the
  credit).
- The page still says when a failure is set and still pauses its refresh
  while one is. Nothing about the page changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `standalone-simulated-services`: an added requirement, which applies in
  place of "The setting SHALL be used up by exactly one call" for a read
  marked as made to show a screen.
- `simulated-borrower-app`: an added requirement on the loan
  microservice's two reads for the page.

## Impact

- `simulated-services/kit`: the server answers a marked `GET` as it
  answers health, without using the setting.
- `simulated-borrower-app/loan-service`: two routes and the profile reads
  they make.
- ADR-005 R7 amended: a read made only to show a screen never uses the
  setting up.
- Edition 2.0 only: edition 1.0 has none of these services.
- Tests: the kit's, the loan microservice's, and the browser test that
  failed.
