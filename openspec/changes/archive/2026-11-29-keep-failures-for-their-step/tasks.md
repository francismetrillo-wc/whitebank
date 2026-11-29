## 1. Decision

- [x] 1.1 ADR-005 R7 amended: a read made only to show a screen never uses the setting up. A dated "(Amended … by change `keep-failures-for-their-step`)" line. Verify: the line is in the ADR and design.md cites it.

## 2. The simulated services

- [x] 2.1 The kit answers a `GET` that carries `X-Read-For-Display: 1` without using the setting; any other method, and any other value, is as before. Verify: the kit's tests for the five scenarios of "A read made to show a screen does not use a failure up", against the customer profile service where the scenario names it.
- [x] 2.2 The loan microservice: `GET /customers` and `GET /customers/:customer/dashboard` use up no failure of its own, and read the customer profile service with the header; applying and accepting are unchanged. Verify: the loan microservice's tests for "A dashboard read leaves the customer profile service's failure set", "A dashboard read leaves the loan microservice's own failure set" and "Applying still meets the failure"; its existing tests pass unchanged.

## 3. In a browser, and documents

- [x] 3.1 A browser test for "Another borrower's open page does not take a failure set for a booking". Verify: `pnpm qa` passes.
- [x] 3.2 README: what uses a failure up and what does not. Verify: the README test passes.
- [x] 3.3 Evidence log entry; spec review and code review by agents that did not write the code. Verify: both verdicts are in the pull request.

## Workflow follow-up

- Commit, open the pull request, and merge with a merge commit once CI is green on the head commit and both reviews have no open blocker. Then check the CI run on `main`.
- Archive the change in the same pull request.
- Nothing is committed to `backup/1.0`.
