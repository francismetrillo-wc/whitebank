## Context

A referred application is recommended on by a loan officer (`REFERRED` to
`RECOMMENDED`). The borrower's app reaches lending through the loan
microservice, which holds the channel credential and no rule (ADR-005
R9). Lending asks the customer profile service through
`CustomerProfilePort`. Every state change writes its history entry in the
same transaction, and in edition 2.0 that also announces the change.

## Goals / Non-Goals

**Goals:** F2's boxes 03, 04 and 05, each visible, each recorded, each
able to fail safely. **Non-Goals:** files, other kinds of document, more
than one request for an application, an SLA timer, deciding again.

## The contract between the parts

Fixed here so the parts can be built at the same time.

**1. Customer profile service** (`simulated-services/customer-profile`)

`GET /customers/:reference/statement-analysis?months=3`
- 200:
  ```json
  { "customerReference": "CUS-0002",
    "accountReference": "SAV-10007356",
    "monthsAsked": 3,
    "monthsCovered": 3,
    "averageMonthlyIncomeCentavos": 5480000,
    "months": [ { "month": "2026-09", "incomeCentavos": 5460000 },
                { "month": "2026-10", "incomeCentavos": 5480000 },
                { "month": "2026-11", "incomeCentavos": 5500000 } ],
    "provider": { "provider": "simulated-customer-profile", "mode": "simulated" } }
  ```
- `months` is a whole number from 1 to 12; anything else is 400. An
  unknown customer is 404. The average is the sum of the months covered
  divided by their number, in whole centavos, rounded down, and is the
  service's figure: lending stores it and calculates none (ADR-001 R5).
- It is a step, not a screen's refresh: the one-call failure control
  applies to it (ADR-005 R7).
- Seeded income, three months each (2026-09, 2026-10, 2026-11), in
  centavos: CUS-0001 7800000 each; CUS-0002 5460000, 5480000, 5500000;
  CUS-0003 6000000 each; CUS-0004 7000000 each; CUS-0005 18000000 each.
  They are not transactions of the account and do not change a balance.

**2. Lending, for the borrower's app** (channel identity only)

`POST /api/channel/applications/:id/statements`, body
`{ "customerReference": "CUS-0002" }`
- 200 with the borrower's view of the application.
- 404 `/problems/not-found` when there is no such application for that
  customer. 409 `/problems/wrong-state` when no statements are asked for.
  A repeat after they were received is answered 200 as it stands.
- Never 503: the statements are received whether or not the analysis
  could be made.

The borrower's view gains:
- `borrowerStatus`: `STATEMENTS_NEEDED` while lending waits for them.
- `statements`: `null`, or `{ "months": 3, "requestedAt": "...",
  "receivedAt": "..." | null }`. Never the analysis or its result.

**3. Loan microservice** (`simulated-borrower-app/loan-service`)

`POST /customers/:customer/applications/:application/statements`, no
body. It sends `{ customerReference: <customer> }` to lending's route
above and relays lending's status and body, as it does for an
acceptance.

**4. Lending, for staff** (loan officer only)

- `POST /api/applications/:id/statement-request`, no body: 201 with the
  application. 409 `/problems/wrong-state` unless the application is
  `REFERRED` with a complete decision and has never had a request.
- `POST /api/applications/:id/statement-analysis`, no body: 200 with the
  application. 409 unless statements were received and their analysis is
  not available. 503 `/problems/service-unavailable` when the service
  still gives no answer: nothing is recorded and it is safe to repeat
  (ADR-005 R11).

An application (staff view, edition 2.0 only) gains:
```ts
statements: null | {
  months: number;
  requestedBy: { id: string; fullName: string };
  requestedAt: string;
  receivedAt: string | null;
  analysis: null | {
    result: 'CONFIRMED' | 'NOT_CONFIRMED' | 'UNAVAILABLE';
    monthsCovered: number | null;
    averageMonthlyIncomeCentavos: number | null;
    declaredMonthlyIncomeCentavos: number;
    tolerancePercent: number;
    policyVersion: string;
    accountReference: string | null;
    provider: { provider: string; mode: string } | null;
    analysedAt: string;
  };
};
statementActions: { canRequest: boolean; canRunAnalysis: boolean };
```

## Decisions

**1. A status of its own, `STATEMENTS_REQUESTED`.** In edition 2.0,
`REFERRED` may move to it and it may move only back to `REFERRED`. While
there, nothing staff can do applies: a recommendation is refused as for
any status that is not `REFERRED`. The borrower is told
`STATEMENTS_NEEDED`. Considered: a note beside `REFERRED`. Refused by the
engineer: the hand-over to the borrower should be seen.

**2. One request for an application.** A table row per application,
unique. It is written when asked for, completed when the statements are
received, and its analysis may be written once more when it was not
available. Nothing else of it changes.

**3. "Confirmed" is lending's.** The service gives months and an average.
Lending compares: confirmed when the months covered are the months asked
and the declared income is at most policy v2's tolerance (10%) above the
average, in whole numbers. The row stores what was compared, so the
result can be read again.

**4. Received, whatever the service does.** The service is asked before
the transaction opens. No answer, or an unusable one, is stored as
`UNAVAILABLE` and the application returns to review all the same.

**5. Lending takes the customer from its own record.** The app's backend
names the customer; lending refuses with 404 unless that is the
application's applicant, and asks the service about its own applicant.

**7. Any channel.** A request may be made on an application a staff
member captured: its applicant is a customer, and the app lists a
customer's applications from every channel.

**8. A request stays with its application.** If an approver later returns
the case to the officer, the request and its analysis are still there and
still shown. There is no second request.

**9. The tolerance is policy v2's.** `V2.incomeMismatchPercent`, read from
the policy and stored on the row with the policy version, so the result
can be read again as it was made (ADR-003 R3).

**10. The history actions** are `STATEMENTS_REQUESTED`,
`STATEMENTS_RECEIVED`, `STATEMENT_ANALYSIS_RECORDED` and
`STATEMENT_ANALYSIS_UNAVAILABLE`.

**6. The decision is not made again.** Nothing of the decision record
changes. The officer's reason `RV-INCOME-VERIFIED` is his to choose.

## Risks / Trade-offs

- [A new status reaches lists, counts, stages and the borrower's page] →
  each has a test; an unknown status is already shown in its own words.
- [The borrower's "upload" is a press] → said on the screen and in the
  history entry: no file is uploaded or kept.

## Migration Plan

One additive migration: the status in the database's check, and the
table. Edition 1.0 has both and writes neither.
