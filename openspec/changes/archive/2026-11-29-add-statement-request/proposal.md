## Why

The PRD's F2 has ten steps. This build skipped three of them: the loan
officer asks Joel Reyes for three months of bank statements (03), he gives
them in the app (04), and their analysis confirms his income (05), which
is what the officer's counter-offer then rests on (06). On 29 November
2026 the engineer asked for them: the officer's request is his own act
after reading the case; the borrower answers it in the app; the analysis
comes from the customer profile service by itself; and its result is
shown where the officer recommends.

## What Changes

Edition 2.0 only.

- **A loan officer asks for bank statements.** On a referred application,
  with a confirmation. The application becomes "Bank statements
  requested" and waits for its borrower, not for staff.
- **The borrower gives them in the app.** The request shows on the
  borrower's page; one press answers it. No file is uploaded or kept: the
  bank already holds its own customer's account, and the page says so.
- **The analysis runs by itself.** When the statements arrive, lending
  asks the customer profile service for the last three months of income
  into that account, compares the average with the income declared, and
  returns the application to review with the result: confirmed, or not.
  The comparison is lending's, by the tolerance policy v2 already uses.
- **The officer sees it where he recommends**: on the application's page
  and on the recommendation form.
- **If the service does not answer**, the statements are still received,
  the analysis reads "not available", and the officer can run it again.
- The automated decision is not made again. The analysis is evidence for
  a person's recommendation, recorded beside the decision.

## Capabilities

### New Capabilities
- `statement-request`: asking a referred applicant for bank statements,
  receiving them from the app, the analysis and what it decides.

### Modified Capabilities
- `simulated-borrower-app`: the page shows a request and answers it; the
  loan microservice relays the answer.
- `standalone-simulated-services`: the customer profile service holds
  three months of income for each customer and answers a statement
  analysis.

## Impact

- `apps/api`: a status, two moves in edition 2.0, a table, three routes,
  one method on the customer profile port and its adapter, one pure rule.
  A migration.
- `packages/contracts`: `CustomerProfilePort.analyseStatements`.
- `simulated-services/customer-profile`, `simulated-borrower-app`: a
  route each, the page's screen.
- `apps/backoffice`: the status's words, tone and stage; a card, a
  confirmation page, the analysis on the recommendation form.
- ADR-005 R2 (what edition 2.0 has) gains a line. Edition 1.0 does not
  change: the routes answer 404 there and no application carries the new
  fields.
