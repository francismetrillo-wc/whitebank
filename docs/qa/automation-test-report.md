# Automation test report

**Result: PASSED.** All 3536 automated tests passed, and the static checks are clean.

| | |
|---|---|
| Run at | November 29, 2026 at 11:51 PM (Philippine time) |
| Code under test | branch `feat/prepared-f2-application`, commit `1e8196f`, no uncommitted changes |
| System under test | The Docker Compose stack built from this code: PostgreSQL, the API and the staff console |
| Toolchain | Node 22.23.5, pnpm 9.15.9, Playwright 1.65.1 |
| Command | `pnpm qa` |

## Summary

| Layer | What it proves | Tool | Tests | Result |
|---|---|---|---|---|
| Static checks | Lint and type checks pass for every package | ESLint, TypeScript | n/a | passed |
| API unit | Rules and helpers behave correctly in isolation | Jest | 860 | 860 passed |
| Console unit | The console's own logic: formatting and its API client | Vitest | 886 | 886 passed |
| Outside services: shared kit | The server, the one-call failure control and the file store every simulated service is built from | Vitest | 22 | 22 passed |
| Outside services: customer profile | Profiles, accounts, and a credit made once for each key | Vitest | 58 | 58 passed |
| Outside services: fraud check | The simulated fraud check answers, and can be made to fail once | Vitest | 11 | 11 passed |
| Outside services: e-signature | An envelope prepared once for each key, signed once, by its own signer only | Vitest | 23 | 23 passed |
| Borrower's app: loan microservice | It relays to lending and decides nothing, and reports a service that fails as it failed | Vitest | 51 | 51 passed |
| Borrower's app: the page | The page's own logic, what it is served, and that no credential is in it | Vitest | 148 | 148 passed |
| API over HTTP | Real requests against a real PostgreSQL get the right answer | Jest, supertest | 1250 | 1250 passed |
| System: edition 1.0 | Edition 1.0 works the way a reviewer runs it: a browser and HTTP calls against the Docker Compose stack, at desktop and at phone size | Playwright, Chromium | 87 | 87 passed |
| System: edition 2.0 | Edition 2.0 works the way a reviewer runs it: the borrower's app and the staff console in a browser against the Docker Compose stack, at desktop and at phone size | Playwright, Chromium | 140 | 140 passed |
| **Total** | | | **3536** | **3536 passed, 0 failed, 0 skipped** |

## Every test

### API unit

| Result | Test | File |
|---|---|---|
| PASS | password hashing › accepts the password it was made from | `apps/api/src/auth/password.spec.ts` |
| PASS | password hashing › refuses any other password | `apps/api/src/auth/password.spec.ts` |
| PASS | password hashing › never stores the password, and salts each hash differently | `apps/api/src/auth/password.spec.ts` |
| PASS | password hashing › refuses a stored value that is not one of its own hashes | `apps/api/src/auth/password.spec.ts` |
| PASS | the moves of edition 2.0 (ADR-005 R2) › a referred application may wait for statements, and one that waits goes only back to review | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the moves of edition 2.0 (ADR-005 R2) › edition 1.0 never waits for statements, and waiting leads nowhere there | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the moves of edition 2.0 (ADR-005 R2) › an approval goes only to ready for booking, and only a ready application to its booking | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the moves of edition 2.0 (ADR-005 R2) › everything else is the table of edition 1.0 | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the moves of edition 2.0 (ADR-005 R2) › edition 1.0 never reaches ready for booking, and it leads nowhere there | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the moves of edition 2.0 (ADR-005 R2) › each edition asks for its own table | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the moves of edition 2.0 (ADR-005 R2) › refuses a move that is not in the table of edition 2.0 | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the channel identity is not staff (ADR-005 R5) › "any staff member" does not list it | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the channel identity is not staff (ADR-005 R5) › is admitted only where the route names it, and no staff role is admitted there | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the summary of an arrival › names the app, the customer, the terms, the consents and the terms version | `apps/api/src/applications/edition-two-moves.spec.ts` |
| PASS | the seeded applicants under policy v1, on 1 December 2026 › approves Maria Santos: 742, grade A | `apps/api/src/simulators/seeded-applicants.spec.ts` |
| PASS | the seeded applicants under policy v1, on 1 December 2026 › refers Joel Reyes: 612, grade C, a thin file, and recommends ₱100,000.00 | `apps/api/src/simulators/seeded-applicants.spec.ts` |
| PASS | the seeded applicants under policy v1, on 1 December 2026 › declines Ramon Cruz on a sanctions match, without a score | `apps/api/src/simulators/seeded-applicants.spec.ts` |
| PASS | the seeded applicants under policy v1, on 1 December 2026 › refers Nico Villareal: 615, grade C, for debt at 43% of income | `apps/api/src/simulators/seeded-applicants.spec.ts` |
| PASS | the seeded applicants under policy v1, on 1 December 2026 › refers Rafael Gomez: 707, grade B, for the amount alone, and recommends the limit | `apps/api/src/simulators/seeded-applicants.spec.ts` |
| PASS | the seeded applicants under policy v1, on 1 December 2026 › gives every decline and referral among them at least one reason with its sentence | `apps/api/src/simulators/seeded-applicants.spec.ts` |
| PASS | isRoleAllowed › refuses every role when a route declares nothing | `apps/api/src/auth/roles.guard.spec.ts` |
| PASS | isRoleAllowed › refuses every role when a route declares an empty list | `apps/api/src/auth/roles.guard.spec.ts` |
| PASS | isRoleAllowed › allows exactly the roles a route declares | `apps/api/src/auth/roles.guard.spec.ts` |
| PASS | isRoleAllowed › does not treat the supervisor as a kind of loan operations user | `apps/api/src/auth/roles.guard.spec.ts` |
| PASS | isRoleAllowed › refuses a request that has no user | `apps/api/src/auth/roles.guard.spec.ts` |
| PASS | whether a replayed result is the stored one › is, when every part is the same | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is, when the same content comes back with its keys in another order, as it does from the database | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another policy version | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another outcome | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another answer to whether it is complete | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with a score one point higher | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with no score | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another grade | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with other points for one part | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with one part missing | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another result for one rule | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another value looked at by one rule | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with one rule missing | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another reason code | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with other words for one reason | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with one reason missing | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with the reasons in another order | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with a recommended amount one centavo higher | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with another recommended tenor | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with no recommended terms | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with a rate one basis point higher | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | whether a replayed result is the stored one › is not, with no pricing | `apps/api/src/decisioning/decision.service.spec.ts` |
| PASS | the policy registry, by edition › decides with v1 in edition 1.0 | `apps/api/src/decisioning/policy/policy-registry-editions.spec.ts` |
| PASS | the policy registry, by edition › decides with v2 in edition 2.0 | `apps/api/src/decisioning/policy/policy-registry-editions.spec.ts` |
| PASS | the policy registry, by edition › decides with v1 when it is made by hand, with no edition to ask | `apps/api/src/decisioning/policy/policy-registry-editions.spec.ts` |
| PASS | the policy registry, by edition › holds both versions for replay in edition 1.0, and no other | `apps/api/src/decisioning/policy/policy-registry-editions.spec.ts` |
| PASS | the policy registry, by edition › holds both versions for replay in edition 2.0, and no other | `apps/api/src/decisioning/policy/policy-registry-editions.spec.ts` |
| PASS | the policy registry, by edition › holds both versions for replay in edition null, and no other | `apps/api/src/decisioning/policy/policy-registry-editions.spec.ts` |
| PASS | findShapeProblems › accepts an ordinary request body | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › accepts the plain value undefined | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › accepts the plain value null | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › accepts the plain value 0 | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › accepts the plain value 42 | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › accepts the plain value true | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › accepts the plain value "" | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › accepts the plain value "paolo.tan" | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › the NUL character › is refused in a field, naming the field | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › the NUL character › is refused in a nested field, with a dotted path and the list position | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › the NUL character › is refused in a single named value, such as a route parameter | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › the NUL character › is refused in a field name, without repeating the name | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › the NUL character › names the whole value when the problem is at its top level | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › nesting › is accepted up to the limit | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › nesting › is refused one level past the limit | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › nesting › is refused at a depth that would exhaust the stack of a recursive walk | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | findShapeProblems › reports a limited number of problems however many there are | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | RequestShapePipe › passes a sound value through unchanged | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | RequestShapePipe › refuses an unsound body as a validation failure listing the field | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | RequestShapePipe › names a route parameter by its name | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | RequestShapePipe › leaves alone what the API itself attached to the request | `apps/api/src/common/request-shape.pipe.spec.ts` |
| PASS | the change feed, with no database › opens no connection in edition 1.0: starting it reads no address and announces nothing | `apps/api/src/live/change-feed.service.spec.ts` |
| PASS | the change feed, with no database › tells a stream that is open that the application is closing, and ends | `apps/api/src/live/change-feed.service.spec.ts` |
| PASS | the change feed, with no database › tells a stream opened just after it began to close, too, at once | `apps/api/src/live/change-feed.service.spec.ts` |
| PASS | the simulated credit bureau › Maria Santos: a FULL file, bureau score 748, 6 trade lines, nothing adverse | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › Joel Reyes: a THIN file, bureau score null, 1 trade lines, nothing adverse | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › Ramon Cruz: a FULL file, bureau score 655, 4 trade lines, nothing adverse | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › Nico Villareal: a FULL file, bureau score 671, 5 trade lines, nothing adverse | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › Rafael Gomez: a FULL file, bureau score 698, 9 trade lines, nothing adverse | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › gives the same answer to the same question | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › has a thin, empty file for someone it does not know | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › fails as an outage when its next call is set to | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated credit bureau › does not answer at all when its next call is set to time out | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated screening service › verifies all five seeded applicants and matches only Ramon Cruz | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated screening service › verifies and clears someone it does not know | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated screening service › says where its answer came from | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated screening service › fails as an outage when its next call is set to | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | the simulated screening service › does not answer at all when its next call is set to time out | `apps/api/src/simulators/simulated-services.spec.ts` |
| PASS | HealthController › reports ok, and that external services are simulated, when the database answers | `apps/api/src/health/health.controller.spec.ts` |
| PASS | HealthController › answers 503 when the database does not answer | `apps/api/src/health/health.controller.spec.ts` |
| PASS | booking rules › which applications loan operations may see › are the approved ones and those further along towards being booked | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › which applications loan operations may see › knows the two loan operations roles and no other | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › answers "not found" for no application, whatever the act | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › answers "not found" for an application that is DRAFT: not yet approved, or never | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › answers "not found" for an application that is SUBMITTED: not yet approved, or never | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › answers "not found" for an application that is REFERRED: not yet approved, or never | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › answers "not found" for an application that is RECOMMENDED: not yet approved, or never | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › answers "not found" for an application that is ESCALATED: not yet approved, or never | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › answers "not found" for an application that is DECLINED: not yet approved, or never | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › AUTO_APPROVED allows SUBMIT and answers "wrong state" to every other act | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › APPROVED allows SUBMIT and answers "wrong state" to every other act | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › BOOKING_PENDING_CHECK allows CHECK and answers "wrong state" to every other act | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › BOOKING_FAILED allows RETRY and answers "wrong state" to every other act | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › BOOKED allows null and answers "wrong state" to every other act | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › refuses a check by the user who made the booking, by user id | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › checks the status before the maker: the maker checking a booking that is not pending is told "wrong state" | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › lets the maker retry: the check was someone else’s, and it stands | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › why an act is refused, in order › does not apply the maker’s rule to a submission | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › on an application that is AUTO_APPROVED: the loan operations user may submit, the supervisor nothing | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › on an application that is APPROVED: the loan operations user may submit, the supervisor nothing | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › on a booking awaiting its check: the supervisor may check, and its maker, a loan operations user, nothing and nothing blocked | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › on a failed booking: both may retry | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › on a booked loan: neither may do anything | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › tells a supervisor who made the booking that the check is blocked as their own, only while it awaits its check | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › offers a LOAN_OFFICER nothing, whatever the status | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › offers a APPROVER nothing, whatever the status | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › what a user may do about a booking › offers nobody anything on an application that is not yet approved | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › agrees as the simulated core gives it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with the principal changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with the tenor changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with the rate changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with the total to repay changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one instalment removed changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with two instalments’ numbers exchanged changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one due date made equal to the one before changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one due date made 2027-02-30 changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with the first due date made the opening date changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one instalment’s amount changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one principal part changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one interest part changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one part made negative changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one amount made a fraction changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with one amount made too large to be held exactly changed | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an opening date that is not a date | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with no account reference | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an account reference that is not text | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an account reference with the character NUL in it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an account reference with a line break in it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an account reference with a letter outside ASCII | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an account reference with half of a surrogate pair in it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an account reference with a character that reverses the text | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an account reference of 101 characters | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with a provider’s name with the character NUL in it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with a provider’s name of 101 characters | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with a provider’s name that is empty | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with a provider’s name that is not text | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with no provider named | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with a mode that is not one | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with no schedule at all | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › does not agree with an amount that is not a number | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › agrees with a reference and a provider’s name of exactly 100 characters, the longest lending stores | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › agrees with an answer whose interest is lower than the formula gives, as long as it adds up: lending holds no formula to tell | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the core’s answer agrees with the booking › never puts an amount in the sentence it returns | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › agrees when it released the booking’s principal for the core’s account | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with another amount | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with another account | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with an amount that is not whole | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with no reference | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a reference with the character NUL in it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a reference of 101 characters | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a reference that is not text | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a reference with a line break in it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a reference with a letter outside ASCII | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with no time | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with words with a number in them where the time belongs | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a number where the time belongs | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a time on 30 February | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a time in another zone | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a time with a fraction of ten digits | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a time in the year 0000 | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a time that names no zone | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a time before the year 1, which the database does not hold | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a symbol where the time belongs | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a provider’s name with the character NUL in it | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a provider’s name that is empty | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a provider’s name that is not text | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with a provider’s name of 101 characters | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › does not agree with no provider named | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › agrees with a time written with +00:00, and finer than a millisecond | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › whether the disbursement service’s answer agrees with the booking › agrees with a time written without a fraction, and a reference and a provider’s name of exactly 100 characters | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses nothing where an account was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses null where an account was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a sentence where an account was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a number where an account was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a list where an account was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a schedule that holds null where an instalment was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a schedule that holds nothing where an instalment was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a schedule that holds a sentence where an instalment was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a schedule that holds a number where an instalment was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a schedule that holds a list where an instalment was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › does not go through a schedule of the wrong length, however long it says it is | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a schedule with a place left empty, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses nothing where a release was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses null where a release was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a sentence where a release was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a number where a release was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › refuses a list where a release was expected, and does not throw | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › an answer that is not well formed at all › returns a sentence for anything at all: an account made of the wrong kinds of thing | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is simulated when the answer says so | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is sandbox when the answer says so | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is live when the answer says so | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from a mode that does not exist | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from a mode that is not text | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from no mode | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from no provider | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from a provider that is not an object | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from null | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from nothing | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › the mode an answer states for its provider › is not taken from a sentence | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › amounts too large to add exactly › agrees when the parts add up to the largest amount there is | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › amounts too large to add exactly › does not agree when the parts add up to more than can be held exactly: the sum cannot wrap round to the principal | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | booking rules › amounts too large to add exactly › does not agree when the principal plus the interest is more than can be held exactly | `apps/api/src/booking/booking-rules.spec.ts` |
| PASS | toProblemDetails › gives a refusal its own stable type and title | `apps/api/src/common/problem-details.spec.ts` |
| PASS | toProblemDetails › lists the fields a business refusal is about | `apps/api/src/common/problem-details.spec.ts` |
| PASS | toProblemDetails › leaves the field list out of a refusal that is not about a field | `apps/api/src/common/problem-details.spec.ts` |
| PASS | toProblemDetails › maps an HTTP exception to a plain problem with the standard title | `apps/api/src/common/problem-details.spec.ts` |
| PASS | toProblemDetails › lists each invalid field on a validation failure | `apps/api/src/common/problem-details.spec.ts` |
| PASS | toProblemDetails › keeps the 4xx status of an error raised by middleware, without its message | `apps/api/src/common/problem-details.spec.ts` |
| PASS | toProblemDetails › does not trust a 5xx status claimed by a foreign error | `apps/api/src/common/problem-details.spec.ts` |
| PASS | toProblemDetails › never sends the message of an unexpected error to the caller | `apps/api/src/common/problem-details.spec.ts` |
| PASS | flattenValidationErrors › uses a dotted path for nested fields | `apps/api/src/common/problem-details.spec.ts` |
| PASS | validateEnv › applies defaults for the optional variables | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses a waiting time of "0" for external services | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses a waiting time of "-1" for external services | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses a waiting time of "soon" for external services | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses a waiting time of "2.5" for external services | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › how long a stream of changes stays open › is five minutes when nothing is given, and a whole number of milliseconds when one is | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › how long a stream of changes stays open › refuses "soon", naming the variable | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › how long a stream of changes stays open › refuses "0", naming the variable | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › how long a stream of changes stays open › refuses "99", naming the variable | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › how long a stream of changes stays open › refuses "-1", naming the variable | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › how long a stream of changes stays open › refuses "2.5", naming the variable | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › accepts a waiting time given in milliseconds | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses to start without APP_ENV: the environment is never assumed | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › converts numbers from the strings the process environment gives it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses to start without DATABASE_URL | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses to start without a demo password: there is no built-in one | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses a demo password shorter than eight characters | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses an environment name it does not know | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses a PORT that is not a valid port number | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › refuses a rate limit of zero | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › is 1.0 when none is given, and needs nothing of edition 2.0 | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › is 2.0 when stated, with the three addresses and a credential of 32 characters | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start with the edition "3.0", naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start with the edition "2", naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start with the edition "two", naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start with the edition "", naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start as edition 2.0 without CUSTOMER_PROFILE_URL, naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start as edition 2.0 without FRAUD_CHECK_URL, naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start as edition 2.0 without ESIGNATURE_URL, naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses to start as edition 2.0 with a credential of 31 characters, or none, naming it | `apps/api/src/config/env.validation.spec.ts` |
| PASS | validateEnv › the edition (ADR-005 R1) › refuses a credential that a bearer token could not carry | `apps/api/src/config/env.validation.spec.ts` |
| PASS | PolicyRegistry › decides new applications with v1 and can find v1 by its version | `apps/api/src/decisioning/policy/policy-registry.spec.ts` |
| PASS | PolicyRegistry › has no answer for a version that never existed | `apps/api/src/decisioning/policy/policy-registry.spec.ts` |
| PASS | PolicyRegistry › keeps an old version callable when a newer one becomes current | `apps/api/src/decisioning/policy/policy-registry.spec.ts` |
| PASS | checkRecommendedTerms › allows 2000000 centavos over 6 months | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › allows 2000000 centavos over 36 months | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › allows 20000000 centavos over 36 months | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › allows 12000000 centavos over 24 months | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › refuses one centavo below the minimum, naming the limits | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › refuses one centavo more than was applied for, naming that amount | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › names the product limit, not the amount applied for, when both are passed | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › refuses a tenor of 5 months | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › refuses a tenor of 37 months | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › refuses a tenor of 0 months | `apps/api/src/review/review-rules.spec.ts` |
| PASS | checkRecommendedTerms › reports the amount and the tenor when both are wrong | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls terms other than the ones applied for a counter-offer | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls the system’s own terms no override | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls one centavo more than the system recommended an override | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls one centavo less than the system recommended an override | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls another tenor than the system recommended an override | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls the terms applied for than the system recommended an override | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls a decline an override, always | `apps/api/src/review/review-rules.spec.ts` |
| PASS | isCounterOffer and isOverride › calls anything an override when the system recommended no terms | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the amount at stake and the authority limit › measures an approval by what would be lent, and a decline by what was applied for | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the amount at stake and the authority limit › counts an amount at the limit as within it, and one centavo above as not | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the amount at stake and the authority limit › lets a limit of zero, or no limit, cover nothing | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer RECOMMEND on a referral whose decision is complete | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a referral made without a service | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a DRAFT application | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a SUBMITTED application | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a AUTO_APPROVED application | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a DECLINED application | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a RECOMMENDED application | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a ESCALATED application | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers a loan officer nothing on a APPROVED application | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver within authority APPROVE, DECLINE and RETURN | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver at the limit a decision, and one centavo above it only ESCALATE and RETURN | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver above authority only RETURN once the case is escalated | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver with enough authority a decision on an escalated case | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › does not offer APPROVE on a recommendation to decline, and measures it by the amount applied for | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers the maker of the recommendation nothing, whatever their authority | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver with a limit of zero, or none, only ESCALATE and RETURN | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver nothing on a REFERRED application, even one once recommended | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver nothing on a APPROVED application, even one once recommended | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver nothing on a DECLINED application, even one once recommended | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers an approver nothing on a AUTO_APPROVED application, even one once recommended | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers LOAN_OPS nothing | `apps/api/src/review/review-rules.spec.ts` |
| PASS | reviewFor › offers LOAN_OPS_SUPERVISOR nothing | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the review reasons › are six codes, in this order, each with its sentence | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › writes 120 basis points as 1.20% | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › writes 140 basis points as 1.40% | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › writes 160 basis points as 1.60% | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › writes 5 basis points as 0.05% | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › writes 1000 basis points as 10.00% | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › writes 0 basis points as 0.00% | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › refuses 1.5 | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › refuses -1 | `apps/api/src/review/review-rules.spec.ts` |
| PASS | formatRateBp › refuses NaN | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › a recommendation as applied for | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › a counter-offer that overrides the system, with its reason | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › a counter-offer that agrees with the system says nothing about differing | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › a recommendation to decline | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › an approval | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › a decline by an approver | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › a return | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the sentences of the case history › an escalation | `apps/api/src/review/review-rules.spec.ts` |
| PASS | the strong applicant these tests start from › scores 742, grade A, and is approved with nothing to explain | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the strong applicant these tests start from › shows how the score is made up | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the strong applicant these tests start from › lists every rule with its result and what it looked at | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the strong applicant these tests start from › is a pure function: the same inputs give the same result, and are not changed | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › born 2005-12-02, aged 20 on 1 December 2026: DECLINE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › born 2005-12-01, aged 21 on 1 December 2026: APPROVE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › born 1961-12-01, aged 65 on 1 December 2026: APPROVE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › born 1960-12-01, aged 66 on 1 December 2026: DECLINE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › declines an existing default, without a score | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › declines a sanctions match, without a score | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › declines debt one centavo above half of income, and not debt at exactly half | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › reports every knockout that failed, in the order of the rules | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | knockouts run before any score › recommends nothing and prices nothing for a decline | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 740: 235 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 739: 205 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 700: 205 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 699: 170 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 660: 170 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 659: 130 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 620: 130 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 619: 80 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a full file with a bureau score of 300: 80 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a thin file: 145 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › obligations of 1999999 against an income of 10000000: 87 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › obligations of 2000000 against an income of 10000000: 70 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › obligations of 2999999 against an income of 10000000: 70 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › obligations of 3000000 against an income of 10000000: 45 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › obligations of 3999999 against an income of 10000000: 45 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › obligations of 4000000 against an income of 10000000: 15 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › obligations of 5000000 against an income of 10000000: 15 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › employed since 2026-12-01, decided on 1 December 2026: 0 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › employed since 2025-12-02, decided on 1 December 2026: 0 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › employed since 2025-12-01, decided on 1 December 2026: 10 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › employed since 2016-12-01, decided on 1 December 2026: 100 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › employed since 2006-01-01, decided on 1 December 2026: 100 points | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › takes exactly 70 points for a missed payment in the last 12 months | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 740 is grade A | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 739 is grade B | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 700 is grade B | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 699 is grade C | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 600 is grade C | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 599 is grade D | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 560 is grade D | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › a score of 559 is grade E | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | scorecard points › scores an applicant the bureau does not know as a thin file | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | bands › declines at 599 and refers at 600 | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | bands › refers at 700 only when a trigger applies, and approves otherwise | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the band of a score, at the exact boundaries › a score of 599: DECLINE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the band of a score, at the exact boundaries › a score of 600: REFER | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the band of a score, at the exact boundaries › a score of 699: REFER | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the band of a score, at the exact boundaries › a score of 700: APPROVE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the band of a score, at the exact boundaries › a score of 0: DECLINE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the band of a score, at the exact boundaries › a score of 850: APPROVE | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the band a score falls in, at each boundary › refers at 690 and approves at 700 with no trigger | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | referral triggers › approves at the automatic approval limit and refers one centavo above it | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | referral triggers › refers an identity that is not verified, with that one reason | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | referral triggers › refers a thin file that would otherwise be in the referral band, listing both | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | referral triggers › lists the reasons of a referral in the fixed order | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | referral triggers › does not soften a decline on score: only D-SCORE, and nothing recommended | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | recommended terms › recommends the requested terms for an approval | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | recommended terms › caps a thin file at 10000000 centavos | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | recommended terms › applies the lower of two caps | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | recommended terms › does not raise a request that is already below the cap | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | recommended terms › leaves the amount alone when no cap applies to the referral | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › refers without a score when the bureau did not answer, and says only that | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › refers even a strong applicant when screening did not answer | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › names both services, the bureau first, when neither answered | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › claims nothing else: a large amount is not mentioned during an outage | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › still declines on a knockout it can evaluate, with only that code | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › treats a OUTAGE the same way | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › treats a TIMEOUT the same way | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › treats a ERROR the same way | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | a service that did not answer › never approves on missing data, whatever else is true | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | reason codes › are these, with these sentences, in the order they are listed on a decision | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | reason codes › come with their sentence on every decision that has one | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | reason codes › are always listed in that fixed order | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › 4000000 of 10000000 is above 40%: false | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › 4000001 of 10000000 is above 40%: true | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › 3900000 of 7800000 is above 50%: false | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › 3900001 of 7800000 is above 50%: true | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › 1 of 3 is above 33%: true | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › 1 of 3 is above 34%: false | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › shows 1200000 of 7800000 as 15.38%, rounded down | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › shows 600000 of 5600000 as 10.71%, rounded down | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › shows 3010000 of 7000000 as 43.00%, rounded down | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › shows 3500000 of 18000000 as 19.44%, rounded down | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › shows 0 of 6000000 as 0.00%, rounded down | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › shows 3900001 of 7800000 as 50.00%, rounded down | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | debt to income › stays exact for the largest amounts a request may carry | `apps/api/src/decisioning/policy/policy-v1.spec.ts` |
| PASS | the borrower status of an application › SUBMITTED with no offer awaiting the borrower reads RECEIVED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › REFERRED with no offer awaiting the borrower reads RECEIVED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › RECOMMENDED with no offer awaiting the borrower reads RECEIVED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › ESCALATED with no offer awaiting the borrower reads RECEIVED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › STATEMENTS_REQUESTED with no offer awaiting the borrower reads STATEMENTS_NEEDED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › AUTO_APPROVED with no offer awaiting the borrower reads RECEIVED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › APPROVED with no offer awaiting the borrower reads RECEIVED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › READY_FOR_BOOKING with no offer awaiting the borrower reads SIGNED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › BOOKING_PENDING_CHECK with no offer awaiting the borrower reads SIGNED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › BOOKING_FAILED with no offer awaiting the borrower reads SIGNED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › BOOKED with no offer awaiting the borrower reads RELEASED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › DECLINED with no offer awaiting the borrower reads NOT_APPROVED | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › AUTO_APPROVED with an offer awaiting the borrower reads OFFER_READY | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › APPROVED with an offer awaiting the borrower reads OFFER_READY | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › an offer changes nothing for any other status | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower status of an application › has an answer for every status past a draft, and only the five words | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower view › carries the reference, the channel, what was asked for, where it stands and when it was submitted, and nothing else | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower view › carries a request for bank statements as asked for and as received, and nothing of their analysis | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower view › carries the offer once prepared, each part naming its provider, and reads as an offer ready until it is accepted | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | the borrower view › refuses a draft: a draft is never shown to a borrower | `apps/api/src/channel/borrower-view.spec.ts` |
| PASS | moves between statuses › allows DRAFT to SUBMITTED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows SUBMITTED to AUTO_APPROVED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows SUBMITTED to REFERRED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows SUBMITTED to DECLINED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows REFERRED to AUTO_APPROVED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows REFERRED to REFERRED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows REFERRED to DECLINED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows REFERRED to RECOMMENDED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows RECOMMENDED to APPROVED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows RECOMMENDED to DECLINED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows RECOMMENDED to REFERRED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows RECOMMENDED to ESCALATED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows ESCALATED to APPROVED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows ESCALATED to DECLINED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows ESCALATED to REFERRED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows AUTO_APPROVED to BOOKING_PENDING_CHECK | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows APPROVED to BOOKING_PENDING_CHECK | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows BOOKING_PENDING_CHECK to BOOKED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows BOOKING_PENDING_CHECK to BOOKING_FAILED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows BOOKING_FAILED to BOOKED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › allows BOOKING_FAILED to BOOKING_FAILED | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › refuses every other move | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › has an entry for every status, so none can be forgotten | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › lets an approval go only to booking, nothing leave a decline, and nothing skip the decision | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › lets nothing be booked without a check, a failed booking fail again, and nothing leave a booked loan | `apps/api/src/applications/application.types.spec.ts` |
| PASS | moves between statuses › lets nothing reach an approver without a recommendation, and no person approve without one | `apps/api/src/applications/application.types.spec.ts` |
| PASS | centavos › accepts a whole number of centavos | `apps/api/src/common/centavos.spec.ts` |
| PASS | centavos › refuses a fraction of a centavo instead of rounding it | `apps/api/src/common/centavos.spec.ts` |
| PASS | centavos › refuses a number too large to be exact | `apps/api/src/common/centavos.spec.ts` |
| PASS | centavos › reads a bigint column, which arrives as text, back as a number | `apps/api/src/common/centavos.spec.ts` |
| PASS | centavos › refuses a stored value that a number cannot hold exactly | `apps/api/src/common/centavos.spec.ts` |
| PASS | centavos › passes null through when writing, and checks everything else | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 0 centavos as ₱0.00 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 5 centavos as ₱0.05 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 99 centavos as ₱0.99 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 100 centavos as ₱1.00 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 1999999 centavos as ₱19,999.99 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 2000000 centavos as ₱20,000.00 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 15000000 centavos as ₱150,000.00 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 50000001 centavos as ₱500,000.01 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 100000000 centavos as ₱1,000,000.00 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats 123456789012 centavos as ₱1,234,567,890.12 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › formats -250 centavos as -₱2.50 | `apps/api/src/common/centavos.spec.ts` |
| PASS | formatCentavos › refuses a fraction of a centavo instead of rounding it | `apps/api/src/common/centavos.spec.ts` |
| PASS | assertEmptyBody › accepts nothing | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › accepts null | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › accepts an empty object | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses one field, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses two fields, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses a field that is empty, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses a list, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses a list of things, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses a sentence, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses a number, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | assertEmptyBody › refuses false, naming what should not be there | `apps/api/src/common/empty-body.spec.ts` |
| PASS | booking summaries › says what was submitted for booking | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › says whose booking was checked | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › says a retry was asked for | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › says what was booked and what was disbursed | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › in edition 2.0 names the account the funds were released to, by its last four characters | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › a booking with no receiving account, as in edition 1.0, reads as it always did | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › a failed booking › says core banking did not answer, and that a retry is safe | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › a failed booking › says the disbursement service did not answer, and that a retry is safe | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › a failed booking › says core banking’s answer did not agree, that no funds were requested, and does not promise that a retry helps | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | booking summaries › a failed booking › says the disbursement service’s answer did not agree, without saying that no funds were requested | `apps/api/src/booking/booking-summaries.spec.ts` |
| PASS | isCalendarDate › accepts 2026-12-01 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › accepts 2028-02-29 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › accepts 2000-02-29 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › accepts 2027-12-31 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › accepts 2027-04-30 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses 30 February | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses 29 February of a year that is not a leap year | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses 29 February 2100, which is not a leap year | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses 31 April | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses month 13 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses the year 0000 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses month 0 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses day 0 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses a date in words | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses a date with a time | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses a short year | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses a five-digit year | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses nothing | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses a number | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses null | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isCalendarDate › refuses undefined | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2026-12-01T02:00:00.000Z, which is read as the instant 2026-12-01T02:00:00.000Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2026-12-01T02:00:00Z, which is read as the instant 2026-12-01T02:00:00.000Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2026-12-01T02:00:00.5Z, which is read as the instant 2026-12-01T02:00:00.500Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2026-12-01T02:00:00+00:00, which is read as the instant 2026-12-01T02:00:00.000Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2026-12-01T02:00:00.123456+00:00, which is read as the instant 2026-12-01T02:00:00.123Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2026-12-01T02:00:00.123456789Z, which is read as the instant 2026-12-01T02:00:00.123Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2026-12-01T23:59:59.999999999Z, which is read as the instant 2026-12-01T23:59:59.999Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 2028-02-29T23:59:59.999Z, which is read as the instant 2028-02-29T23:59:59.999Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 0001-01-01T00:00:00.000Z, which is read as the instant 0001-01-01T00:00:00.000Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › accepts 9999-12-31T23:59:59.999999999Z, which is read as the instant 9999-12-31T23:59:59.999Z | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses words with a number in them, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a number, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses 30 February, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses hour 24, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a time in another zone, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a time that names no zone, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a date without a time, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a time without seconds, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a space where the T belongs, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a small z, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses the year 0000, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a fraction of ten digits, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses an offset of minus nothing, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a year before the year 1, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a six-digit year, which JavaScript would read as a date | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses minute 60 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses second 60 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses month 13 | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a date in words | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a fraction with no digits | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses text after the instant | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses nothing | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses null | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses undefined | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a date object | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | isUtcInstant › refuses a symbol | `apps/api/src/common/calendar-date.spec.ts` |
| PASS | a quote lending can store › agrees when it is for the terms and adds up | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › agrees when the last instalment takes what remains | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with a total that is not the principal plus the interest | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with fewer instalments than months | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with instalments that do not sum to the total | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with another principal | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with another tenor | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with another rate | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with a fraction of a centavo | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with an amount written as text | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with a negative interest | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with an instalment of nothing | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with no word of who made it | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree with a mode that does not exist | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree, and does not throw, when it is null | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree, and does not throw, when it is undefined | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree, and does not throw, when it is "a quote" | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree, and does not throw, when it is 42 | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree, and does not throw, when it is [] | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | a quote lending can store › does not agree, and does not throw, when it is [{"provider":{"provider":"simulated-core-banking","mode":"simulated"},"principalCentavos":15000000,"tenorMonths":24,"monthlyRateBp":120,"interestCentavos":4320000,"totalRepayableCentavos":19320000,"instalments":24,"regularInstalmentCentavos":805000,"lastInstalmentCentavos":805000}] | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › signed by the offer’s signer, with the reference and the time | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › not signed | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › signed by someone else is not signed | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › "signed" with a time that is not an instant in UTC is not an answer that can be used | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › "signed" with a time in another zone is not an answer that can be used | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › "signed" with no time is not an answer that can be used | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › "signed" with a signature reference of 101 characters is not an answer that can be used | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › "signed" with no signature reference is not an answer that can be used | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what the e-signature service said of an agreement › "signed" with another envelope is not an answer that can be used | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | the pre-booking checklist › has four lines, in order, each with what it requires | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | the pre-booking checklist › while the offer awaits the borrower: two lines met, two waiting for the borrower | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | the pre-booking checklist › once signed: all four met, with the signature reference and the time of signing | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | the pre-booking checklist › names the approver when a person approved | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | the pre-booking checklist › with no offer: the approval is met, and the other three say that no offer has been prepared | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | the pre-booking checklist › a signature without its reference does not meet the line | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | the pre-booking checklist › shows an account by its last four characters | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | who may prepare an offer, and when › an approved application with no offer may have one prepared | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | who may prepare an offer, and when › one that already has an offer, or has moved on, is in the wrong state | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | who may prepare an offer, and when › one not yet approved, or that does not exist, is not found | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | who may prepare an offer, and when › only loan operations are told that an offer can be prepared, and only while it can | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what an acceptance meets › an offer awaiting the borrower goes ahead | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what an acceptance meets › an offer accepted before is answered as it stands, at every later status | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what an acceptance meets › no application, or a draft, is not found | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what an acceptance meets › no offer, or an application that is not approved, is the wrong state | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | what an acceptance meets › has an answer for every status | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | why an offer was not prepared, in words › {"kind":"NO_ANSWER","service":"E_SIGNATURE","reason":"OUTAGE"} | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | why an offer was not prepared, in words › {"kind":"NO_ANSWER","service":"CUSTOMER_PROFILE","reason":"TIMEOUT"} | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | why an offer was not prepared, in words › {"kind":"NO_ANSWER","service":"CORE_BANKING","reason":"ERROR"} | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | why an offer was not prepared, in words › {"kind":"UNUSABLE","service":"CORE_BANKING"} | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | why an offer was not prepared, in words › {"kind":"NO_ACCOUNT"} | `apps/api/src/offers/offer-rules.spec.ts` |
| PASS | submitting a booking in edition 2.0 › a ready application may be submitted | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is AUTO_APPROVED is refused for its checklist | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is APPROVED is refused for its checklist | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is BOOKING_PENDING_CHECK is in the wrong state | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is BOOKING_FAILED is in the wrong state | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is BOOKED is in the wrong state | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is DRAFT is not found | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is SUBMITTED is not found | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is REFERRED is not found | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is RECOMMENDED is not found | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is ESCALATED is not found | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › an application that is DECLINED is not found | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | submitting a booking in edition 2.0 › checking and retrying keep the statuses they need | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | what may be done about booking in edition 2.0 › the submission is offered to loan operations only for a ready application | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | what may be done about booking in edition 2.0 › the steps from the check onwards are as in edition 1.0 | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | edition 1.0 is as it was › an approved application is submitted, and a ready one does not exist for booking | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | edition 1.0 is as it was › loan operations see a ready application in edition 2.0 only | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › the same account agrees | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › another account does not | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › no account does not | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › a null account does not | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › an account that differs by case does not | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › an account with a space after it does not | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › a booking that names none, as every booking of edition 1.0, is answered by a release that names none | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the release names the receiving account the booking asked for › the earlier checks still come first: another amount is reported before the account | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the account the core opened costs what the borrower signed › the same total agrees | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the account the core opened costs what the borrower signed › a total of 19320001 centavos against 19320000 signed does not, and the sentence names no amount | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the account the core opened costs what the borrower signed › a total of 19319999 centavos against 19320000 signed does not, and the sentence names no amount | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the account the core opened costs what the borrower signed › a total of 19320100 centavos against 19320000 signed does not, and the sentence names no amount | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | the account the core opened costs what the borrower signed › a total of 0 centavos against 19320000 signed does not, and the sentence names no amount | `apps/api/src/booking/booking-rules-edition-two.spec.ts` |
| PASS | whether statements bear out a declared income › asks for three months, and uses the tolerance and the version of policy v2 | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › confirms Joel Reyes: ₱56,000.00 declared against an average of ₱54,800.00 | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › does not confirm ₱95,000.00 declared against an average of ₱78,000.00 | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › confirms at exactly ten per cent above the average, and not one centavo more | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › confirms a declared income at or below the average | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › confirms nothing on fewer months than were asked for, whatever the average | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › confirms no income against an average of nothing | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › compares in whole numbers: an average that ten per cent of is not whole | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › stays exact at the largest amounts lending stores | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | whether statements bear out a declared income › uses the tolerance it is given | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may ask for bank statements, and when › a loan officer, on a referred application with a complete decision and no request | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may ask for bank statements, and when › no other role, and not the borrower's app | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may ask for bank statements, and when › in no other status | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may ask for bank statements, and when › not while the referral was made without a service | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may ask for bank statements, and when › never a second time, whatever came of the first | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may run an analysis again, and when › a loan officer, on an application in review, when the statements were received and the analysis was not available | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may run an analysis again, and when › not an analysis that was made, not before the statements are received, not with no request | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may run an analysis again, and when › in no status but in review: not once the case is recommended, decided or booked | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | who may run an analysis again, and when › no other role, and not the borrower's app | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | a report that statements are given › is taken for an application that waits for them, of the customer named | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | a report that statements are given › is not found for another customer, an applicant with no customer reference, or no application | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | a report that statements are given › says nothing of another customer's application, even one whose statements were received | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | a report that statements are given › is refused in every status when none were asked for | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | a report that statements are given › is answered as it stands once the statements were received, whatever the status now | `apps/api/src/statements/statement-rules.spec.ts` |
| PASS | checkProductLimits › amount of ₱19,999.99, one centavo below the minimum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › amount of ₱20,000.00, the minimum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › amount of ₱150,000.00 | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › amount of ₱500,000.00, the maximum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › amount of ₱500,000.01, one centavo above the maximum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › amount of zero | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › amount of the largest amount a request may carry | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › tenor of 5 months, one below the minimum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › tenor of 6 months, the minimum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › tenor of 24 months | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › tenor of 36 months, the maximum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › tenor of 37 months, one above the maximum | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › tenor of zero | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › tenor of the longest tenor a request may carry | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › reports both when both are wrong | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › accepts a draft that has neither yet | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › checks the one that is entered when the other is not | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › states the limit in pesos and in months | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | checkProductLimits › uses the limits it is given, not fixed ones | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › finds nothing missing in a complete application | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › names requestedAmountCentavos when only that is missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › names requestedTenorMonths when only that is missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › names declaredMonthlyIncomeCentavos when only that is missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › names monthlyObligationsCentavos when only that is missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › names consentCreditBureau when only that is missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › names consentDataProcessing when only that is missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › names consentTerms when only that is missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › treats obligations of zero as an answer, not as missing | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › lists every item of an empty draft, in the order of the form | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › lists exactly what is missing and nothing else | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | missingForSubmission › says how to answer when there are no obligations | `apps/api/src/applications/application-rules.spec.ts` |
| PASS | applySentValues › leaves alone what was not sent | `apps/api/src/applications/application-history.spec.ts` |
| PASS | applySentValues › clears a number sent as null | `apps/api/src/applications/application-history.spec.ts` |
| PASS | applySentValues › treats a consent sent as null as not given | `apps/api/src/applications/application-history.spec.ts` |
| PASS | applySentValues › accepts zero obligations as a value, not as "not sent" | `apps/api/src/applications/application-history.spec.ts` |
| PASS | applySentValues › does not change the values it was given | `apps/api/src/applications/application-history.spec.ts` |
| PASS | diffFields › lists only the values that differ, with old and new | `apps/api/src/applications/application-history.spec.ts` |
| PASS | diffFields › finds nothing when a save changes nothing | `apps/api/src/applications/application-history.spec.ts` |
| PASS | diffFields › records a value being cleared and a value being entered | `apps/api/src/applications/application-history.spec.ts` |
| PASS | history summaries › describes a creation with the amount in pesos and the tenor in months | `apps/api/src/applications/application-history.spec.ts` |
| PASS | history summaries › describes a creation with nothing entered yet | `apps/api/src/applications/application-history.spec.ts` |
| PASS | history summaries › describes a creation with only one of the two entered | `apps/api/src/applications/application-history.spec.ts` |
| PASS | history summaries › describes each changed value with what it was and what it became | `apps/api/src/applications/application-history.spec.ts` |
| PASS | history summaries › says "not entered" for an empty value and yes or no for a consent | `apps/api/src/applications/application-history.spec.ts` |
| PASS | history summaries › records the consents and the terms version at submission | `apps/api/src/applications/application-history.spec.ts` |
| PASS | formatReference › formats 1 as APP-000001 | `apps/api/src/applications/application-history.spec.ts` |
| PASS | formatReference › formats 42 as APP-000042 | `apps/api/src/applications/application-history.spec.ts` |
| PASS | formatReference › formats 999999 as APP-999999 | `apps/api/src/applications/application-history.spec.ts` |
| PASS | philippineDate › is the date in the Philippines, which is eight hours ahead of UTC | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | philippineDate › 2026-11-30T15:59:59.999Z is 2026-11-30 in the Philippines | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | philippineDate › 2026-11-30T16:00:00.000Z is 2026-12-01 in the Philippines | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | philippineDate › 2026-12-01T02:00:00.000Z is 2026-12-01 in the Philippines | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | philippineDate › 2026-12-31T16:00:00.000Z is 2027-01-01 in the Philippines | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2005-12-02 to 2026-12-01 is 20 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2005-12-01 to 2026-12-01 is 21 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 1961-12-01 to 2026-12-01 is 65 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 1960-12-01 to 2026-12-01 is 66 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 1960-12-02 to 2026-12-01 is 65 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2026-12-01 to 2026-12-01 is 0 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2025-12-02 to 2026-12-01 is 0 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2025-12-01 to 2026-12-01 is 1 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2016-12-01 to 2026-12-01 is 10 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2006-01-01 to 2026-12-01 is 20 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 1995-03-14 to 2026-12-01 is 31 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2019-06-01 to 2026-12-01 is 7 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2023-09-01 to 2026-12-01 is 3 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2018-04-01 to 2026-12-01 is 8 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › from 2012-03-01 to 2026-12-01 is 14 whole years | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › counts a 29 February birthday from 1 March in a year without one | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › is never negative, even for a date in the future | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | wholeYearsBetween › refuses anything that is not an ISO date | `apps/api/src/decisioning/policy/calendar.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › ₱150,000.00 over 24 months at 1.20% a month: every instalment is ₱8,050.00 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › ₱120,000.00 over 36 months at 1.60% a month: the last instalment takes the 12 centavos left over | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › an amount that divides into neither part evenly: 168016.8 rounds up, and both remainders go to the last instalment | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › exactly half a centavo rounds up: 1.5 to 2, and 0.5 to 1 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › just under half a centavo rounds down, and just over rounds up | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › a rate of zero gives no interest: 12 instalments of ₱1,000.00, all principal | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › a principal smaller than the tenor puts all of it in the last instalment | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › a single instalment is the whole loan | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › every schedule reconciles, to the centavo, across 126 combinations | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › interest and instalments are exact › gives the interest the formula gives, checked with whole-number arithmetic that shares nothing with it | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › instalments fall due monthly from the day the account was opened › a loan booked on the first of a month: the first on 2027-01-01, the last on 2028-12-01 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › instalments fall due monthly from the day the account was opened › a loan booked on the 31st: a shorter month uses its last day, and the 31st comes back | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › instalments fall due monthly from the day the account was opened › a schedule that crosses a leap February | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › instalments fall due monthly from the day the account was opened › the thirteenth instalment of a loan opened on 31 January 2027 falls on 29 February 2028 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › instalments fall due monthly from the day the account was opened › a year that divides by 100 and not by 400 has no 29 February | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › instalments fall due monthly from the day the account was opened › due dates always rise, and the first is after the opening date | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › instalments fall due monthly from the day the account was opened › the longest loan from the latest opening date still has four-digit years | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a tenor of zero | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a tenor of 601 months | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a tenor that is not whole | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a principal of zero | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a principal below zero | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a principal of 1000.5 centavos | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a rate of -1 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a rate of 1.5 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses the opening date 2027-02-30 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses the opening date 2027-02-29, in a year that is not a leap year | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses the opening date 1 December 2026 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses the opening date 2200-01-01 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses the opening date 1899-12-31 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses the opening date 2026-13-01 | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses terms whose interest cannot be calculated exactly | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses terms whose total to repay cannot be held exactly | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses terms whose product is one more than the largest exact number | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses terms whose product fits and whose total is far over the largest exact number | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses terms whose total is one more than the largest exact number | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a principal that is not a number held exactly, at a rate of zero | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › refuses a principal that is not a number | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts a tenor of 1, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts a tenor of 600, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts a principal of one centavo, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts a rate of zero, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts the opening date 2027-02-28, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts the opening date 2028-02-29, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts the opening date 2199-12-31, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts the opening date 1900-01-01, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts terms whose product is exactly the largest exact number, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts terms whose total is exactly the largest exact number, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › accepts the largest principal there is, at a rate of zero, just inside the limit | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › calculates the largest product exactly: 900719925474.0991 rounds down | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › the core refuses terms it cannot open an account for › calculates the largest total exactly: 900629862487.8503 rounds up, and the total is the largest exact number | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › is the only code that holds the formula, and divides no number by a number | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › is not changed by what the rest of the process does to decimal.js | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | repayment schedule (simulated core banking) › takes no setting from the shared decimal.js, not even one changed before this file was loaded | `apps/api/src/simulators/repayment-schedule.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › hands on a clear answer and a flag, labelled by lending as simulated, and sends the subject | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › refuses a flag that is not yes or no as an answer | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › refuses no flag at all as an answer | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › refuses a list as an answer | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › refuses something that is not JSON as an answer | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › refuses a refusal as an answer | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › refuses a failure of its own as an answer | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › reports 503 as an outage, and silence as a timeout after the wait | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › reports an answer that starts and never finishes as a timeout, not as an answer | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › reports a service that cannot be reached as an outage | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › does not follow an answer that sends the request elsewhere | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the fraud check › asks at the service’s address whether or not it ends in a slash | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › hands on the income, the obligations and the account, and nothing else, labelled simulated | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › hands on a customer with no account as one with none | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with an income of nothing | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with a negative income | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with an income with a fraction of a centavo | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with an income written as text | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with an income too large to hold exactly | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with no income | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with obligations with a fraction | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with negative obligations | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with another customer than was asked about | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with an account with no reference | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with an account whose reference is not printable | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses a profile with an account that is text | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › refuses "no such customer" and something that is not JSON as answers | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › reports 503 as an outage, and silence as a timeout | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › keeps a reference from changing the address it asks at | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › hands on the account, the months and the average as given, labelled by lending as simulated, and nothing else | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › hands on fewer months than were asked for, and none, as they are | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with another customer than was asked about | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with other months than were asked for | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with more months covered than were asked for | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with a negative number of months covered | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with months covered with a fraction | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with months covered written as text | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with no months covered | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with a negative average | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with an average with a fraction of a centavo | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with an average written as text | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with an average too large to hold exactly | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with no average | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with an average of nothing over months that are covered | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with an average over no months | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with no account | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses an analysis with an account whose reference is not printable | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › refuses "no such customer" and something that is not JSON as answers | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › reports 503 as an outage, and silence as a timeout | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | the adapters to the outside services › the customer profile service › the analysis of a customer’s statements › keeps a reference from changing the address it asks at | `apps/api/src/simulators/outside-adapters.spec.ts` |
| PASS | policy v2 › approves Maria Santos as v1 does, and lists the two new rules as not triggered | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | policy v2 › lists its rules in order: the four knockouts, then the six triggers | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | policy v2 › is pure: the same inputs give the same result, and the inputs are not changed | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | policy v2 › refuses to decide without the fraud check and the income on file among its inputs | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud flag refers › a flagged applicant who would be approved is referred, with the score, the terms and one code | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud flag refers › a flag never declines, and puts no cap on the recommended amount | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud flag refers › a flag neither softens nor hardens a knockout: Ramon Cruz is declined for sanctions alone | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud flag refers › a flag does not change a decline on score | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › a declared income equal to the income on file: mismatch 7800000 | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › a declared income lower than the income on file: mismatch 7000000 | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › a declared income one centavo above it: mismatch 7800001 | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › a declared income exactly 10% above it: mismatch 8580000 | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › a declared income one centavo more than 10% above it: mismatch 8580001 | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › a declared income twice the income on file: mismatch 15600000 | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › states both incomes on the rule, and keeps the score and the terms | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › is decided on whole centavos, with no rounding at the line | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a declared income well above the income on file refers › a mismatch does not change a decline on score | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud check or a profile service that does not answer refers › no fraud answer: referred without a score, with that code alone, and the record is incomplete | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud check or a profile service that does not answer refers › no income on file: referred the same way, with its own code | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud check or a profile service that does not answer refers › claims nothing else: every trigger is not evaluated | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud check or a profile service that does not answer refers › a knockout still declines while a service is silent, with its own code alone | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud check or a profile service that does not answer refers › every service down at once: four codes, in order, and no score | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | a fraud check or a profile service that does not answer refers › never approves and never declines for a missing answer alone, whatever else is true | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | reason codes of version 2 › adds four codes, each with its sentence | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | reason codes of version 2 › keeps every code and sentence of version 1, which is itself unchanged | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | reason codes of version 2 › lists them in order: knockouts, the score, services that did not answer, triggers, the band | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | reason codes of version 2 › every trigger at once: six codes in that order | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | with nothing for its two rules to find, v2 decides exactly as v1 does › has every number of v1, equal, and one number of its own | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | with nothing for its two rules to find, v2 decides exactly as v1 does › over 73920 combinations, on v1's lines and to each side of them | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |
| PASS | with nothing for its two rules to find, v2 decides exactly as v1 does › and over 5,184 more, with other tenors, other incomes and amounts around the thin-file cap | `apps/api/src/decisioning/policy/policy-v2.spec.ts` |

### Console unit

| Result | Test | File |
|---|---|---|
| PASS | prototype-look.css › has one block at its top level, scoped to the look | `apps/backoffice/src/app/prototype-look.test.ts` |
| PASS | prototype-look.css › has nothing outside that block: no import, no font, no stray rule | `apps/backoffice/src/app/prototype-look.test.ts` |
| PASS | prototype-look.css › closes every block it opens | `apps/backoffice/src/app/prototype-look.test.ts` |
| PASS | prototype-look.css › asks no other site for anything: every url is a picture written into the file | `apps/backoffice/src/app/prototype-look.test.ts` |
| PASS | prototype-look.css › never reaches up to the document's root | `apps/backoffice/src/app/prototype-look.test.ts` |
| PASS | globals.css › imports the look, and type that is installed with the console | `apps/backoffice/src/app/prototype-look.test.ts` |
| PASS | ApplicationForm, new application › starts with what is on file for the applicant | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › states the product's limits beside the amount and the tenor | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › points out a malformed amount at its field and sends nothing | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › sends a well-formed form to the action exactly as typed | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › sends the form in a browser, which ignores a submit asked for while it is still dispatching one | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › sends the form once when the button is pressed twice in quick succession | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › lets a corrected form through after a first attempt was held back | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › shows what the server refused at its field, and keeps what was typed | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, new application › drops the server's message for a field once the officer changes it | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, a draft › shows the draft as stored | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, a draft › tells the action which button was pressed | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | ApplicationForm, a draft › holds back Submit application, too, when a value is malformed | `apps/backoffice/src/components/application-form.test.tsx` |
| PASS | the applications list › shows each application's channel in edition 2.0 | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | the applications list › has no channel column in edition 1.0, where an application carries none | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | an application's page › says an application from the app was sent by it on the customer's behalf | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | an application's page › says a staff member's application was created by that staff member, in either edition | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | an application's page › puts the channels into words, and shows one it does not know as it is | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | an application's page › names the borrower's app in the case history as what it is, not as staff | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | an application's page › puts the status of edition 2.0 into words | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | an application's page › says on a narrow screen that the table scrolls sideways, so that no column is out of sight unknown | `apps/backoffice/src/components/applications-table.test.tsx` |
| PASS | BookingCard › draws nothing for an application that has no booking and nothing to say about one | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › offers a loan operations user Submit for booking on an approved application | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › tells a supervisor that an approved application is waiting to be submitted, and offers nothing | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › tells the loan operations user that a pending booking is waiting for a supervisor, and offers nothing | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › offers a supervisor Check and book on a pending booking | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › tells the maker of a booking that someone else has to check it, and offers no Check | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › shows a booked loan: the reference, interest, 24 instalments of ₱8,050.00, the disbursement, each marked Simulated | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › names the terms as what was booked once the loan is booked, and as what is to be booked before | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › in edition 2.0 the disbursement reads where the funds went, marked Simulated; in edition 1.0 it has no such line | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › shows all 36 instalments of a loan whose last one differs, and says why | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › shows a failed booking: Booking failed, which service did not answer, that retrying is safe, marked Simulated, and Retry | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › shows, on a loan booked by a retry, the failure as an earlier attempt and not as the state of the booking | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › does not promise that a retry helps when a service’s answer did not agree | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingCard › shows a loan officer or an approver the loan and no action | `apps/backoffice/src/components/booking-card.test.tsx` |
| PASS | BookingsBoardView › counts and lists a signed application as ready to book, with its checklist and Submit for booking beside it | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › offers the maker of a booking no act, and says someone else has to check it | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › offers a supervisor Check and book on the same booking | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › offers nothing the API did not allow, whatever the status | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › shows a line that is not met as not met, in words | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › says there is nothing to book, and that no application is ready, for an empty list | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › lists every row once, in groups, each row with its link by reference | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › names the page and filters the rows in a view, and keeps the view when a checklist is chosen | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › says a view is empty in the view's own words | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoardView › is headed Bookings, and shows the whole list, for a view it does not know | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoard › reads the application that is ready to book, as the signed-in user, and shows what came back | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoard › reads the application chosen in the address | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoard › asks the API for nothing when no application is ready, waiting or chosen | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoard › does not read an application the view leaves out, even when the address names it | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | BookingsBoard › says so when the API does not return the application, and offers no act | `apps/backoffice/src/components/bookings-board.test.tsx` |
| PASS | every console page › is found: the start page, the applications pages and the simulation page | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/[id]/booking/[act]/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/[id]/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/[id]/recommend/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/[id]/review/[act]/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/[id]/statements/request/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/[id]/submit/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/new/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › applications/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › approvals/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › bookings/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | every console page › simulation/page.tsx serves its content inside ConsolePage | `apps/backoffice/src/components/console-page.test.ts` |
| PASS | ConsoleShell › draws the prototype's frame when the API states edition 2.0 | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | ConsoleShell › draws the frame of edition 1.0 when the API states edition 1.0 | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | ConsoleShell › draws the frame of edition 1.0 when the API's answer states no edition | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | ConsoleShell › draws the frame of edition 1.0 when the API does not answer | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | ConsoleShell › draws the frame of edition 1.0 for an edition it does not know | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | ClassicShell › is the header with the name, the simulated mark, the links and the user, and nothing of the look | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › carries the look, and has the navigation in a sidebar and the page beside it | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › has the marks, the user's name and role, and one way out, in the page's header | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › repeats the user's name in the sidebar for the eye only | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › offers the role's links in groups, and marks the page being shown | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › marks a view as the page being shown when the address names it | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › counts the rows of a view beside its link, as the link's description and not its name | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › asks only for the list of the signed-in role | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › asks for no list for an approver, whose sidebar counts nothing | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › still draws the frame, with no counts, when the API refuses the list | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › still draws the frame, with no counts, when the list cannot be read at all | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | PrototypeShell › lets a redirect to sign-in through: a session that has ended is not swallowed | `apps/backoffice/src/components/console-shell.test.tsx` |
| PASS | DecisionPanel, for a decision made under policy v2 › an income mismatch: referred, the code with its sentence, the rule triggered with both incomes, the fraud flag not triggered, and policy v2 | `apps/backoffice/src/components/decision-panel-v2.test.tsx` |
| PASS | DecisionPanel, for a decision made under policy v2 › a fraud check that did not answer: the code with its sentence, no score, and both new rules not evaluated | `apps/backoffice/src/components/decision-panel-v2.test.tsx` |
| PASS | DecisionPanel › shows Maria Santos's approval: the outcome, 742, grade A, policy v1, Simulated and the make-up of the score | `apps/backoffice/src/components/decision-panel.test.tsx` |
| PASS | DecisionPanel › lists every rule with what it looked at and its result | `apps/backoffice/src/components/decision-panel.test.tsx` |
| PASS | DecisionPanel › shows Joel Reyes's referral: 612, grade C, both reasons and the recommended terms | `apps/backoffice/src/components/decision-panel.test.tsx` |
| PASS | DecisionPanel › shows Ramon Cruz's decline: the reason, and that no score was calculated | `apps/backoffice/src/components/decision-panel.test.tsx` |
| PASS | DecisionPanel › says which service did not answer for a decision made without one | `apps/backoffice/src/components/decision-panel.test.tsx` |
| PASS | DecisionPanel › offers to replay the decision, at the address the page gives it | `apps/backoffice/src/components/decision-panel.test.tsx` |
| PASS | CaseHistory › lists the two entries by Paolo Tan, loan officer, then the decision by System, marked Simulated, each with its time in the Philippines | `apps/backoffice/src/components/decision-panel.test.tsx` |
| PASS | live updates are for edition 2.0 › are switched on when the API says it is edition 2.0 | `apps/backoffice/src/components/live-updates-for-staff.test.tsx` |
| PASS | live updates are for edition 2.0 › are not rendered at all in edition 1.0 | `apps/backoffice/src/components/live-updates-for-staff.test.tsx` |
| PASS | live updates are for edition 2.0 › are not rendered at all in an API that states no edition | `apps/backoffice/src/components/live-updates-for-staff.test.tsx` |
| PASS | live updates are for edition 2.0 › are not rendered at all in an API that cannot be reached | `apps/backoffice/src/components/live-updates-for-staff.test.tsx` |
| PASS | live updates are for edition 2.0 › ask who is signed in first, so that nobody without a session listens | `apps/backoffice/src/components/live-updates-for-staff.test.tsx` |
| PASS | live updates are for edition 2.0 › the console never claims an edition the API did not state | `apps/backoffice/src/components/live-updates-for-staff.test.tsx` |
| PASS | live updates in the console › opens one stream, at the console's own address, and draws nothing | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › reads the page again when lending says something changed, and not before | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › asks nothing on a timer: an hour with no change reads nothing | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a burst of changes is followed by one reading | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a ping changes nothing | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › reads /applications again too | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › reads /approvals again too | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › reads /applications/a7a3e776-f516-411b-afbb-c3db348cadc2 again too | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a form is not refreshed under its user: /applications/new is left alone | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a form is not refreshed under its user: /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/recommend is left alone | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a form is not refreshed under its user: /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/booking/check is left alone | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a form is not refreshed under its user: /simulation is left alone | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › an application's page that shows a form being filled in is left alone, and read again once the form is gone | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a reading put off for a form is owed: it is made when the stream next says it is there and the form is gone, once | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › nothing is owed to a page the user has since left: the next page was read when it was opened | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › goes by the page the user is on when the change arrives, not the one it started on | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a stream that ended is opened again by the browser, and the page is read once, in case something was missed | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › a stream that could not be opened is tried again, one at a time, waiting longer each time | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | live updates in the console › closes its stream and reads nothing more once it is gone | `apps/backoffice/src/components/live-updates.test.tsx` |
| PASS | Counts › shows each figure under its name, with what it is a count of | `apps/backoffice/src/components/look-parts.test.tsx` |
| PASS | Stages › draws the seven stages, the present one marked as the current step | `apps/backoffice/src/components/look-parts.test.tsx` |
| PASS | Stages › says in words where a declined application stopped: colour is not the only sign | `apps/backoffice/src/components/look-parts.test.tsx` |
| PASS | Stages › draws nothing when there are no stages | `apps/backoffice/src/components/look-parts.test.tsx` |
| PASS | OfferCard › an offer awaiting the borrower: its terms and cost, her account, the agreement sent for signature, and two lines met, two waiting for her | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | OfferCard › says the application is waiting for the borrower to accept and sign | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | OfferCard › a signed offer: accepted, the agreement signed with its reference, and four lines met | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | OfferCard › Joel Reyes's offer names the last instalment that differs | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | OfferCard › with no offer: says why, lists no documents, and offers to prepare one only when the API says the user may | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | OfferCard › renders nothing in edition 1.0, where an application carries no offer part, and nothing before approval | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | BookingCard, in edition 2.0 › offers Submit for booking for a ready application, and not for one whose offer awaits the borrower | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | BookingCard, in edition 2.0 › tells the supervisor a ready application is waiting for a loan operations user | `apps/backoffice/src/components/offer-card.test.tsx` |
| PASS | RecommendForm › starts from the system's recommended terms, as an approval, with no reason chosen | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | RecommendForm › sends a counter-offer with its reason and rationale to the action, as typed | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | RecommendForm › points out a malformed amount at its field and sends nothing | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | RecommendForm › hides the terms for a decline, and still sends the form | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | RecommendForm › shows the server's explanation of an override without a reason, beside what was typed | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | RecommendForm › drops the server's earlier word once the browser itself finds a fault: the field says what is wrong, and the request is not sent | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | RecommendForm › stops a recommendation of nothing in the browser: an amount of 0 and a tenor of 0 are said in words, and nothing is sent | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | RecommendForm › offers the way back to the application | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ApproverActForm › approves with one button and no fields | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ApproverActForm › escalates with one button and no fields | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ApproverActForm › does not send a decline with no reason and no note, and says what is missing | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ApproverActForm › sends a decline once it has a reason and a note | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ApproverActForm › needs a note to return, and asks for no reason | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › draws nothing when there is nothing to show and nothing to do | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › offers a loan officer Recommend on a referral | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › shows the recommendation: the terms, that it is a counter-offer and an override, the reason and the rationale | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › offers an approver within authority the three acts, with the amount against the limit | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › tells an approver the amount is above his authority, and offers Escalate and Return only | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › offers only Return once the case is escalated | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › tells the maker of the recommendation why nothing is offered | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › shows the approved terms, and who escalated and who approved | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › shows the approved terms of an automatic approval, which has no recommendation | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ReviewCard › says which recommendation this is when a case has been returned and recommended again | `apps/backoffice/src/components/review-forms.test.tsx` |
| PASS | ShellFrame › starts with the sidebar closed, and says so to a screen reader | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › opens the sidebar from the button, and closes it from the same button | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › closes the sidebar when a link in it is followed | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › leaves the sidebar open when something in it that is not a link is pressed | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › closes the sidebar when the page behind it is pressed | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › closes the sidebar on Escape, and gives the button back the focus | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › does nothing on Escape when the sidebar is closed | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › closes the sidebar when the address changes for any other reason | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | ShellFrame › carries the look, and keeps the top bar as the page's header | `apps/backoffice/src/components/shell-frame.test.tsx` |
| PASS | SignedInOnly › hands the page back once the API has accepted the session | `apps/backoffice/src/components/signed-in-only.test.ts` |
| PASS | SignedInOnly › hands nothing back when the session is not accepted | `apps/backoffice/src/components/signed-in-only.test.ts` |
| PASS | SignedInOnly › does not hand the page back before the API has answered | `apps/backoffice/src/components/signed-in-only.test.ts` |
| PASS | StatementsCard › draws nothing in edition 1.0, where an application carries no statements part | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › draws nothing when none were asked for and this user may not ask | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › offers a loan officer the request, as a link to the page where it is confirmed | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › shows a request that waits for the borrower, and offers nothing | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › shows the analysis as the API returned it, marked as simulated | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › offers nothing the API did not: no request beside a request already made | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › does not say an analysis can be run again to a user the API says may not: the case has left review | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › says an analysis is not available, and offers to run it again to a user the API says may | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementsCard › does not offer to run it again to a user the API says may not | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementAnalysis › draws nothing for statements that are not yet analysed | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | StatementAnalysis › says in words, and not by colour alone, that an income was not confirmed | `apps/backoffice/src/components/statements-card.test.tsx` |
| PASS | getSystemStatus › returns the API's health when the API answers | `apps/backoffice/src/lib/api.test.ts` |
| PASS | getSystemStatus › calls the health endpoint of the configured API, ignoring a trailing slash | `apps/backoffice/src/lib/api.test.ts` |
| PASS | getSystemStatus › reports the API as unreachable when the request fails | `apps/backoffice/src/lib/api.test.ts` |
| PASS | getSystemStatus › shows the reason the API gives in its problem document | `apps/backoffice/src/lib/api.test.ts` |
| PASS | getSystemStatus › falls back to the status code when the error body is not a problem document | `apps/backoffice/src/lib/api.test.ts` |
| PASS | getSystemStatus › fails loudly, naming the variable, when the API address is not configured | `apps/backoffice/src/lib/api.test.ts` |
| PASS | applicationFormSchema › turns what was typed into centavos, months and ticks | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › reads an empty field as not entered, which a draft allows | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › reads obligations of 0 as zero, not as not entered | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › says plainly, at the field, that an income of "0" is not an income, and never in the API's field names | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › says plainly, at the field, that an income of "0.00" is not an income, and never in the API's field names | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › says plainly, at the field, that an income of " 0 " is not an income, and never in the API's field names | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › still lets an income be left empty in a draft, and takes one centavo as an income | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › says to enter an amount in pesos when the amount is not one | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › refuses a tenor of "24.5" | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › refuses a tenor of "two years" | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › refuses a tenor of "-6" | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › refuses a tenor of "1e2" | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › refuses a tenor of "12345" | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › reports every malformed field at once | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | applicationFormSchema › does not judge the lending rules: an amount of one peso is well formed | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | the form's starting values › fills in what is on file when an applicant is chosen | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | the form's starting values › shows obligations of zero on file as 0.00, not as empty | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | the form's starting values › shows a draft exactly as stored, empty where nothing was entered | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | the form's starting values › gives values that read back as what is stored | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | formInputFromFormData › reads text fields as typed and a ticked box as ticked | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | formInputFromFormData › ignores a file sent where text was expected | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | toApiValues › names the fields as the API does, with null for not entered | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › puts each message at the form field it concerns | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › keeps a message about something the form has no field for | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › copes with a refusal that names no fields | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for /problems/outside-product-limits | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for /problems/validation-failed | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for /problems/application-incomplete | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for /problems/wrong-state | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for /problems/not-found | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for /problems/not-permitted | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for /problems/rate-limited | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › says the right thing for about:blank | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › stateAfterFailure › turns a refusal into messages and keeps what was typed | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › stateAfterFailure › counts each answer, so the form is rebuilt each time | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › stateAfterFailure › says the service did not answer when it could not be reached | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › stateAfterFailure › throws on anything it cannot explain, such as the redirect to sign-in | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | refusals from the API › tells an unreachable API from a refusal | `apps/backoffice/src/lib/application-form.test.ts` |
| PASS | statusLabel › shows DRAFT as Draft | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows SUBMITTED as Submitted, not yet decided | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows AUTO_APPROVED as Approved automatically | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows REFERRED as Referred for review | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows DECLINED as Declined | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows RECOMMENDED as Recommended, awaiting approval | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows ESCALATED as Escalated to a higher authority | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows APPROVED as Approved | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows BOOKING_PENDING_CHECK as Awaiting booking check | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows BOOKING_FAILED as Booking failed | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows BOOKED as Booked | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows STATEMENTS_REQUESTED as Bank statements requested | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | statusLabel › shows a status it does not know yet as it is, not as nothing | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a draft both saving and submitting | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a SUBMITTED application neither | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a AUTO_APPROVED application neither | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a REFERRED application neither | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a DECLINED application neither | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a RECOMMENDED application neither | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a ESCALATED application neither | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers a APPROVED application neither | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | applicationActions › offers nothing for a status it does not know | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | amounts and tenors not yet entered › shows a dash for an empty amount and pesos for an entered one | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | amounts and tenors not yet entered › shows a dash for an empty tenor and months for an entered one | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | describeHistoryEntry › gives the name, the role as staff read it, the summary and Philippine time | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | describeHistoryEntry › shows a decision as the system's: the name System, no role, marked simulated | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | describeHistoryEntry › does not mark an entry simulated unless the API says so | `apps/backoffice/src/lib/applications.test.ts` |
| PASS | the booking acts › are submit, check and retry, each with its route in the API | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | the booking acts › does not take "approve" from an address for an act | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | the booking acts › does not take "" from an address for an act | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | the booking acts › does not take "booking" from an address for an act | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | the booking acts › does not take "check/../retry" from an address for an act | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | the booking acts › does not take "CHECK" from an address for an act | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | the booking acts › says what each act will do, before it does | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | the booking acts › offers a link for each act the API allows, and for no other | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › tells the maker of a booking that someone else has to check it | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says an approved application is waiting to be submitted, to a user who cannot submit it | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says a pending booking is waiting for a supervisor, to a user who cannot check it | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says a failed booking can be retried by loan operations, to a user who cannot retry it | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says nothing is awaited for an application that is BOOKED | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says nothing is awaited for an application that is DRAFT | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says nothing is awaited for an application that is REFERRED | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says nothing is awaited for an application that is RECOMMENDED | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | what a user is told when the next step is not theirs › says nothing is awaited for an application that is DECLINED | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBooking › says what is to be booked, who prepared it, and that it is not yet checked | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBooking › says who checked it, and counts its attempts | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBooking › writes terms as an amount, a tenor and a monthly rate | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeFailure › says core banking did not answer, and that retrying is safe because the same request is sent again | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeFailure › says the disbursement service did not answer | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeFailure › says core banking’s answer did not agree, that no funds were requested, and that a retry cannot succeed until it is corrected | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeFailure › says the same of the disbursement service, without saying that no funds were requested | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeFailure › never says that a service whose answer did not agree did not answer | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeFailure › is marked simulated only when the service that failed was a simulated one | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeFailure › puts the failure of a booked loan as an earlier attempt | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeLoan › shows Maria Santos’s loan: the reference, interest of ₱43,200.00 and 24 instalments of ₱8,050.00 | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeLoan › shows all 36 of Joel Reyes’s instalments, marks the last, and says why it differs | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeLoan › shows the figures the API returned and adds none up itself | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeLoan › is not marked simulated when the provider was not | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeLoan › shows a single instalment without calling it different | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeDisbursement › shows what was released, by whom, and marks it simulated | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeDisbursement, in edition 2.0 › says which account the funds were released to, by its last four characters | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeDisbursement, in edition 2.0 › a release of edition 1.0 has no such line | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says an act could not be taken because the application has changed | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › gives the reason the API states now: the caller’s own booking | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says when too many requests were made, and to try again, not that the application changed | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says when the lending service failed, and that a check or a retry can be made again safely | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says when it is not known whether the act was taken | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says nothing for "done": an address cannot claim that an act worked, or name a reason | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says nothing for "booked": an address cannot claim that an act worked, or name a reason | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says nothing for "1": an address cannot claim that an act worked, or name a reason | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says nothing for "": an address cannot claim that an act worked, or name a reason | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says nothing for undefined: an address cannot claim that an act worked, or name a reason | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › says nothing for "own-booking": an address cannot claim that an act worked, or name a reason | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | bookingNotice › tells a refusal from a failure by the status the API answered with | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBookingItem › shows an approved application’s terms, and that it is not yet submitted for booking | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBookingItem › says who submitted a booking that awaits its check | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBookingItem › says what failed, and that it can be retried | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBookingItem › says who submitted and who checked a booked loan, not that it failed once | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | describeBookingItem › shows a dash where there are no approved terms | `apps/backoffice/src/lib/bookings.test.ts` |
| PASS | statusTone › gives AUTO_APPROVED the tone good | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives APPROVED the tone good | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives BOOKED the tone good | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives REFERRED the tone waiting | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives STATEMENTS_REQUESTED the tone waiting | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives RECOMMENDED the tone waiting | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives ESCALATED the tone waiting | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives READY_FOR_BOOKING the tone moving | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives BOOKING_PENDING_CHECK the tone moving | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives DECLINED the tone bad | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives BOOKING_FAILED the tone bad | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives DRAFT the tone plain | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives SUBMITTED the tone plain | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › has a tone for every status an application can have | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives the status "ON_HOLD" the plain tone | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives the status "" the plain tone | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives the status "toString" the plain tone | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives the status "constructor" the plain tone | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | statusTone › gives the status "__proto__" the plain tone | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › has seven stages, in the order an application moves through them | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts SUBMITTED at Decision, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts REFERRED at Review, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts STATEMENTS_REQUESTED at Review, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts RECOMMENDED at Approval, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts ESCALATED at Approval, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts AUTO_APPROVED at Offer, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts APPROVED at Offer, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts READY_FOR_BOOKING at Booking, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts BOOKING_PENDING_CHECK at Booking, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › puts BOOKED at Released, with what is before it passed and what is after it ahead | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › stops an application the policy declined at Decision | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › stops an application an approver declined at Approval | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › stops a declined application with no decision on record at Approval, and passes nothing later | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › marks Booking as stopped when the booking failed | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › has no stages for the status "ON_HOLD" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › has no stages for the status "" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › has no stages for the status "toString" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › has no stages for the status "constructor" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › has no stages for a draft: the page says so only once it is submitted | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | stagesFor › never marks two stages as the present one | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | initials › of "Maria Santos" are "MS" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | initials › of "Marco Bautista" are "MB" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | initials › of "Ana Maria De La Cruz" are "AC" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | initials › of "Cher" are "C" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | initials › of "  ella   reyes " are "ER" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | initials › of "" are "" | `apps/backoffice/src/lib/console-look.test.ts` |
| PASS | outcomeLabel › shows APPROVE as Approved automatically | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | outcomeLabel › shows REFER as Referred for review | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | outcomeLabel › shows DECLINE as Declined | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | outcomeLabel › shows an outcome it does not know as it is, not as nothing | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › shows 120 basis points as 1.20% a month | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › shows 140 basis points as 1.40% a month | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › shows 160 basis points as 1.60% a month | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › shows 5 basis points as 0.05% a month | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › shows 1000 basis points as 10.00% a month | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › shows 0 basis points as 0.00% a month | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › refuses 1.5: a rate is a whole number of basis points | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › refuses -1: a rate is a whole number of basis points | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | monthlyRateText › refuses NaN: a rate is a whole number of basis points | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | describeDecision › describes Maria Santos's approval: 742, grade A, policy v1, simulated, and the make-up of the score | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | describeDecision › describes Joel Reyes's referral: 612, grade C, both reasons, and ₱100,000.00 over 36 months | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | describeDecision › describes Ramon Cruz's decline: the reason, and that no score was calculated | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | describeDecision › shows a point taken away with its minus sign | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | describeDecision › says which service did not answer for a decision made without one | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | missingServices and answeringProviders › names nothing when both services answered, and both providers by name | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | missingServices and answeringProviders › explains a bureau that did not answer with OUTAGE | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | missingServices and answeringProviders › explains a bureau that did not answer with TIMEOUT | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | missingServices and answeringProviders › explains a bureau that did not answer with ERROR | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | missingServices and answeringProviders › explains a bureau that did not answer with SOMETHING_NEW | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | missingServices and answeringProviders › names both services, the bureau first, when neither answered | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runDecisionOffer › offers nothing when the API says the decision may not be run | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runDecisionOffer › offers to run a decision that did not run, and says it did not | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runDecisionOffer › offers to run again a decision made without a service | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runDecisionOffer › never offers on its own judgement: a count alone is not enough | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runNotice › has no way to say a run worked: an address must not be able to claim it | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runNotice › says the decision cannot be run again, and that the page shows the one it has | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runNotice › does not claim to know what happened after failed | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runNotice › does not claim to know what happened after unreachable | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runNotice › says nothing for undefined | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runNotice › says nothing for "" | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | runNotice › says nothing for "anything-else" | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | replayNotice › says the replay matches the stored decision | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | replayNotice › says so plainly when a replay does not match, with both results | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | replayNotice › says the record was not found | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | replayNotice › says the service did not answer, and does not claim a result | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | scoreText › gives the score and grade, or says there is none | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | a decision of edition 2.0 names the two services it also asked › a decision of edition 1.0 reads as it always did | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | a decision of edition 2.0 names the two services it also asked › one of edition 2.0 names the fraud check and the customer profile service too | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | a decision of edition 2.0 names the two services it also asked › and says which of them did not answer | `apps/backoffice/src/lib/decisions.test.ts` |
| PASS | the edition mark in the header › reads 'Edition 2.0' in an edition 2.0 system | `apps/backoffice/src/lib/edition.test.ts` |
| PASS | the edition mark in the header › is absent in an edition 1.0 system | `apps/backoffice/src/lib/edition.test.ts` |
| PASS | the edition mark in the header › is absent when the API does not state an edition, or cannot be reached | `apps/backoffice/src/lib/edition.test.ts` |
| PASS | formatCentavos › formats whole pesos with two decimals and thousands separators | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatCentavos › keeps every centavo | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatCentavos › formats negative amounts with a leading minus sign | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatCentavos › refuses an amount that is not a whole number of centavos | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDateTime › shows Philippine time for a UTC timestamp | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDateTime › refuses a value that is not a timestamp | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › writes a calendar date as a day, a month and a year | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › reads the date as its three numbers: no time zone can make it the day before | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › refuses "2027-02-30", which is not a calendar date | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › refuses "2027-13-01", which is not a calendar date | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › refuses "1 January 2027", which is not a calendar date | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › refuses "2027-1-1", which is not a calendar date | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › refuses "", which is not a calendar date | `apps/backoffice/src/lib/format.test.ts` |
| PASS | formatDate › refuses "2027-01-01T00:00:00Z", which is not a calendar date | `apps/backoffice/src/lib/format.test.ts` |
| PASS | loadForPage › hands the page what the API returned | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | loadForPage › tells the page its role may not see this, and gives it no data | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | loadForPage › tells the page there is no such thing for a 404 | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | loadForPage › tells the page there is no such thing for a 400 | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | loadForPage › passes a rate limit on, and does not call it a role problem | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | loadForPage › passes a server failure on, and does not call it a role problem | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | loadForPage › passes an unreachable API on, and does not call it a role problem | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | loadForPage › passes the redirect to sign-in on, and does not call it a role problem | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | what the pages read › asks the API as the signed-in user | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | what the pages read › asks for an application by its id | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › builds the path for an id the API could have issued | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers ".." as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers "." as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers "../auth/me" as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers "..%2Fauth%2Fme" as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers "not-an-id" as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers "" as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers "a7a3e776-f516-411b-afbb-c3db348cadc2/submit" as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers "a7a3e776-f516-411b-afbb-c3db348cadc2?x=1" as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › answers " a7a3e776-f516-411b-afbb-c3db348cadc2" as not found, and builds no path from it | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | applicationApiPath › means an address that is not an id never reaches the API | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | listDecisions › asks for the records of the application | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | listDecisions › builds no path from an address that is not an id | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › asks the API to replay the record, and hands the page its answer | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › answers "55555555-5555-4555-8555-555555555555" as not found without asking the API: it is not one of this application's records | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › answers "not-an-id" as not found without asking the API: it is not one of this application's records | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › answers ".." as not found without asking the API: it is not one of this application's records | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › answers "11111111-1111-4111-8111-111111111111/../../auth/me" as not found without asking the API: it is not one of this application's records | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › answers "" as not found without asking the API: it is not one of this application's records | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › says not found when the API no longer has the record | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › says the replay could not be made when the API does not answer | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › passes a refusal for the role on | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › passes a server failure on | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | replayForPage › passes the redirect to sign-in on | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | the simulation settings › are read from the API as the signed-in user | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | the simulation settings › reach the notice as they are | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | the simulation settings › leave the page without a notice, and standing, after a refusal | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | the simulation settings › leave the page without a notice, and standing, after a server failure | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | the simulation settings › leave the page without a notice, and standing, after an unreachable API | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | the simulation settings › do not swallow the redirect to sign-in | `apps/backoffice/src/lib/lending.test.ts` |
| PASS | views of a list › Bookings, view { queue: [Object], …(3) } (queue): the rows of its statuses and no other | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › Bookings, view { queue: [Object], …(3) } (signing): the rows of its statuses and no other | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › Bookings, view { queue: [Object], …(3) } (released): the rows of its statuses and no other | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › Bookings, view { queue: [Object], …(3) } (exceptions): the rows of its statuses and no other | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › Applications, view { queue: [Object] } (queue): the rows of its statuses and no other | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › has the views the sidebar links to, and no other | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › shows an application awaiting signature under Documents and signing, and nothing under Booking exceptions | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › shows the whole list for the view "everything" | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › shows the whole list for the view "" | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › shows the whole list for the view "toString" | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › shows the whole list for the view "constructor" | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › shows the whole list for the view "__proto__" | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › shows the whole list when the address names no view | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › never drops a row whose status it does not know from the whole list | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | views of a list › counts the rows of a view beside its link | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › counts an applications list of six | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › leaves an application that waits for statements out of the work queue and counts it under no heading, as a draft and a declined one are | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › counts an escalated application as awaiting approval, and every status on the way to a booked loan as approved | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › counts an approvals list of three | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › says, in a view, that the counts are of the whole list and not of the rows drawn | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › counts the bookings list by where each booking stands | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › gives whole numbers of rows, whatever the rows hold | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the counts above a list › counts nothing in an empty list | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the groups of the Bookings page › lists every row in its group, in the order of the page | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the groups of the Bookings page › draws the first two groups even when empty, and the others only with rows | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the groups of the Bookings page › draws both first groups, empty, for an empty list | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the groups of the Bookings page › draws, in a view, only the groups that view can hold | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the application the checklist panel shows › is the one chosen in the address | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the application the checklist panel shows › is otherwise the first ready to book | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the application the checklist panel shows › is otherwise the first waiting for its check | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the application the checklist panel shows › is the first ready to book when the one chosen is not among the rows shown | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | the application the checklist panel shows › is none when nothing is ready or waiting and none is chosen | `apps/backoffice/src/lib/list-views.test.ts` |
| PASS | which pages read their data again when lending changes › /applications does: a list, or an application's own page | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /approvals does: a list, or an application's own page | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /bookings does: a list, or an application's own page | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2 does: a list, or an application's own page | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/new does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/submit does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/recommend does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/review/approve does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/review/decline does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/booking/submit does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/booking/check does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/booking/retry does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /simulation does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /sign-in does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › / does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/not-an-id does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /applications/a7a3e776-f516-411b-afbb-c3db348cadc2/ does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › /bookings/a7a3e776-f516-411b-afbb-c3db348cadc2 does not: somebody's work in progress, or nothing to follow | `apps/backoffice/src/lib/live.test.ts` |
| PASS | which pages read their data again when lending changes › the stream is asked for at the console's own address | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a text field in a form counts | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a number field in a form counts | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a tick box in a form counts | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a text area in a form counts | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a list to pick from in a form counts | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › no form at all does not | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a form that is only a button does not | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a form with nothing but what the page itself filled in does not | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a field outside any form does not | `apps/backoffice/src/lib/live.test.ts` |
| PASS | a form somebody may be filling in › a form in a part of the document that is not shown does not count | `apps/backoffice/src/lib/live.test.ts` |
| PASS | one reading for a burst of changes › a change is followed by one reading, a quarter of a second later | `apps/backoffice/src/lib/live.test.ts` |
| PASS | one reading for a burst of changes › five changes a moment apart are followed by one reading, after the last | `apps/backoffice/src/lib/live.test.ts` |
| PASS | one reading for a burst of changes › two changes far apart are each followed by a reading | `apps/backoffice/src/lib/live.test.ts` |
| PASS | one reading for a burst of changes › nothing is read once it is cancelled | `apps/backoffice/src/lib/live.test.ts` |
| PASS | trying again when the stream cannot be opened › waits a second, then longer, and never more than thirty | `apps/backoffice/src/lib/live.test.ts` |
| PASS | navigationFor › offers a loan officer the applications, then Simulation | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › offers an approver the approvals, then Simulation, and not the applications | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › offers LOAN_OPS the bookings, then Simulation, and neither the applications nor the approvals | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › offers LOAN_OPS_SUPERVISOR the bookings, then Simulation, and neither the applications nor the approvals | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › does not offer LOAN_OFFICER the bookings | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › does not offer APPROVER the bookings | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › gives every role some work of its own | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › does not offer a loan officer the approvals | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › does not offer APPROVER the applications | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › does not offer LOAN_OPS the applications | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › does not offer LOAN_OPS_SUPERVISOR the applications | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationFor › offers every role the simulation page | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | workFor › is a role's own work, without the demonstration controls | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers a loan officer the work queue, Applications, New application and Simulation | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers an approver Approvals and Simulation | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers LOAN_OPS the work queue, the four screens of closing and booking, and Simulation | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers LOAN_OPS_SUPERVISOR the work queue, the four screens of closing and booking, and Simulation | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers LOAN_OFFICER every link it has in edition 1.0, under the same name and address | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers APPROVER every link it has in edition 1.0, under the same name and address | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers LOAN_OPS every link it has in edition 1.0, under the same name and address | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers LOAN_OPS_SUPERVISOR every link it has in edition 1.0, under the same name and address | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › offers no role another role's list | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › leads only to pages this build has | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › names a view only where its page has that view | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | navigationGroups › puts Simulation last, under Demonstration, for every role | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | currentLink › is the list when the address names no view | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | currentLink › is the view when the address names one | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | currentLink › is the list for a view the sidebar has no link for | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | currentLink › is the role's list on an application's page and the pages of its acts | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | currentLink › is New application on the page that starts one | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | currentLink › is none on the start page | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | crumbsFor › gives a page's group, then its own name | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | crumbsFor › says a group named as its list once | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | crumbsFor › ends with Application on an application's page | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | crumbsFor › names the start page | `apps/backoffice/src/lib/navigation.test.ts` |
| PASS | an offer, in words › Maria Santos's: the terms, the cost in equal instalments, the account by its last four characters, and that it awaits her | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | an offer, in words › Joel Reyes's: a last instalment that differs is named | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | an offer, in words › once signed: accepted, with who signed, when, and the signature reference | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | a document, in words › sent for signature, with its envelope, and no file | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | a document, in words › signed, with when and under which signature | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | the checklist, in words › says how many lines are met, and whether the application can be booked | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | what an approved application is waiting for › the borrower, while the offer awaits her | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | what an approved application is waiting for › an offer, when none could be prepared: why, and that it can be prepared again | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | what an approved application is waiting for › nothing, once signed, before approval, or in edition 1.0 | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | what an approved application is waiting for › booking does not say an approved application waits for loan operations, in edition 2.0 | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | a request to prepare an offer that did not go through › is explained, and a request that went through says nothing | `apps/backoffice/src/lib/offers.test.ts` |
| PASS | parsePesos › reads "150,000" as 15000000 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "150000" as 15000000 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "150000.5" as 15000050 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "150,000.50" as 15000050 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "₱78,000.00" as 7800000 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "₱ 78,000" as 7800000 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "  20000  " as 2000000 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "0" as 0 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "0.05" as 5 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "19,999.99" as 1999999 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "500,000.01" as 50000001 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "1,234,567.89" as 123456789 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › reads "007" as 700 centavos | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "150k": letters | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "1,50": a comma that does not group thousands | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "1,5000": a group of four | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "0.999": three decimals | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "150000.": a point with nothing after it | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses ".50": no pesos before the point | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "-5": a negative amount | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "1 000": a space inside the number | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "1e5": an exponent | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "": nothing | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "₱": only the peso sign | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses "PHP 100": a currency code | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › is exact where floating point is not | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | parsePesos › refuses an amount with more digits than can be held exactly | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › shows 0 centavos as "0.00" | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › shows 5 centavos as "0.05" | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › shows 600000 centavos as "6,000.00" | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › shows 7800000 centavos as "78,000.00" | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › shows 3010000 centavos as "30,100.00" | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › shows 15000050 centavos as "150,000.50" | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › gives text that reads back as the same amount | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | pesosForInput › refuses a fraction of a centavo and a negative amount | `apps/backoffice/src/lib/pesos.test.ts` |
| PASS | toProblem › keeps a problem document as the API sent it | `apps/backoffice/src/lib/problems.test.ts` |
| PASS | toProblem › describes a response that is not a problem document by its status | `apps/backoffice/src/lib/problems.test.ts` |
| PASS | signInMessage › says the same thing for a wrong password and an unknown username | `apps/backoffice/src/lib/problems.test.ts` |
| PASS | signInMessage › explains a rate limit and an incomplete form | `apps/backoffice/src/lib/problems.test.ts` |
| PASS | signInMessage › never shows an unexpected problem's own text to the user | `apps/backoffice/src/lib/problems.test.ts` |
| PASS | recommendFormSchema › reads a counter-offer as typed: pesos into centavos, months into a number | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › needs an amount and a tenor for an approval, and says so at each field | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › says plainly that nothing is not a recommendation: an amount of 0 and a tenor of 0, each at its field | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › does not judge the lending rules: one centavo over one month is well formed, and the API's to refuse | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › needs neither for a decline, whatever is left in the fields | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › catches the amount "120k" | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › catches the amount "1,20" | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › catches the amount "-5" | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › catches a tenor that is not a whole number of months | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › does not itself ask for a reason: whether one is needed is the API's to say | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › holds a rationale that is given to 10 to 500 characters, not counting spaces around it | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormSchema › refuses an outcome that is neither approval nor decline | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormFor › starts from the system's recommended terms: 100,000.00 over 36 months for Joel Reyes | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | recommendFormFor › starts from the terms applied for when the system recommended none | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | toRecommendation › sends an approval with its terms, its reason and its rationale | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | toRecommendation › sends no terms with a decline, whatever was still typed in the fields | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | toRecommendation › leaves out a reason and a rationale that were not given, and never says whether it is an override | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | the approver's forms › need a reason and a note of at least 10 characters to decline | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | the approver's forms › need a note of 10 to 500 characters to return | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | the approver's forms › check nothing before an approval or an escalation, which carry nothing | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | textFields › reads what a browser posted as text, and a field that did not arrive as empty | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | a refusal from the API, back on the form › says a reason and a rationale are needed because this differs from the system's recommendation | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | a refusal from the API, back on the form › puts the API's message about the amount at the form's amount field | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | a refusal from the API, back on the form › has words for /problems/terms-not-allowed | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | a refusal from the API, back on the form › has words for /problems/validation-failed | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | a refusal from the API, back on the form › has words for /problems/rate-limited | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | a refusal from the API, back on the form › has words for /problems/something-new | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | a refusal from the API, back on the form › keeps on the form only a refusal of what was typed | `apps/backoffice/src/lib/review-form.test.ts` |
| PASS | terms in words › writes an amount and a tenor | `apps/backoffice/src/lib/review.test.ts` |
| PASS | terms in words › writes what a recommendation asks for | `apps/backoffice/src/lib/review.test.ts` |
| PASS | terms in words › writes approved terms with the price | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeRecommendation › describes a counter-offer that is an override, with its reason and rationale | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeRecommendation › marks nothing on a recommendation as applied for | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeRecommendation › calls a recommendation to decline an override and not a counter-offer | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeRecommendation › says who escalated it and who approved it, each with the time | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeRecommendation › says a recommendation was returned, with the approver's note | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeRecommendation › says a recommendation was declined, with the approver's reason and note | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewLinks › offers a loan officer Recommend, leading to the recommendation page | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewLinks › offers nothing when the API allows nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewLinks › offers an approver within authority Approve, Decline and Return, each on its own page | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewLinks › offers an approver above authority Escalate and Return, and not Approve or Decline | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewLinks › only ever offers what the API listed | `apps/backoffice/src/lib/review.test.ts` |
| PASS | what an approver is told about their authority › states the amount against the limit | `apps/backoffice/src/lib/review.test.ts` |
| PASS | what an approver is told about their authority › says the amount is above the limit, and what can still be done | `apps/backoffice/src/lib/review.test.ts` |
| PASS | what an approver is told about their authority › tells the maker of a recommendation that someone else has to act on it | `apps/backoffice/src/lib/review.test.ts` |
| PASS | what an approver is told about their authority › says nothing when nothing is blocked | `apps/backoffice/src/lib/review.test.ts` |
| PASS | the approver's acts › are approve, decline, return and escalate, and nothing else from an address | `apps/backoffice/src/lib/review.test.ts` |
| PASS | the approver's acts › each say what will happen before it does | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › says the action could not be taken because the application has changed, when nothing else stands in the way | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › gives the reason the API states now, not one the address names | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › explains failed | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › explains unreachable | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › has no way to say an act worked, or to name a reason: undefined says nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › has no way to say an act worked, or to name a reason: "" says nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › has no way to say an act worked, or to name a reason: "done" says nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › has no way to say an act worked, or to name a reason: "approved" says nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › has no way to say an act worked, or to name a reason: "above-authority" says nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › has no way to say an act worked, or to name a reason: "own-recommendation" says nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewNotice › has no way to say an act worked, or to name a reason: "changed" says nothing | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewProblemOf › reads a 409 as refused | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewProblemOf › reads a 403 as refused | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewProblemOf › reads a 400 as refused | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewProblemOf › reads a 500 as failed | `apps/backoffice/src/lib/review.test.ts` |
| PASS | reviewProblemOf › reads a 503 as failed | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeApproval › says what was recommended, by whom, and that it is within the approver's authority | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeApproval › says when a case is above the approver's authority, and when it has been escalated | `apps/backoffice/src/lib/review.test.ts` |
| PASS | describeApproval › says when a case is the approver's own recommendation, before anything about authority | `apps/backoffice/src/lib/review.test.ts` |
| PASS | the session cookie › is unreadable by page scripts, same-site, and expires with the session | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › is HTTPS-only when SESSION_COOKIE_SECURE is not set | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › is HTTPS-only when SESSION_COOKIE_SECURE is true | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › is HTTPS-only when SESSION_COOKIE_SECURE is empty | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › is HTTPS-only when SESSION_COOKIE_SECURE is 0 | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › is HTTPS-only when SESSION_COOKIE_SECURE is FALSE in capitals | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › drops HTTPS-only for exactly SESSION_COOKIE_SECURE=false, the plain-HTTP local run | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › is read back by name | `apps/backoffice/src/lib/session.test.ts` |
| PASS | the session cookie › is removed by name | `apps/backoffice/src/lib/session.test.ts` |
| PASS | callApiAsUser › sends the session token with the call and returns the API's answer | `apps/backoffice/src/lib/session.test.ts` |
| PASS | callApiAsUser › goes to sign-in without calling the API when there is no session | `apps/backoffice/src/lib/session.test.ts` |
| PASS | callApiAsUser › goes to sign-in when the API no longer accepts the session | `apps/backoffice/src/lib/session.test.ts` |
| PASS | callApiAsUser › passes any other refusal on to the page, and stays signed in | `apps/backoffice/src/lib/session.test.ts` |
| PASS | callApiAsUser › passes on a failure to reach the API | `apps/backoffice/src/lib/session.test.ts` |
| PASS | getCurrentUser › asks the API who the session belongs to | `apps/backoffice/src/lib/session.test.ts` |
| PASS | armedSentences › says nothing when every service answers normally | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | armedSentences › says the credit bureau will be unavailable for its next call | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | armedSentences › says a timeout differently from an outage, and names each armed service | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | armedSentences › names core banking and the disbursement service, and says a timeout there does the work first | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | armedSentences › still warns about a behaviour or a service it does not know | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › names every simulated service and says what it does | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › says, for the two services that change something, that a timeout does the work and loses the answer | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › knows the purpose of the two services of a booking | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › shows OK as Answers normally | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › shows OUTAGE as Unavailable for its next call | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › shows TIMEOUT as Does not answer its next call in time | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › shows what it does not know as it is | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | the words for services and behaviours › offers a button for every behaviour the API knows | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › accepts the service CREDIT_BUREAU | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › accepts the service SCREENING | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "E_SIGNATURE" as a service | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "credit_bureau" as a service | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "" as a service | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "../auth/me" as a service | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "SCREENING/x" as a service | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › accepts the behaviour OK | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › accepts the behaviour OUTAGE | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › accepts the behaviour TIMEOUT | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "EXPLODE" as a behaviour | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "ok" as a behaviour | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | what may be sent to the API › refuses "" as a behaviour | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | setNotice › has no way to say a change worked: the settings shown are the confirmation | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | setNotice › says a refused change was not made | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | setNotice › does not claim to know what happened when the service did not answer | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | setNotice › says nothing for undefined | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | setNotice › says nothing for "anything-else" | `apps/backoffice/src/lib/simulation.test.ts` |
| PASS | roleLabel › names every role in plain words | `apps/backoffice/src/lib/staff.test.ts` |
| PASS | demoHints › offers the five seeded accounts and the password where a hint is configured | `apps/backoffice/src/lib/staff.test.ts` |
| PASS | demoHints › shows nothing where no hint is configured | `apps/backoffice/src/lib/staff.test.ts` |
| PASS | demoHints › lists a maker and a checker for bookings, and two approvers | `apps/backoffice/src/lib/staff.test.ts` |
| PASS | the words for an analysis › CONFIRMED reads "Income confirmed", in the good tone | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | the words for an analysis › NOT_CONFIRMED reads "Income not confirmed", in the bad tone | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | the words for an analysis › UNAVAILABLE reads "Analysis not available", in the waiting tone | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | the words for an analysis › shows a result the console does not know as it is, in the plain tone | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › says who asked, for how many months and when, and that the request went through the app | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › says that it waits for the borrower, and has no analysis, until the statements arrive | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › says when they were received, and that no file is kept | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › gives a confirmed analysis its figures as the API returned them, and that it is simulated | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › says an income was not confirmed, with the same figures | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › says an analysis is not available, and shows no figure it does not have | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › uses the tolerance and the policy version the API returned, not ones of its own | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | describeStatements › does not call an analysis simulated when its provider says otherwise | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | statementRequestHref › is the page where asking is confirmed | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | statementNotice › says, for refused, what did not go through | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | statementNotice › says, for unavailable, what did not go through | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | statementNotice › says, for failed, what did not go through | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | statementNotice › says, for unreachable, what did not go through | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | statementNotice › says nothing was recorded when the service still gave no answer | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | statementNotice › says nothing for an address that claims an act, or anything else | `apps/backoffice/src/lib/statements.test.ts` |
| PASS | the console's relay of the stream of changes › passes the API's stream on as it is, asked for with the session's token | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › says it is an event stream that must not be stored or transformed on the way | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › never passes the token on to the browser | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › ends the API's stream when the browser's request ends: the two share one signal | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › with no session: 401 and no body, and the API is not asked | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › passes on the API's 401 (a session the API no longer accepts) as a status with no body | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › passes on the API's 403 (a caller the API does not admit) as a status with no body | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › passes on the API's 404 (an edition 1.0 system, which has no stream) as a status with no body | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › answers 502 with no body when the API answers 500 | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › answers 502 with no body when the API answers 503 | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › answers 502 with no body when the API answers 418 | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | the console's relay of the stream of changes › answers 502 when the API cannot be reached | `apps/backoffice/src/app/live/route.test.ts` |
| PASS | signInAction › stores the session and opens the console when the API accepts the credentials | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signInAction › says the credentials are not correct, keeps the username, and stores nothing | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signInAction › never returns the password to the page | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signInAction › reports the service as unavailable when the API cannot be reached | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signOutAction › ends the session at the API, removes the cookie and returns to sign-in | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signOutAction › treats a session the API no longer knows as already signed out | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signOutAction › keeps the cookie and reports failure when the API did not confirm the sign-out | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signOutAction › keeps the cookie when the API cannot be reached | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | signOutAction › just returns to sign-in when there is no session at all | `apps/backoffice/src/app/sign-in/actions.test.ts` |
| PASS | createDraftAction › creates the draft for the chosen applicant in centavos, then opens it | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | createDraftAction › sends an empty field as not entered, so a draft may be partial | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | createDraftAction › catches an amount that is not a peso amount, and saves nothing | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | createDraftAction › shows the API's limit at the amount field, and keeps what was typed | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | createDraftAction › says the service did not answer when the API cannot be reached | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | createDraftAction › lets the redirect to sign-in through when the session has ended | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › saves every field of the draft and returns to it | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › clears a field the officer emptied | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › saves and goes to the confirmation page, without submitting, on Submit application | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › does not go to the confirmation page when the save is refused | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › says so when the application is no longer a draft | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › refuses an id of ".." from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › refuses an id of "../auth/me" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | saveDraftAction › refuses an id of "not-an-id" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › submits the stored application and returns to it | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › says the application is incomplete and lists what is missing | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › opens the application, with its decision, when it turns out to be submitted already | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › shows the application as it now is when the service fails with 500 part of the way | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › shows the application as it now is when the service fails with 502 part of the way | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › shows the application as it now is when the service fails with 503 part of the way | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › does not claim the draft is untouched when the refusal is about the role | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › says it does not know what happened when the API cannot be reached | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › refuses an id of ".." from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › refuses an id of "not-an-id" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | submitApplicationAction › lets the redirect to sign-in through when the session has ended | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › asks the API to run the decision, then shows the application | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › shows the application, saying the run was refused, when the API says it cannot be run | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › does not say the decision was run when the service fails | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › says it does not know what happened when the API cannot be reached | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › leaves a 404 to the application's own page, with no claim about a run | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › leaves a 403 to the application's own page, with no claim about a run | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › refuses an id of ".." from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › refuses an id of "../auth/me" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › refuses an id of "not-an-id" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | runDecisionAction › lets the redirect to sign-in through when the session has ended | `apps/backoffice/src/app/(console)/applications/actions.test.ts` |
| PASS | bookingAction › sends submit to the API's own route, carrying nothing, then shows the application | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › sends check to the API's own route, carrying nothing, then shows the application | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › sends retry to the API's own route, carrying nothing, then shows the application | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › shows the application without a notice when the booking failed: the API answered with the application, and the page says what it holds | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › says only that the act did not go through when the API refuses it with 409 /problems/wrong-state | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › says only that the act did not go through when the API refuses it with 403 /problems/maker-checker | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › says only that the act did not go through when the API refuses it with 403 /problems/not-permitted | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › says only that the act did not go through when the API refuses it with 400 /problems/validation-failed | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › says the API was asked too often when it answers 429, not that the application changed | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › says the lending service failed when it answers 500 | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › says it is not known what happened when the lending service did not answer | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › leaves a 404 to the application's own page, which says nothing was found | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send "approve" as an act: it comes back from the browser, and is not trusted | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send "" as an act: it comes back from the browser, and is not trusted | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send "check/../../auth/me" as an act: it comes back from the browser, and is not trusted | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send "CHECK" as an act: it comes back from the browser, and is not trusted | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send an id that is not one (".."), and has no application page to go back to | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send an id that is not one ("not-an-id"), and has no application page to go back to | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send an id that is not one (""), and has no application page to go back to | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not send an id that is not one ("a7a3e776-f516-411b-afbb-c3db348cadc2/../x"), and has no application page to go back to | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › does not swallow an error it does not understand | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | bookingAction › never puts a value in the address that says the act worked | `apps/backoffice/src/app/(console)/applications/booking-actions.test.ts` |
| PASS | prepareOfferAction › asks the API to prepare the offer, sending nothing, then shows the application | `apps/backoffice/src/app/(console)/applications/offer-actions.test.ts` |
| PASS | prepareOfferAction › shows the application, saying the request was refused, when it already has an offer | `apps/backoffice/src/app/(console)/applications/offer-actions.test.ts` |
| PASS | prepareOfferAction › does not say the offer was prepared when the service fails, or cannot be reached | `apps/backoffice/src/app/(console)/applications/offer-actions.test.ts` |
| PASS | prepareOfferAction › goes back to the application, which says what is the matter, when it is not found or not this role's to do | `apps/backoffice/src/app/(console)/applications/offer-actions.test.ts` |
| PASS | prepareOfferAction › asks nothing of the API for something that is not an application id | `apps/backoffice/src/app/(console)/applications/offer-actions.test.ts` |
| PASS | recommendAction › sends the recommendation in centavos, then shows the application | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › sends a decline with no terms | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › catches what is not well formed, keeps what was typed, and sends nothing | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › explains an override without a reason at the form, with what was typed | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › puts the API's refusal of the terms at the amount field | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › shows the application, saying it has changed, when it can no longer be recommended on | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › does not claim to know what happened when the API cannot be reached | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › refuses an id of ".." from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › refuses an id of "../auth/me" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › refuses an id of "not-an-id" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | recommendAction › lets the redirect to sign-in through when the session has ended | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › approves with a request that carries nothing, then shows the application | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › sends nothing typed with an approval, even if fields arrive | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › escalates with a request that carries nothing | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › does not send a decline with no reason and no note, and says what is missing | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › sends a decline with its reason and note, then shows the application | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › sends a return with its note, and needs one | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › shows the application, saying only that the act did not go through, after a 409 /problems/wrong-state | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › shows the application, saying only that the act did not go through, after a 403 /problems/above-authority | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › shows the application, saying only that the act did not go through, after a 403 /problems/maker-checker | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › shows the application, saying only that the act did not go through, after a 403 /problems/not-permitted | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › shows the application, saying only that the act did not go through, after a 500 about:blank | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › leaves a 404 to the application's own page | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › explains the API's refusal of a decline's fields at the form | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › refuses an act of "recommend" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › refuses an act of "book" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › refuses an act of "../approve" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › refuses an act of "APPROVE" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › refuses an act of "" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › refuses an id of ".." from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › refuses an id of "not-an-id" from the browser without calling the API | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | approverAction › does not claim to know what happened when the API cannot be reached | `apps/backoffice/src/app/(console)/applications/review-actions.test.ts` |
| PASS | requestStatementsAction › asks the API, sending nothing, then shows the application with nothing claimed in the address | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › says the request was not taken when the application has changed | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › says the service gave no answer, and nothing was recorded, on a 503 of that kind | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › says the lending service failed on any other failure of its own | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › says the lending service could not be reached | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › shows the application's page, which says so itself, on a 403 | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › shows the application's page, which says so itself, on a 404 | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › asks the API nothing for the id "..", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › asks the API nothing for the id "not-an-id", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › asks the API nothing for the id "", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › asks the API nothing for the id "a7a3e776-f516-411b-afbb-c3db348cadc2/../offer", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | requestStatementsAction › does not hide a failure it does not know | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › asks the API, sending nothing, then shows the application with nothing claimed in the address | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › says the request was not taken when the application has changed | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › says the service gave no answer, and nothing was recorded, on a 503 of that kind | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › says the lending service failed on any other failure of its own | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › says the lending service could not be reached | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › shows the application's page, which says so itself, on a 403 | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › shows the application's page, which says so itself, on a 404 | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › asks the API nothing for the id "..", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › asks the API nothing for the id "not-an-id", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › asks the API nothing for the id "", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › asks the API nothing for the id "a7a3e776-f516-411b-afbb-c3db348cadc2/../offer", which is not shaped like one | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | runStatementAnalysisAction › does not hide a failure it does not know | `apps/backoffice/src/app/(console)/applications/statement-actions.test.ts` |
| PASS | setNextCallAction › arms a credit bureau outage through the API, then shows the settings | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › sets SCREENING to TIMEOUT | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › sets SCREENING to OK | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › sets CREDIT_BUREAU to OK | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › refuses service "E_SIGNATURE" with behaviour "OUTAGE" from the browser without calling the API | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › refuses service "../auth/me" with behaviour "OUTAGE" from the browser without calling the API | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › refuses service "CREDIT_BUREAU/../../auth/sign-out" with behaviour "OK" from the browser without calling the API | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › refuses service "" with behaviour "OUTAGE" from the browser without calling the API | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › refuses service "CREDIT_BUREAU" with behaviour "EXPLODE" from the browser without calling the API | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › refuses service "CREDIT_BUREAU" with behaviour "" from the browser without calling the API | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › says the setting was not changed when the API refuses | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › says it does not know what happened when the API cannot be reached | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |
| PASS | setNextCallAction › lets the redirect to sign-in through when the session has ended | `apps/backoffice/src/app/(console)/simulation/actions.test.ts` |

### Outside services: shared kit

| Result | Test | File |
|---|---|---|
| PASS | a simulated service › answers in JSON and says where the answer came from | `simulated-services/kit/test/kit.test.js` |
| PASS | a simulated service › hands a route what follows the question mark, apart from the path it is matched by | `simulated-services/kit/test/kit.test.js` |
| PASS | a simulated service › answers its health with status 200 and its name | `simulated-services/kit/test/kit.test.js` |
| PASS | a simulated service › refuses a route it does not have with 404, and a wrong method with 405 | `simulated-services/kit/test/kit.test.js` |
| PASS | a simulated service › refuses a body that is not JSON, or is over 10 kB, with 400, and does nothing | `simulated-services/kit/test/kit.test.js` |
| PASS | a simulated service › answers a refusal a route makes with that status | `simulated-services/kit/test/kit.test.js` |
| PASS | a simulated service › allows only the origin it was told to | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › answers normally to begin with | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › an outage answers 503 at once, does nothing, and is used up by one call | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › a timeout does the work, gives no answer, and is used up by one call | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › is not used up by health or by the control itself | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › is not used up by a GET marked as a read for a screen, which is answered normally | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › is not used up by a call to a route that does not exist | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › can be set back | `simulated-services/kit/test/kit.test.js` |
| PASS | the failure control › refuses a setting that is not one of the three, and keeps the one it had | `simulated-services/kit/test/kit.test.js` |
| PASS | the file store › keeps its state across a restart, and starts from the first state in an empty directory | `simulated-services/kit/test/kit.test.js` |
| PASS | the file store › starts from a file that was put there | `simulated-services/kit/test/kit.test.js` |
| PASS | the file store › refuses to start over a state file that cannot be read, and names it | `simulated-services/kit/test/kit.test.js` |
| PASS | the file store › lives in memory when it is given no directory | `simulated-services/kit/test/kit.test.js` |
| PASS | values › a key is 1 to 100 printable ASCII characters | `simulated-services/kit/test/kit.test.js` |
| PASS | values › an amount is a whole number of centavos above zero | `simulated-services/kit/test/kit.test.js` |
| PASS | values › a reference is a prefix and six digits | `simulated-services/kit/test/kit.test.js` |

### Outside services: customer profile

| Result | Test | File |
|---|---|---|
| PASS | the simulated customer profile service › returns Maria Santos's profile, and says it is simulated | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the simulated customer profile service › holds the five customers with the name, income and obligations lending has on file for each | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the simulated customer profile service › lists the customers, each with its reference and name, in the order of their references | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the simulated customer profile service › answers an unknown customer with 404 | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the simulated customer profile service › refuses a route it does not have, a DELETE, a body that is not JSON and one of 11 kB | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › raises the balance and adds a transaction | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › is made once for a key: a repeat, even for another amount, returns the first and credits nothing | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › is made once when four with one key arrive at the same moment | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › to an unknown account is refused with 404, and no balance changes | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › with an amount of zero is refused with 400, and the balance stays | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › with a negative amount is refused with 400, and the balance stays | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › with a fraction of a centavo is refused with 400, and the balance stays | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › with an amount written as text is refused with 400, and the balance stays | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › with no key is refused with 400, and the balance stays | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › with a key of 101 characters is refused with 400, and the balance stays | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a credit › with no description is refused with 400, and the balance stays | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the key constructor credits once, like any other key | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the key __proto__ credits once, like any other key | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the key toString credits once, like any other key | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the key hasOwnProperty credits once, like any other key | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the key valueOf credits once, like any other key | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the customer constructor and the account undefined are not found | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the customer __proto__ and the account undefined are not found | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › the customer toString and the account undefined are not found | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a key is a caller's text, whatever it spells › survives a restart with such a key in its file | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › a read for a screen leaves an outage set, however often, and the next read that is a step meets it | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › a read for a screen leaves a timeout set, and is answered at once | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › the list of customers can be read for a screen too | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › a request that changes something is never taken out of a failure's way: a credit with the mark still meets the outage | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › any other value of the header marks nothing: "yes" | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › any other value of the header marks nothing: "true" | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › any other value of the header marks nothing: "0" | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | a read made to show a screen uses no failure up › any other value of the header marks nothing: "" | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the failure control of the customer profile service › an outage is used up by one call | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the failure control of the customer profile service › an outage credits nothing, and the same key then credits | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the failure control of the customer profile service › a timeout credits and does not answer, and the same key then credits nothing more | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the state of the customer profile service › survives a restart: the balance, and the key that made it | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the state of the customer profile service › is the first state in an empty data directory | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the state of the customer profile service › reads a state file written when credits were kept under their keys | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the state of the customer profile service › can be started on data a test wrote: a customer with no account | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › gives Joel Reyes's last three months and their average | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › covers the latest 2 months when 2 are asked for | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › covers 3 of 6 when 6 are asked for | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › holds the seeded income of every customer | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › rounds the average down, in whole centavos | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 404 for an unknown customer | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 400 for months 0 | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 400 for months 13 | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 400 for months abc | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 400 for months 1.5 | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 400 for months empty | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 400 for months none | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers 400 for months twice | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › reads the months from the address only: a header of that name is nothing to it | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › is a step: an outage is met by the first call and the second succeeds | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › changes no balance and adds no transaction | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › answers with what a customer's incomeMonths holds when it is shorter than asked, and nothing for an unseeded customer without it | `simulated-services/customer-profile/test/customer-profile.test.js` |
| PASS | the statement analysis › reads a state file written before income was held, with the seeded figures | `simulated-services/customer-profile/test/customer-profile.test.js` |

### Outside services: fraud check

| Result | Test | File |
|---|---|---|
| PASS | the simulated fraud check › finds Maria Santos clear, and says it is simulated | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › finds Joel Reyes clear, and says it is simulated | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › finds Ramon Cruz clear, and says it is simulated | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › finds Nico Villareal clear, and says it is simulated | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › finds Rafael Gomez clear, and says it is simulated | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › refuses a check without the reference of a subject, with 400 | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › answers its health with its name | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › an outage set at its control is not used by health or by the control, and fails one check | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › a failure can be set back | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › refuses an unknown setting with 400, and keeps the one it had | `simulated-services/fraud-check/test/fraud-check.test.js` |
| PASS | the simulated fraud check › a timeout gives no answer | `simulated-services/fraud-check/test/fraud-check.test.js` |

### Outside services: e-signature

| Result | Test | File |
|---|---|---|
| PASS | the simulated e-signature service › prepares an envelope, which reads as not signed, and says it is simulated | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › returns the same envelope for the same key, also when two arrive together | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › records the signer's signature, with a reference and a time | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › signs once: a second signing returns the first signature | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › refuses another signer with 422, and the envelope stays unsigned | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › answers an unknown envelope with 404, read or signed | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › refuses an envelope with no key with 400, and makes none | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › refuses an envelope with no signer with 400, and makes none | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › refuses an envelope with no signer's name with 400, and makes none | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › refuses an envelope with no application with 400, and makes none | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the simulated e-signature service › refuses a signature that names no signer with 400 | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › the key constructor prepares one envelope, like any other key | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › the key __proto__ prepares one envelope, like any other key | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › the key toString prepares one envelope, like any other key | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › the key hasOwnProperty prepares one envelope, like any other key | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › the envelope constructor is not found, read or signed | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › the envelope __proto__ is not found, read or signed | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › the envelope toString is not found, read or signed | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | a key or a reference is a caller's text, whatever it spells › never returns the key an envelope was prepared under | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the failure control of the e-signature service › a timeout prepares the envelope and does not answer; the same key then returns it, the only one | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the failure control of the e-signature service › an outage prepares nothing | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the state of the e-signature service › survives a restart: a signed envelope reads as signed, with the same reference and time | `simulated-services/e-signature/test/e-signature.test.js` |
| PASS | the state of the e-signature service › reads a state file written when envelopes were kept under their references | `simulated-services/e-signature/test/e-signature.test.js` |

### Borrower's app: loan microservice

| Result | Test | File |
|---|---|---|
| PASS | the loan microservice › lists the customers the page may act as, from the profile service | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice › gives the dashboard: the account from the profile service, the applications from lending, and what to tell the customer | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice › answers the dashboard of a customer the profile service does not know with 404 | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice › sends an application to lending for the customer, as the channel identity, with the page's key | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice › takes the income and obligations from the profile service, never from the page | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice › relays a repeat as lending answers it: 200 | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice decides nothing › sends an amount lending refuses, and relays the refusal with its status and its sentence | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice decides nothing › sends an application with a consent refused or missing: that is lending's to refuse | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice decides nothing › holds no amount, tenor or consent rule: its source names no limit and compares no amount | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice decides nothing › allows the page's origin and no other | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the loan microservice decides nothing › never gives the channel credential to the page | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the page's own reads use no failure up › a dashboard read leaves the customer profile service's failure set, however often it is asked | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the page's own reads use no failure up › the list of customers and a dashboard read leave the loan service's own failure set | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the page's own reads use no failure up › a timeout set at the customer profile service is not taken by a refresh either, and the page is answered at once | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the page's own reads use no failure up › applying still meets the failure a refresh left alone: 503 naming the service, nothing sent to lending, and the setting used up | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the page's own reads use no failure up › applying still meets the loan service's own failure after any number of refreshes | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the page's own reads use no failure up › a service that is really down is still reported by the dashboard: that is not the control's doing | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | a service that fails is reported as it failed › the customer profile service unavailable: 503 naming it, nothing sent to lending, and the next try goes through | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | a service that fails is reported as it failed › the customer profile service silent: 504 naming it | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | a service that fails is reported as it failed › lending not reachable: 503 naming lending | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | a service that fails is reported as it failed › lending does not answer in time: 504 naming lending | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | a service that fails is reported as it failed › lending fails in a way of its own: 502 naming lending | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | a service that fails is reported as it failed › the loan service itself unavailable: 503, and nothing is sent to lending | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | a service that fails is reported as it failed › the loan service did the work and did not answer: the same key is sent again, so lending can tell | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › has the e-signature service record the customer's signature, then tells lending, as the channel identity and with nothing in the request | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › signs once and tells lending again when it is pressed again: both steps are safe to repeat | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › the e-signature service unavailable: 503 naming it, lending is not told, and the next try signs | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › the e-signature service silent: 504 naming it; the signature was recorded, and the next try tells lending | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › relays lending's refusal with its status and its sentence | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › a customer can sign only their own: another customer's application is not found, and nothing is signed | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › an application with no offer is not signed: lending is asked, and its refusal relayed | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | accepting and signing an offer › an offer accepted before is not signed again: lending answers as it stands | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the simulation controls the page uses › shows the loan service, the customer profile service and the e-signature service, and not the fraud check | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the simulation controls the page uses › sets a failure at another service, which that service then shows and uses | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the simulation controls the page uses › reading the simulation, and setting it, uses no failure up | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the simulation controls the page uses › sets a failure back | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | the simulation controls the page uses › refuses a service it does not control with 404, and a setting that is not one of the three with 400 | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications › are worked out from the applications, newest first, each with an id that does not change | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications › tell of an offer when it is ready and when it is signed, with the amount offered, which can be less than was asked for | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications › tell of the release, with its own amount and the account it went to, newest of the four | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications › a release that names no account is told without one, and an application with no loan has no such notification | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications › put the later step first when two happened at the same moment | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | giving bank statements › sends lending the customer reference and nothing else, as the channel identity, and relays its 200 | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | giving bank statements › relays lending's 409 with its status and its sentence, having decided nothing | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | giving bank statements › names the customer in the path, whoever it is, and the application as given | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | giving bank statements › is subject to the failure control: an outage at the loan service is a 503 and tells lending nothing, and the repeat tells it | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | giving bank statements › the loan service did the work and did not answer: lending was told, the page was not, and the repeat tells lending again | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | giving bank statements › passes the borrower's status and statements through on the dashboard | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications of statements › tell when statements are asked for, with the application's reference and its own id | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications of statements › tell when they are received, newest first, before an offer | `simulated-borrower-app/loan-service/test/loan-service.test.js` |
| PASS | notifications of statements › put the later step first when asked and received at the same moment, and none when there are no statements | `simulated-borrower-app/loan-service/test/loan-service.test.js` |

### Borrower's app: the page

| Result | Test | File |
|---|---|---|
| PASS | amounts are shown exactly, from whole centavos › 4235075 centavos is ₱42,350.75 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 15000000 centavos is ₱150,000.00 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 19235075 centavos is ₱192,350.75 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 812040 centavos is ₱8,120.40 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 805000 centavos is ₱8,050.00 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 525333 centavos is ₱5,253.33 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 5 centavos is ₱0.05 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 0 centavos is ₱0.00 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › 100000000000 centavos is ₱1,000,000,000.00 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › -150 centavos is -₱1.50 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › an amount that is not a whole number of centavos is not shown as one | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › a choice is written without centavos when it has none | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | amounts are shown exactly, from whole centavos › an account is shown by its last four characters | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › 120 basis points is 1.20% a month | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › 160 basis points is 1.60% a month | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › 140 basis points is 1.40% a month | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › 5 basis points is 0.05% a month | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › 1000 basis points is 10.00% a month | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › 0 basis points is 0.00% a month | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › a rate that is not a whole number of basis points is not shown as one | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | an offer's rate and instalments are written exactly › equal instalments are named once, and a last one that differs is named | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the terms the dashboard shows for an application › are what was asked for while there is no offer | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the terms the dashboard shows for an application › are what was offered once there is an offer, with what was asked for beside it when the two differ | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the terms the dashboard shows for an application › say nothing more when the offer is for what was asked | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the terms the dashboard shows for an application › fall back to what was asked for when an offer carries no terms that can be shown | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | offers of earlier applications that still wait › are every application but the newest whose offer is ready, newest first | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | offers of earlier applications that still wait › are none when only the newest waits, or when there is nothing | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a calendar date is read as a day, whatever the time zone › 2027-01-01 is 1 January 2027 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a calendar date is read as a day, whatever the time zone › 2026-12-31 is 31 December 2026 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a calendar date is read as a day, whatever the time zone › 2028-02-29 is 29 February 2028 | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a calendar date is read as a day, whatever the time zone › something that is not a date is not shown as one | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › include F1's and F2's amounts and tenors, and one amount above what the product allows | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › send what was chosen, and each consent as ticked or not: an unticked box is a plain no | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › say what Apply waits for: {} | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › say what Apply waits for: {"requestedAmountCentavos":15000000} | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › say what Apply waits for: {"requestedTenorMonths":24} | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › say what Apply waits for: {"requestedAmountCentavos":15000000,"requestedTenorMonths":24} | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › say what Apply waits for: {"requestedAmountCentavos":15000000,"requestedTenorMonths":24,"consentTerms":true} | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › say what Apply waits for: {"requestedAmountCentavos":15000000,"requestedTenorMonths":24,"consentTerms":true,"consentCreditBureau":true} | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › say what Apply waits for: {"consentTerms":true,"consentCreditBureau":true,"consentDataProcessing":true} | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › wait for nothing once an amount, a term and the three consents are chosen | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › count a consent as given only when it is ticked: nothing else is a yes | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the choices the Apply screen offers › ask for the three consents lending records | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › RECEIVED reads Received, with a sentence | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › OFFER_READY reads Offer ready, with a sentence | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › SIGNED reads Signed, with a sentence | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › RELEASED reads Released, with a sentence | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › NOT_APPROVED reads Not approved, with a sentence | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › gives no reason, score or code for an application that was not approved | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › shows a status it does not know as it is | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | what the loan application card says › greets a customer by first name | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | notifications › an application received reads 'Application received', with its reference | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | notifications › an offer ready and an agreement signed each say so, with the reference | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | notifications › a release says how much, and to which account by its last four characters | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | notifications › the count is of those not yet seen | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | notifications › only what arrived since the last look is announced, and the first look announces nothing | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the safe-retry key › is made anew each time, and is one lending accepts: printable ASCII, 1 to 100 characters | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the safe-retry key › is built from what it is given | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a failure is reported as it failed › an outage names the service, says 503, that nothing was done and that trying again is possible | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a failure is reported as it failed › a timeout names the service, says 504 and that trying again is safe | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a failure is reported as it failed › the loan service itself unavailable reads the same way | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a failure is reported as it failed › no answer at all says the loan service did not answer, and that trying again is safe | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a failure is reported as it failed › a refusal by lending is shown in lending's own words, with what it says of each field | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a failure is reported as it failed › another failure of a service says which, and its status | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the simulation › a failure is set when any service will not answer normally | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the simulation › says how a service will answer its next call | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | a time › is shown as the Philippines reads it | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | bank statements › the status reads 'Bank statements needed', with a sentence of its own | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | bank statements › a notification tells that statements are asked for, and that they are received, for the same reference | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | bank statements › they are counted as unseen until seen, and announced once when they arrive, newest first as given | `simulated-borrower-app/app/test/logic.test.js` |
| PASS | the application prepared when the stack starts › sends Joel Reyes's application as the Apply screen would, once, with its own key | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › is ₱200,000 over 36 months for CUS-0002, and its key never changes | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › takes an address written with a trailing slash | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › sends once and makes nothing when lending already has it | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › tries again while the loan service cannot be reached or fails, with the same key and body | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › stops waiting for an answer that never comes, and finds the application there on the next try | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › waits 20 seconds for an answer, 3 seconds between tries, and tries 10 times, unless told otherwise | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › gives each try the deadline it was told, and the try ends when the deadline does | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › gives up after its tries when the loan service keeps failing, and throws nothing | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › gives up when the loan service is never there, and throws nothing | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › does not try a refusal (400) again | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › does not try a refusal (404) again | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › does not try a refusal (409) again | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › does not try a refusal (422) again | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › logs the outcome and nothing about the person | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › sends nothing without the setting, or with it empty | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the application prepared when the stack starts › sends to the address the setting gives | `simulated-borrower-app/app/test/prepare.test.js` |
| PASS | the page's server, run as a program › sends the one prepared application when the setting names a loan microservice | `simulated-borrower-app/app/test/serve-program.test.js` |
| PASS | the page's server, run as a program › says in its health answer that the application was already there | `simulated-borrower-app/app/test/serve-program.test.js` |
| PASS | the page's server, run as a program › goes on serving the page when the application could not be made | `simulated-borrower-app/app/test/serve-program.test.js` |
| PASS | the page's server, run as a program › serves the page while the preparation is still trying | `simulated-borrower-app/app/test/serve-program.test.js` |
| PASS | the page's server, run as a program › sends nothing and says nothing of it without the setting | `simulated-borrower-app/app/test/serve-program.test.js` |
| PASS | the borrower's page, as served › serves the page, which says that it is a simulation and not a real banking app | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves /styles.css | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves /app.js | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves /logic.js | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves /api.js | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves /views.js | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves /config.js | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves /health | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › says in its health answer that no application was asked to be prepared, when none was | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › serves nothing else: not its own server, its tests or a path outside it | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › may connect to the loan microservice and to nothing else | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › is told one address, the loan microservice's, and no credential | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the borrower's page, as served › holds no credential and no address of lending in anything a browser can fetch | `simulated-borrower-app/app/test/serve.test.js` |
| PASS | the dashboard › before Maria Santos applies: her savings account with ₱42,350.75, no loan application, and the way to apply | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard › shows the latest application, what was asked for, and where it stands | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard › an application that is RECEIVED reads Received | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard › an application that is SIGNED reads Signed | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard › an application that is RELEASED reads Released | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard › an application that was not approved says so, with no reason, score or code | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard › lists the account's latest transactions, each with what it was and its amount | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard › puts what a service sent into the page as text, never as markup | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › offers the amounts, the tenors and the three consents, each a control with a name | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › cannot be sent until an amount, a tenor and the three consents are chosen, and says what it waits for | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › offers Apply as the third consent is ticked, and takes it back when one is unticked, without drawing the screen again | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › names the sentence as the button's description, and keeps it where a change is read out | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › does not send a form that is submitted while Apply waits, by whatever means | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › does not offer Apply while a request is on its way, even as a consent is ticked | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › records a choice and a consent in what will be sent | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › sends once when the form is submitted, and not while a request is on its way | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the Apply screen › shows a refusal on the screen, as an alert, and keeps what was chosen | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the offer screen › Maria Santos's offer, already filled in: her name, the terms, the instalments, the total, her account and her name as signature, with nothing to type | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the offer screen › Joel Reyes's counter-offer names the last instalment that differs | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the offer screen › pressing Accept and sign accepts once, and cannot be pressed while a signing is on its way | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the offer screen › once signed: says when, and offers nothing more to press | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the offer screen › a failed signing is shown on the screen, and the offer is still there to try again | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with more than one application › an earlier application whose offer still waits can be opened: it is listed under the newest, with its own link | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with more than one application › says how many when more than one waits, and nothing when none does | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with a counter-offer › shows what was offered, and beside it what was asked for, so that neither is taken for the other | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with a counter-offer › says nothing more when the offer is for what was asked, or when there is no offer yet | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with a loan › Maria Santos's booked loan: the balance, the loan proceeds, and My loan with its account, amount, instalments, first due date and total | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with a loan › a loan whose last instalment differs says so | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with a loan › no My loan while nothing is booked, and the latest booked loan when a newer application has none | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard, with an offer › offers to view the offer when one is ready, and the signed offer afterwards; and nothing while there is none | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the other screens › received: says so, with the reference, and not a word about the outcome | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the other screens › notifications: newest first as given, or that there are none | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the other screens › simulation: each service with how it will answer, and the three things that can be set | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the other screens › no problem box when nothing failed | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard card and bank statements › when statements are needed: says so, for the application, with the way to give them | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard card and bank statements › when they were received: says so and when, and offers nothing to give | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the dashboard card and bank statements › with no statements either way: nothing of them | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the statements screen › names the application and the savings account ending 7356, and says no file is uploaded or kept | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the statements screen › pressing the button asks to upload | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the statements screen › while sending the button is disabled and reads 'Sending…' | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the statements screen › a failure is shown in the problem box, and the button is there to press again | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the statements screen › once lending has them: 'Statements received', with the way home and no upload | `simulated-borrower-app/app/test/views.test.js` |
| PASS | the statements screen › an application that needs none says so, offers the way home, and never the upload | `simulated-borrower-app/app/test/views.test.js` |

### API over HTTP

| Result | Test | File |
|---|---|---|
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the adapter to the e-signature service, through its port › prepares an envelope, labelled by lending as simulated, and a repeated key is given the same one | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the adapter to the e-signature service, through its port › reads an envelope as the service has it: unsigned, then signed, with who signed and when | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the adapter to the e-signature service, through its port › an envelope the service does not know is a fault, not an answer | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the adapter to the e-signature service, through its port › reports an outage as an outage, with nothing prepared, and a silence as a timeout, with the envelope prepared | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an approved application is offered to the borrower › Maria Santos is offered her loan: the terms, the cost as the core quotes it, her account and an agreement, each labelled simulated | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an approved application is offered to the borrower › Joel Reyes is offered what the approver approved, with a last instalment that differs | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an approved application is offered to the borrower › a staff member’s application is offered too | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an approved application is offered to the borrower › an approval by a decision run again is offered too | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an approved application is offered to the borrower › an application that is not approved has no offer, and no envelope | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an approved application is offered to the borrower › the stored cost is the core’s quote, and lending calculated none of it | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an approved application is offered to the borrower › the database refuses a second offer for one application | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › a quote that cannot be used makes no offer › a total that is not the principal plus the interest: approved, no offer, the e-signature service not asked, and the history says so | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer that cannot be prepared leaves the application approved › the e-signature service unavailable: the request that approved still succeeds, and loan operations are told the offer can be prepared | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer that cannot be prepared leaves the application approved › the core unavailable: no offer, and no envelope is prepared | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer that cannot be prepared leaves the application approved › the customer profile service silent, at an approver’s approval: approved after the waiting time, no offer, no envelope | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer that cannot be prepared leaves the application approved › an approver’s approval survives an e-signature outage | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer that cannot be prepared leaves the application approved › a customer with no account on file: approved, no offer, and the history says why | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer again › Marco Bautista has the offer prepared, and the request and the offer are recorded | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer again › Ella Reyes may ask too | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer again › a preparation that fails again is answered with 200, and the offer can still be asked for | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer again › an envelope prepared whose answer was lost is used again: one envelope, the one the offer names | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer again › two requests at the same moment: one offer, one envelope, and the second is refused with 409 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer needs an approved application without one › paolo is refused with 403, and no service is asked | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer needs an approved application without one › rina is refused with 403, and no service is asked | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer needs an approved application without one › the channel identity is refused with 403, and a caller without a session with 401 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer needs an approved application without one › a request that carries anything, or a malformed id, is refused with 400 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer needs an approved application without one › an application not yet approved, or that does not exist, is not found | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › preparing an offer needs an approved application without one › an application that already has an offer, awaiting or signed, is refused with 409, and has one envelope still | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the borrower accepts and signs › Maria Santos accepts: ready for booking, with the acceptance, the signing time the service gave and the signature reference | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the borrower accepts and signs › Joel Reyes accepts his counter-offer | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the borrower accepts and signs › the acceptance and the checklist are recorded: the app on her behalf, then the system | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the borrower accepts and signs › the offer prepared is recorded, with the terms, the cost, the envelope and the account | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an acceptance rests on the e-signature service’s word › an agreement that is not signed is refused with 422, and nothing is recorded | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an acceptance rests on the e-signature service’s word › an e-signature service that answers "signed by someone else" is refused | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an acceptance rests on the e-signature service’s word › an e-signature service that answers "signed, with a signing time of "yesterday"" is refused | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an acceptance rests on the e-signature service’s word › an e-signature service that answers "signed, with a signature reference of 101 characters" is refused | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an acceptance rests on the e-signature service’s word › the e-signature service unavailable: 503, nothing recorded, and the repeat succeeds | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an acceptance rests on the e-signature service’s word › the e-signature service silent: 503 after the waiting time | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting is safe to repeat › a second acceptance changes nothing and asks no service | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting is safe to repeat › an acceptance repeated after the loan is booked is answered as released, and changes nothing | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting is safe to repeat › four acceptances at the same moment record one | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting is safe to repeat › an acceptance and its entries are saved together | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › paolo cannot accept for the borrower: 403 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › rina cannot accept for the borrower: 403 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › marco cannot accept for the borrower: 403 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › ella cannot accept for the borrower: 403 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › an acceptance without a credential is refused with 401 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › an acceptance that carries anything, or a malformed id, is refused with 400 | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › an unknown application, or a draft, is not found | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › accepting needs an offer awaiting the borrower › an application with no offer is refused with 409, and the e-signature service is not asked | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the pre-booking checklist › while the offer awaits the borrower: the approval and the account met, the other two waiting for her | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the pre-booking checklist › once signed: all four met, with the signature reference and the time of signing, and kept on the offer as it stood | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the pre-booking checklist › names the approver when a person approved | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the pre-booking checklist › with no offer: the approval met, and the other three say no offer has been prepared | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the pre-booking checklist › no checklist before approval | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the pre-booking checklist › no route sets a line | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › documents › the agreement while it awaits the signature, and once signed: simulated, with no file | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › documents › no documents without an offer | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › its amount cannot be changed | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › its total to repay cannot be changed | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › its receiving account cannot be changed | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › its envelope cannot be changed | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › its key cannot be changed | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › its signer cannot be changed | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › an acceptance is written once: it cannot be changed or cleared | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › an offer cannot be removed, one at a time or all at once | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › an offer is permanent › a stored offer names its tenant | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › who sees an offer › loan operations open an application ready for booking, whole | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › who sees an offer › a loan officer sees the offer and is not told it can be prepared; loan operations are | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › who sees an offer › the bookings list includes an application awaiting the borrower and one ready for booking | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › who sees an offer › the app is told of the offer, each part naming its provider, and of none before one is prepared | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › in edition 2.0 a booking needs a passed checklist › a signed application is submitted for booking, and booked, and the entry says it was ready | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › in edition 2.0 a booking needs a passed checklist › an offer the borrower has not signed cannot be booked: 422, listing the two lines | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › in edition 2.0 a booking needs a passed checklist › an approved application with no offer cannot be booked: 422, listing three lines | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › in edition 2.0 a booking needs a passed checklist › an approver’s approval awaiting the borrower cannot be booked | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › in edition 2.0 a booking needs a passed checklist › the checklist is checked as the booking is stored: a ready application whose offer no longer bears it out is refused | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the order of a submission’s refusals in edition 2.0 › the role is refused before the checklist is looked at | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the order of a submission’s refusals in edition 2.0 › a submission that carries anything is refused before the checklist | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the order of a submission’s refusals in edition 2.0 › an application not yet approved is not found | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › the order of a submission’s refusals in edition 2.0 › a status past the submission is a wrong state, and checking or retrying a ready application too | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Edition 2.0: offer, signature and checklist (HTTP, real PostgreSQL, real outside services) › what may be done about booking in edition 2.0 › the submission is offered for a ready application only, and to loan operations only | `apps/api/test/offers.e2e-spec.ts` |
| PASS | The simulated core quotes a loan (in process, real PostgreSQL) › quotes Maria Santos’s loan, labelled simulated, and opens no account | `apps/api/test/offers.e2e-spec.ts` |
| PASS | The simulated core quotes a loan (in process, real PostgreSQL) › quotes a loan whose last instalment differs | `apps/api/test/offers.e2e-spec.ts` |
| PASS | The simulated core quotes a loan (in process, real PostgreSQL) › a quote equals the account later opened on the same terms: the interest, the total and every instalment | `apps/api/test/offers.e2e-spec.ts` |
| PASS | The simulated core quotes a loan (in process, real PostgreSQL) › refuses to quote terms it cannot calculate | `apps/api/test/offers.e2e-spec.ts` |
| PASS | The simulated core quotes a loan (in process, real PostgreSQL) › a quote uses up a failure armed at core banking: the first gets no answer, the second is answered | `apps/api/test/offers.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › submitting a booking › submits an automatic approval for booking: the approved terms, the maker, a key, and nothing else yet | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › submitting a booking › submits an approver’s approval at the terms the approver approved | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › submitting a booking › submits a booking once: a second submission is refused, and the key stays | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › submitting a booking › makes one booking when four submissions arrive at the same moment | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › submitting a booking › refuses a submission that carries anything, and a malformed id | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › checking a booking books the loan › books Maria Santos’s loan: the account, 24 instalments, one disbursement | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › checking a booking books the loan › checks only a pending booking: not an approval never submitted, and not a booked loan | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › checking a booking books the loan › does not ask the disbursement service when the core does not answer | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › checking a booking books the loan › requests the funds for the account the core returned, with the booking’s key and principal | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › checking a booking books the loan › books just after midnight in the Philippines on the Philippine date | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores what the core returned › stores a loan equal to the core’s own record: totals, dates and every instalment | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores what the core returned › labels the loan account and the disbursement, in the response and in the stored records | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › the records of a booked loan agree › Joel Reyes’s booked loan agrees with itself: approved terms, account, schedule, disbursement | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › the records of a booked loan agree › Maria Santos’s booked loan agrees with her decision record: its recommended terms and its price | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › the records of a booked loan agree › stores nothing of a loan before it is booked: not for an approval, a pending booking or a failed one | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › does not store a schedule that does not add up, and requests no funds | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › does not store an answer for other terms, and requests no funds | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails again on a retry while the core keeps giving an answer that does not agree | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the core’s answer names a mode that does not exist | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the core’s answer is nothing at all | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the core’s answer is not an account | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the core’s answer has a schedule that holds something that is not an instalment | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the core’s answer has an opening date in the year 0000 | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the core’s answer has an account reference that cannot be stored | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the disbursement service’s answer names a mode that does not exist | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the disbursement service’s answer is nothing at all | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the disbursement service’s answer has a reference that cannot be stored | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the disbursement service’s answer names a provider whose name cannot be stored | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › fails the booking, and does not fail the request, when the disbursement service’s answer has words where its time belongs | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › books a loan whose release time is written with +00:00 and finer than a millisecond, and keeps it to the millisecond | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › does not store a disbursement answer for another amount | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › lending stores only an answer that agrees with the booking › does not store a disbursement answer for another account | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › nobody checks their own booking › refuses the maker of a booking the check, before any service is asked | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › nobody checks their own booking › lets a booking made by one user be checked by another | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › nobody checks their own booking › is backed by the database: a booking cannot name its maker as its checker | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a booking that cannot be completed fails safely › fails when the core is unavailable: the check stands, and nothing was opened or released | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a booking that cannot be completed fails safely › fails when the disbursement service is unavailable: the core holds the account, lending holds no loan | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a booking that cannot be completed fails safely › fails safely when a service raises an error it should never raise: answered with the application | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a booking that cannot be completed fails safely › keeps the check when a service fails: who checked, and when | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a booking that cannot be completed fails safely › labels a failure, in the response and in the stored booking | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › books the loan on a retry after an outage, and keeps the failure as the latest one | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › survives a core that timed out after opening the account: the retry returns that account, and releases once | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › survives a disbursement that timed out after releasing the funds: the retry stores that release, and nothing is released twice | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › can be retried again after a retry that fails again | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › can fail at the other service on a retry, and book on the next: one account throughout | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › lets the maker retry, and the check stands | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › retries only a failed booking: not one awaiting its check, and not a booked loan | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › keeps the dates of an account already opened when it is retried on a later day | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a failed booking is retried with the same key › opens the account on the day of the retry when none was opened before | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a loan is never booked twice › books once when four checks arrive at the same moment: one account, one release, one loan | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a loan is never booked twice › books once when four retries arrive at the same moment | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a loan is never booked twice › is backed by the database: a second booking, loan account or disbursement, and a second use of a key, are each refused | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a result is stored only while the application still awaits it › refuses a check that succeeds after another has failed, and a retry then completes the booking | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › a result is stored only while the application still awaits it › books the loan for a retry that succeeds after another has failed | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses a change to the loan account’s principal, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses a change to an instalment’s amount, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses a change to the disbursement’s amount, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses the removal of the disbursement, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses the removal of an instalment, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses the removal of the loan account, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses the removal of every disbursement at once, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses the removal of every instalment at once, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booked loan’s records as they are: refuses the removal of every loan account at once, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booking’s key, terms and maker: refuses a change to its idempotency key, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booking’s key, terms and maker: refuses a change to its amount, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booking’s key, terms and maker: refuses a change to its maker, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booking’s key, terms and maker: refuses a change to its checker, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booking’s key, terms and maker: refuses a lower count of attempts, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booking’s key, terms and maker: refuses the clearing of its failure, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › keeps a booking’s key, terms and maker: refuses its removal, made directly on the stored data | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › refuses the removal of every booking at once, by the bookings table’s own guard | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › what the database keeps › stores every booking record with the tenant identifier | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Booking (HTTP, real PostgreSQL) › can exchange a failed booking’s maker and checker for a test, keeping them two users | `apps/api/test/booking.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › records an approval as applied for: not a counter-offer, not an override | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › records a counter-offer that overrides the system, with its reason and rationale | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › records a recommendation to decline, with no amount and no tenor | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › is refused for a draft, an automatic approval, a decline and an application already recommended | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › is refused for a referral made without a service, until the decision is run again | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › answers 404 for an application that does not exist, and 400 for an id that is not one | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › refuses a request that is not well formed before it looks at the application at all | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › refuses a rationale that carries a NUL character, which the database could not store | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommending on a referred application › makes one recommendation when four arrive together | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses terms outside the product’s limits, naming the field and the limit, and accepts the limits themselves | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses one centavo more than was applied for, and accepts the amount applied for | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › checks the terms before the reason: a request with both wrong is told about the terms | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses no outcome as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses an outcome it does not know as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses an approval with no amount as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses an approval with no tenor as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses an amount that is a fraction of a centavo as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses an amount of zero as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses a decline that carries an amount as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › recommended terms stay within limits › refuses a field it does not define, such as "override" as not well formed | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › refuses an override with no reason code and no rationale, naming both | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › refuses an override with only one of the two, naming only what is missing | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › needs no reason to agree with the system: a counter-offer that is not an override | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › treats a different tenor as an override too | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › always needs a reason for a decline, even where the system’s terms are the ones applied for | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › decides for itself whether it is an override: the request cannot say it is not | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › refuses a reason code that is not on the list, and a rationale of nine characters | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › a recommendation that differs from the system’s needs a reason › does not count spaces around a rationale towards its ten characters | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the review reasons › gives paolo the six codes with their sentences, in order | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the review reasons › gives rina the six codes with their sentences, in order | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers decide within their authority › lets Ben Castro approve ₱250,000.00, exactly his limit | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers decide within their authority › refuses Ben Castro ₱250,000.01, one centavo above it, and changes nothing | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers decide within their authority › refuses a decline above the approver’s authority too | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers decide within their authority › measures a recommendation to decline by the amount applied for | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approving › approves a counter-offer at its terms, at the grade and rate of the decision | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approving › gives an automatic approval the terms and the price its decision recommended | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approving › gives an application that is referred, recommended or declined no approved terms | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approving › refuses to approve a recommendation to decline: there are no terms to approve | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approving › refuses an approval that carries terms of its own | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approving › approves once when four approvals arrive together | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › lets an approver decline a recommended approval, with a reason and a note | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › lets an approver confirm a recommendation to decline | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › returns the case to the loan officer, who can recommend again: recommendation number 2 | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › lets an approver return a case above his authority, recommended or escalated | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › refuses a decline with no reason | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › refuses a decline with a reason code that is not on the list | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › refuses a decline with a reason and no note | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › refuses a decline that carries an amount | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › refuses a return with a note of nine characters | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › declining and returning › refuses a return with nothing | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › escalating › lets an approver escalate a case above his authority, and records that he did | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › escalating › lets an approver with enough authority decide the escalated case, and still not the one who escalated it | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › escalating › refuses to escalate a case that is within the caller’s authority | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › escalating › refuses to escalate a case that is already escalated | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › escalating › refuses an escalation that carries anything | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › an approver’s act needs an application awaiting approval › answers 404 for an application that does not exist and 400 for an id that is not one, for all four acts | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › an approver’s act needs an application awaiting approval › answers an application never recommended as not found, for all four acts | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › an approver’s act needs an application awaiting approval › refuses all four acts on an application approved, declined or returned | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › an approver’s act needs an application awaiting approval › checks the status before the authority: an approved case is "wrong state", not "above authority" | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › refuses the maker of a recommendation who tries to approve it, whatever their role | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › lets another approver approve it | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › refuses the maker a decline, a return and an escalation too, before it looks at the authority | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › records on the recommendation who escalated it and who decided it | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › keeps what was recommended as it was: refuses a change to its amount, made directly on the stored data | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › keeps what was recommended as it was: refuses a change to its outcome, made directly on the stored data | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › keeps what was recommended as it was: refuses a change to who made it, made directly on the stored data | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › keeps what was recommended as it was: refuses its removal, made directly on the stored data | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › keeps what was recommended as it was: refuses the removal of every recommendation at once, made directly on the stored data | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › records an escalation, and how a recommendation ended, once each | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › refuses an escalation written on a recommendation that has already ended | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › nobody decides their own recommendation › is backed by the database: a recommendation cannot name its maker as the one who decided or escalated it | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review is by role › refuses a loan officer every approver’s act and the approvals list | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review is by role › refuses an approver who tries to recommend | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review is by role › refuses marco (loan operations) everything about a review | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review is by role › refuses ella (loan operations) everything about a review | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review is by role › asks a caller with no session to sign in, on every review route | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review is by role › answers marco (loan operations) "not found" for a recommended application, and lets them open it once it is approved | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review is by role › answers ella (loan operations) "not found" for a recommended application, and lets them open it once it is approved | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › lets an approver open a recommended application: applicant, values, decision, recommendation, history | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › shows an approver the latest decision with the application, and still not the decision routes | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › answers an application that has not been recommended as not found, exactly as one that does not exist | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › keeps a returned recommendation on the application, marked as returned | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › lists what awaits an approver, in the order it was recommended, with what each approver may do | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › orders two cases recommended at the same moment by their reference | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › says so in the list when a case is the caller’s own recommendation | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › approvers see what has come to them › takes a decided application off the list, and still lets the approver open it | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the application states what the caller may do › offers a loan officer RECOMMEND on a referral, and nothing once it is recommended | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the application states what the caller may do › offers a loan officer no review action on a referral made without a service, and says the decision can be run | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the application states what the caller may do › offers an approver within authority APPROVE, DECLINE and RETURN, with the amount against the limit | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the application states what the caller may do › offers an approver above authority ESCALATE and RETURN, and after the escalation RETURN only | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the application states what the caller may do › does not offer APPROVE on a recommendation to decline | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the application states what the caller may do › offers the maker of the recommendation nothing, and says why | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › the application states what the caller may do › offers only what the API then allows: every act offered succeeds or is refused for another reason than the role | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › records a recommendation as applied for | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › records an override with its reason and rationale | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › records a recommendation to decline | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › records an approval with the authority it was made under | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › records a decline by an approver with its reason and note | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › records a return with its note | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › records an escalation with both amounts, and the approval that follows from the escalated status | `apps/api/test/review.e2e-spec.ts` |
| PASS | Referral review (HTTP, real PostgreSQL) › review acts in the case history › saves an act and its entry together: without the entry, nothing is approved | `apps/api/test/review.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › an application is decided when it is submitted › approves Maria Santos automatically: 742, grade A | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › an application is decided when it is submitted › refers Joel Reyes: 612, grade C, a thin file, and recommends ₱100,000.00 | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › an application is decided when it is submitted › declines Ramon Cruz on a sanctions match, without a score | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › an application is decided when it is submitted › refers Nico Villareal for his debt: 615, grade C | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › an application is decided when it is submitted › refers Rafael Gomez for the amount alone: 707, grade B, and recommends the limit | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › an application is decided when it is submitted › shows how Maria Santos’s score is made up | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › an application is decided when it is submitted › gives every seeded decline and referral a reason code with its sentence | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the rules through the API › counts age on the Philippine date: just after midnight there, a 21st birthday has come | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the rules through the API › declines debt one centavo above half of income, and not debt at exactly half | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the rules through the API › approves at the automatic approval limit and refers one centavo above it | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › holds the inputs as they were, the policy version and every rule’s result | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › is not altered by a later change to the product | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › refuses a change to its outcome, made directly on the stored data | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › refuses its removal, made directly on the stored data | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › refuses the removal of every record at once, made directly on the stored data | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › refuses the removal of every record with its application, made directly on the stored data | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › cannot be an approval made without a service or without a score: the database refuses the row | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › the decision record › cannot share its number with another record of the same application | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a decided application read again › is the same on every read, and after signing in again: the status, the decision and the history that submitting returned | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › replaying a decision › matches for an approval, a referral and a decline, and adds nothing | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › replaying a decision › uses the stored inputs, not what is on file or in the product today | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › replaying a decision › uses the record’s own policy version, not the one now current | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › replaying a decision › matches for a record made without a service, too | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › replaying a decision › says so when a stored result is not what its stored inputs give | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › replaying a decision › refuses a record that does not exist, and an id that is not one | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › refers on a bureau outage: no score, one reason, and the record says what was missing | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › refers the same way when the bureau times out | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › refers the same way when the screening service times out | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › refers even a strong applicant on a screening outage | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › still declines on a knockout it can evaluate | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › names both services, the bureau first, when both are down | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › claims nothing else during an outage: a large amount is not mentioned | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › a service that does not answer › treats an error the bureau should never raise as no answer, and does not fail | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › decides again once the bureau is back, and keeps the first record | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › records who asked, between the two decisions the system made | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › adds another incomplete record while the bureau is still down, and may be run again | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › leaves an application submitted when the decision record cannot be stored, and decides it when run | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › leaves an application submitted when the history entry of the decision cannot be stored, and decides it when run | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › answers a submission with the decided application when another request runs the decision in between | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › is refused for an approved, a completely referred and a declined application, and for a draft | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › answers 404 for an application that does not exist, and 400 for an id that is not one | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › running a decision again › adds exactly one record when several requests to run it arrive together | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › decisions in the case history › records an approval as the system’s, marked simulated | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › decisions in the case history › records a referral with its reasons in words | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › decisions in the case history › records a decline with its reasons in words | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › decisions in the case history › carries the simulated label through the record and both stored answers | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › only loan officers see and run decisions › refuses rina reading the records, replaying one and running the decision again | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › only loan officers see and run decisions › refuses ben reading the records, replaying one and running the decision again | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › only loan officers see and run decisions › refuses marco reading the records, replaying one and running the decision again | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › only loan officers see and run decisions › refuses ella reading the records, replaying one and running the decision again | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Credit decisions (HTTP, real PostgreSQL) › only loan officers see and run decisions › asks a caller with no session to sign in, on each of the three routes | `apps/api/test/decisions.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › makes the application wait for them, with the request and its history entry | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › refuses rina with 403 and leaves the application as it was | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › refuses marco with 403 and leaves the application as it was | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › refuses ella with 403 and leaves the application as it was | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › refuses the borrower’s app with 403, and a request with no session with 401 | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › refuses a draft, an approved, a declined and a recommended application, and one referred without the credit bureau | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › answers an application that does not exist as not found, and an id that is not one as not valid | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › refuses a request that carries anything | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › asks on an application a staff member captured, and the app is told of it | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › accepts no recommendation while the statements are awaited, and offers the officer nothing | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › refuses a second request, while the first is awaited and after it was answered | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › makes one request when two are sent at once | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › a loan officer asks for bank statements › keeps the request and its analysis when an approver returns the case, and allows no second request | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › records the receipt and the analysis, and returns the application to review | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › lets the officer recommend with the reason the analysis supports, once it is back | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › does not confirm ₱95,000.00 declared against statements that average ₱78,000.00 | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › tells the borrower that statements are needed, then that they were received, and never the analysis | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › answers a report that names another customer as not found, and goes on waiting | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › answers an application that does not exist as not found, and a report that names nobody as not valid | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › refuses statements nobody asked for | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › answers a second report as the application stands, asks the service nothing and records nothing | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › records one receipt and one analysis when two reports arrive at once | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › refuses paolo on the route of the borrower’s app | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › refuses rina on the route of the borrower’s app | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › refuses marco on the route of the borrower’s app | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › the borrower’s app hands the statements over › refuses ella on the route of the borrower’s app | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › still receives the statements, records the analysis as not available, and returns the application to review | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › treats a service that does the work and never answers the same way | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › is made when the officer runs it again and the service answers | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › is refused with 503, and records nothing, while the service still gives no answer | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › may be run again by a loan officer only | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › has nothing to run again once it was made, before the statements are received, and when none were asked for | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › is not run again once the case has left review: what a recommendation and a decision rested on stays as it was | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › may be run again when an approver has returned the case to review | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an analysis that could not be made › makes one analysis when it is run again twice at once | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › statements that cover fewer months than were asked for › confirms nothing, whatever the average | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › an answer from the service that cannot be used › is treated as no answer: the statements are received, nothing of it is stored, and the analysis can be run again | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › what the database keeps › holds one request for an application, and refuses a second | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › what the database keeps › refuses to remove a request, to change who asked, to move or remove a receipt, and to change an analysis that was made | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › what the database keeps › refuses a status of waiting for statements with approved terms, and an analysis confirmed on fewer months | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services) › edition 1.0 › has none of the three routes, whoever asks, and no statements part on an application | `apps/api/test/statements.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the funds are released to the account the offer names › Maria Santos’s funds reach her account: ₱42,350.75 becomes ₱192,350.75, once | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the funds are released to the account the offer names › the booking, the stored release and the simulated service’s own record each name the account | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the funds are released to the account the offer names › the entry for the loan booked names the account by its last four characters | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the funds are released to the account the offer names › a release that names another receiving account is not stored: the booking fails, saying the answer did not agree | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the funds are released to the account the offer names › a release that names no receiving account is not stored: the booking fails, saying the answer did not agree | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the funds are released to the account the offer names › in edition 1.0 a booking, a release and a disbursement carry no receiving account, and no account is credited | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › a booking that names no receiving account › made outside edition 2.0, is not completed in edition 2.0: no service is asked, and nothing is stored or credited | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › a booking keeps its receiving account › the database refuses a change to it, and its clearing | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the loan booked costs what the borrower signed › the booked total is the quoted total | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the loan booked costs what the borrower signed › an account that adds up by itself to more is not stored, no funds are asked for, and no account is credited | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › a retried release credits the account once › the customer profile service unavailable at the credit: the booking fails at the disbursement service, and nothing is credited; the retry credits once | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › a retried release credits the account once › the credit was made and its answer lost: the booking fails with the account already credited, and the retry credits nothing more | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › a retried release credits the account once › the disbursement service timed out after releasing: one disbursement in the end, and the balance rose once | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › a retried release credits the account once › two checks at the same moment credit once | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the simulated disbursement service credits the receiving account (through its port) › a release credits the account, as "Loan proceeds", and the receipt names both accounts | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the simulated disbursement service credits the receiving account (through its port) › the same key credits once: again, and twice more together, each returns the first release | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the simulated disbursement service credits the receiving account (through its port) › no answer to the credit makes the service unavailable: no release is recorded, and the balance is unchanged | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the simulated disbursement service credits the receiving account (through its port) › a release to a receiving account that does not exist, or that is not a reference, is refused and not recorded | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the simulated disbursement service credits the receiving account (through its port) › a release without a receiving account credits nothing and calls no other service | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › the simulated disbursement service credits the receiving account (through its port) › an armed timeout credits, records the release, and does not answer | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › what the app is told about a loan › the loan in the borrower’s view: the account, the first due date, the instalment, the total and the release, each naming its provider | `apps/api/test/release.e2e-spec.ts` |
| PASS | Edition 2.0: release to the borrower’s account (HTTP, real PostgreSQL, real outside services) › what the app is told about a loan › no loan in the view before one is booked: received, offered, signed and awaiting its check | `apps/api/test/release.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › version 2 decides in edition 2.0 › Maria Santos is approved under version 2, with the two new rules not triggered | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › version 2 decides in edition 2.0 › the seeded applicants come out as they do under version 1 | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › version 2 decides in edition 2.0 › a version 2 record replays, under version 2 | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › version 2 decides in edition 2.0 › a version 1 record replays under version 1 in an edition 2.0 system | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › version 2 decides in edition 2.0 › the decision’s history entry names the version that made it | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › version 2 decides in edition 2.0 › an application from the app is decided under version 2 too | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the fraud check › a clear answer is stored in the record’s inputs, labelled simulated | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the fraud check › a flagged applicant is referred, with the score and one code | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the fraud check › an outage refers Maria Santos without a score, and the decision is run again once it is back | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the fraud check › a fraud check that stays silent refers the same way, after the waiting time | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the fraud check › a knockout still declines during an outage: Ramon Cruz, for sanctions alone | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the income check › the income on file is stored in the record’s inputs, labelled simulated, and nothing else of the profile | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the income check › exactly 10% above the income on file passes | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the income check › one centavo more refers, with the score, the grade and one code, and both incomes on the rule | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the income check › a lower declared income passes | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the income check › a customer profile outage refers, with its own code, and the decision is run again once it is back | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the income check › a customer profile service that stays silent refers the same way | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the income check › a profile service that does not know the customer is treated as no answer | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › both outside services down at once: two codes, in order | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services) › the decision record cannot be changed, as before | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Edition 1.0 decides with version 1 and asks no outside service (HTTP, real PostgreSQL) › Maria Santos’s record names v1 and holds no fraud answer and no income on file | `apps/api/test/decisions-v2.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › has every service answering normally to begin with | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › lets paolo read the settings, arm an outage and set it back | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › lets rina read the settings, arm an outage and set it back | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › lets ben read the settings, arm an outage and set it back | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › lets marco read the settings, arm an outage and set it back | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › lets ella read the settings, arm an outage and set it back | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › records who set a switch, and when | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › refuses a service it does not have, and a behaviour it does not know | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › asks a caller with no session to sign in, and arms nothing | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › uses an armed outage up on one call: the next application is decided with the bureau | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › treats a timeout as unavailable once the waiting time is over, and waits no longer | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › does not make the other service wait: only the one that timed out is missing | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › answers normally once a failure is disarmed | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › arms each service separately | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › fails exactly one of several calls that arrive together | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Simulated services: the failure switch (HTTP, real PostgreSQL) › refers exactly one of two applications submitted together while an outage is armed | `apps/api/test/simulation.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › a booking act needs an application that can be booked › answers an unknown id "not found" and a malformed id "not valid", for each act | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › a booking act needs an application that can be booked › refuses a check or a retry that carries anything | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › a booking act needs an application that can be booked › answers "not found" for an application not yet approved: referred, and then recommended | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › a booking act needs an application that can be booked › lets the status decide: approved allows the submission only, pending the check only, failed the retry only, booked none | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › a booking act needs an application that can be booked › refuses the role before the application is looked at: 403 for an id that does not exist, and for one that is not an id | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › a booking act needs an application that can be booked › checks the status before the maker: the maker of a failed booking who checks it is told "wrong state" | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking is by role › refuses an approver every booking act and the bookings list | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking is by role › refuses a loan officer every booking act and the bookings list | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking is by role › refuses a loan operations user the check, and a supervisor the submission | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking is by role › asks a caller with no session to sign in, on every booking route | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › loan operations see applications from approval onwards › lets marco open an approved application: applicant, decision, approved terms, history | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › loan operations see applications from approval onwards › lets ella open an approved application: applicant, decision, approved terms, history | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › loan operations see applications from approval onwards › shows loan operations the recommendation that was approved, and who approved it | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › loan operations see applications from approval onwards › answers loan operations "not found" for what is not approved: a draft, a referral, a recommended case, a decline | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › loan operations see applications from approval onwards › shows loan operations the latest decision with the application, and refuses them its records and its replay | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › a booked loan is shown to whoever may open the application › shows a loan officer every booked loan, and an approver the one that was recommended; neither is offered an action | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the bookings list › lists what is approved or further along, the latest change first, with the booking of each | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the bookings list › moves an application to the top when its check fails: a failed act is a change too | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the bookings list › moves an application to the top when a retry of it fails again | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the bookings list › orders two applications changed at the same moment by their reference, the higher first | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the bookings list › is empty when nothing is approved | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the bookings list › keeps a booked loan on the list | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the application states what the caller may do about booking › offers each loan operations user their act, step by step | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the application states what the caller may do about booking › tells the maker of a booking that the check is blocked as their own, only while it awaits its check | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the application states what the caller may do about booking › offers other roles nothing, whatever the status | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › the application states what the caller may do about booking › states what the system then allows: each offered act succeeds, as the user it was offered to | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a booking submitted, as the person’s | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a booking checked as the person’s, and the loan booked as the system’s, marked simulated | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a failed booking as the system’s, marked simulated, after the check | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a failure at the disbursement service in its own words | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a failure because an answer did not agree, without promising that a retry helps | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a failure because the disbursement service’s answer did not agree | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a retry as the person’s, and the loan it books as the system’s | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records a retry that fails: the request, then the failure, failed before and after | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › records nothing for a refused booking act | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › saves the loan and its entries together: when no history entry at all can be stored nothing is, and the next check books under the account already opened | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › saves the loan and its entries together: when the entry for the loan booked can be stored nothing is, and the next check books under the account already opened | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › saves a submission and its entry together: when the entry cannot be stored, no booking is made and the application stays approved | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › booking acts are recorded › saves a failure and its entries together: when the entry for the failure cannot be stored, neither the check nor the failure is | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Booking: access, the list and the history (HTTP, real PostgreSQL) › takes a booking act by its route | `apps/api/test/booking-access.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a committed change is announced › an application from the app is announced, naming the application and nothing else | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a committed change is announced › a change that is not committed is not announced: the first of two entries is recorded, the second refused, and both are undone | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a committed change is announced › nothing is announced in edition 1.0 | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › Marco Bautista is told of an application from the app, within two seconds | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › the event says nothing of what changed: no id, no reference, no name | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › paolo may listen: status 200, an event stream, and "ready" | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › rina may listen: status 200, an event stream, and "ready" | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › ben may listen: status 200, an event stream, and "ready" | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › marco may listen: status 200, an event stream, and "ready" | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › ella may listen: status 200, an event stream, and "ready" | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream of changes for staff › everyone listening is told of the same change | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › the stream is refused like any route › no session: 401, a problem document, and no stream | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › the stream is refused like any route › the borrower’s app’s identity: 403 | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › the stream is refused like any route › not in edition 1.0: 404 for a signed-in member of staff, and for nobody | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream ends and is opened again › ends by itself after its time, having said "ready"; a session that has ended cannot reopen it | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › a stream does not keep the API from stopping › an open stream is ended when the application closes, long before its time is up | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › the listener recovers › when the database ends its connection it listens again, tells every stream, and hears the next change | `apps/api/test/changes.e2e-spec.ts` |
| PASS | Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL) › the listening connection › is one for an edition 2.0 API, none for an edition 1.0 API, and gone when the API is closed | `apps/api/test/changes.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity › acts when a request carries the channel credential as bearer token | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity › is refused with 401 when the credential differs in its last character, or is missing | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity › cannot sign in: with the demo password or with the credential it is refused as an unknown username is | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity › is one user, with the same id, after the system starts a second time | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity › has no password: the database refuses to give it one, or to take a staff member’s away | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity is not staff › is refused with 403 on every staff route, those open to any staff member included | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity is not staff › refuses paolo with 403 on the channel routes, and creates nothing | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity is not staff › refuses rina with 403 on the channel routes, and creates nothing | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity is not staff › refuses marco with 403 on the channel routes, and creates nothing | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › the channel identity is not staff › refuses ella with 403 on the channel routes, and creates nothing | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › applicants are linked to core customers › each applicant carries its core customer reference | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › applicants are linked to core customers › the database refuses a second applicant for one customer | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application arrives from the app › Maria Santos applies: created, submitted by the app with the time and the terms version, and decided | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application arrives from the app › Joel Reyes applies and is referred, as he is when a loan officer submits for him | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application arrives from the app › a decision that cannot run is a server failure, leaves the application submitted, and the same key then finds it | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › an amount above the product’s limit is refused with 422, naming the amount | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › a tenor outside the limits is refused with 422, naming the tenor | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › a missing consent is refused with 422, naming that consent | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › an amount of 150000.5 is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › a tenor of "24" is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › no declared income is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › obligations of -1 is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › a consent that is not yes or no is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › no customer is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › a field the route does not know is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › a channel of its own choosing is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an application from the app meets the same rules › an unknown customer is refused with 422 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › a repeat returns the first application: one application, one decision, no new history entry | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › a repeat for the same customer with other content still returns the first, as it was made | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › a key already used for another customer is refused with 409, and tells nothing of that customer’s application | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › two customers sending one key at the same moment: one application is made, and the other customer is refused | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › four requests with one key at the same moment make one application, with one decision | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › another key makes another application | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › a request without a key is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › a key of 101 characters is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › a key holding the character "é" is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › a key of 100 characters, with a space in it, is accepted | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › a repeated safe-retry key creates nothing › the database refuses a second application with one key | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › every application records its channel › a loan officer’s application is staff-assisted, in the list and when opened | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › every application records its channel › the list shows both channels | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › every application records its channel › the channel, and the key, cannot be changed | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › every application records its channel › a loan officer cannot set the channel: the request is refused with 400 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › every application records its channel › the database refuses a channel it does not know, a key on a staff member’s application, and an app’s without one | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › what the app is told about a customer’s applications › the borrower status follows the application, and the newest comes first | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › what the app is told about a customer’s applications › nothing of the decision is told: no score, grade, code, rule, recommendation or staff member’s name | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › what the app is told about a customer’s applications › a staff member’s submitted application is listed, and a draft is not | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › what the app is told about a customer’s applications › another customer’s applications are not listed | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › what the app is told about a customer’s applications › an unknown customer has no list: 404 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an arrival is recorded › as one entry, by the app under its name and role, followed by the decision | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › an arrival is recorded › an application and its entry are saved together | `apps/api/test/channel.e2e-spec.ts` |
| PASS | The channel: an application from the app (HTTP, real PostgreSQL) › GET /api/health states the edition 2.0 | `apps/api/test/channel.e2e-spec.ts` |
| PASS | Edition 1.0 has none of the channel (HTTP, real PostgreSQL) › GET /api/health states the edition 1.0 when none is given | `apps/api/test/channel.e2e-spec.ts` |
| PASS | Edition 1.0 has none of the channel (HTTP, real PostgreSQL) › answers every channel route with 404, whoever calls and whatever the request carries | `apps/api/test/channel.e2e-spec.ts` |
| PASS | Edition 1.0 has none of the channel (HTTP, real PostgreSQL) › has no channel identity: five users, none of them the app | `apps/api/test/channel.e2e-spec.ts` |
| PASS | Edition 1.0 has none of the channel (HTTP, real PostgreSQL) › returns applicants and applications as it always did, and stores every application as staff-assisted | `apps/api/test/channel.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › exist once the API has started | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › accept a well-formed draft and a well-formed submitted application | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a status that is not known | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse an amount of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a tenor of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse an income of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse negative obligations | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a draft that claims a submission time | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a submitted application with no submitter | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a submitted application with no terms version | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a submitted application with no amount | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a submitted application with obligations never entered | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a submitted application missing a consent | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a second application with the same reference | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › accept the status REFERRED, with everything a submission records and no approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › accept the status DECLINED, with everything a submission records and no approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › accept the status RECOMMENDED, with everything a submission records and no approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › accept the status ESCALATED, with everything a submission records and no approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › accept the status AUTO_APPROVED, with its approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › accept the status APPROVED, with its approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse an approved application with no approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse an automatically approved application with no approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse approved terms on an application that is only referred | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse approved terms on a declined application | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse approved terms with the rate missing | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse approved terms with the grade missing | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse an approved amount of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse an approved tenor of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a negative approved rate | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse an approved grade that has no rate | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › applications › refuse a decided application that was never submitted | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › accept a scored record, and a record made without a score | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a number of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse an outcome that is not known | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a grade that is not known | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a score with no grade | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a grade with no score | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse an approval made without a service | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse an approval with no score | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a second record with the same number for one application | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a record for an application that does not exist | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a change once written | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse a removal once written | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse being emptied once written | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › decision records › refuse being emptied together with its application once written | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › accept an approval, a decline, and how each ended | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse a number of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an outcome that is not known | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an approval with no amount | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an approval with no tenor | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse a decline that carries terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an amount of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an override with no reason code | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an override with no rationale | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse a decline that is not marked as an override | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an escalation with no time | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an ending that is not known | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse an ending with nobody who decided it | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse somebody who decided it, with no ending | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse a return with no note | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse a decline by an approver with no reason code | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse its maker as the one who decided it | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse its maker as the one who escalated it | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse a second recommendation with the same number for one application | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › refuse a recommendation for an application or a decision that does not exist | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › recommendations › carry the tenant identifier | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › accept a booking, a checked booking that failed, and a whole booked loan | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with an amount of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a tenor of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a rate below zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a checker with no time | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with an attempt with no check | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a check with no attempt | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a count of attempts below zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with its maker as its checker | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a failure with no time | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a failure at a service it does not ask | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a failure of a kind that is not known | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a failure in a mode that is not one | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking with a failure with no attempt | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a booking for an application or by a user that does not exist | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a loan account with a total that is not the principal plus the interest | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a loan account with a principal of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a loan account with interest below zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a loan account with a mode that is not one | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse an instalment with an amount that is not the sum of its parts | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse an instalment with a principal part below zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse an instalment with an interest part below zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse an instalment with a number of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a second instalment with the same number for one account | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a disbursement with an amount of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse a disbursement with a mode that is not one | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › carry the tenant identifier, on every one of the four tables and on the simulators’ two | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse an application that is BOOKING_PENDING_CHECK (awaiting its booking check) without approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse an application that is BOOKING_FAILED (with a failed booking) without approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › bookings, loan accounts, instalments and disbursements › refuse an application that is BOOKED (booked) without approved terms | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › simulator settings › hold one row for each simulated service, answering normally | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › simulator settings › refuse a service that is not one of the simulated ones | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › simulator settings › refuse a behaviour that is not known | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › simulator settings › refuse a second row for one service | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › simulator settings › refuse a user who does not exist | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › products and applicants › refuse a second product with the same code | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › products and applicants › refuse a product with a maximum amount below the minimum | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › products and applicants › refuse a product with a maximum tenor below the minimum | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › products and applicants › refuse a product with an automatic approval limit of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › products and applicants › refuse a second applicant with the same reference | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › products and applicants › refuse an applicant with an income of zero | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › products and applicants › refuse an applicant with negative obligations | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Lending tables (real PostgreSQL) › store every record with the tenant identifier | `apps/api/test/lending-schema.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › creating a draft › creates a draft holding exactly what the loan officer entered | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › creating a draft › accepts a partial draft: an applicant and a product, nothing else | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › creating a draft › gives a second application for the same applicant a different, later reference | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › creating a draft › refuses an applicant that does not exist | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › creating a draft › refuses a product that does not exist | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses an amount that is a fraction of a centavo | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses an amount that is text | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses an amount that is a negative number | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a tenor of 24.5 | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a tenor of -1 | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a declared income of -1 | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses obligations of -1 | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a declared income of zero as soon as it is entered | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses to change a draft’s income to zero, and keeps the income it had | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a declared income of 100000000001 centavos as too large to be real | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses an amount of 100000000001 centavos as too large to be real | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses obligations of 100000000001 centavos as too large to be real | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a tenor of 1201 months as too large to be real | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a consent that is not true or false | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses an applicant id that is not an id | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › values must be well formed (400) › refuses a field the request does not define, such as a status | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › refuses ₱19,999.99, one centavo below the minimum, and states the limit | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › refuses ₱500,000.01, one centavo above the maximum | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › refuses a tenor of 5 months | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › refuses a tenor of 37 months | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › treats an amount or a tenor of zero as outside the limits, not as malformed | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › treats the largest well-formed amount and tenor as a matter for the limits | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › reports both when the amount and the tenor are both wrong | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › accepts the limits themselves | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › refuses a change that breaks a limit, and changes nothing | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › applies the limits in force when the application is submitted | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › amounts and tenors stay within the product’s limits (422) › checks the limits in force on a real change, and not on a save that changes nothing | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › changing a draft › lets a loan officer complete a partial draft | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › changing a draft › changes only what is sent | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › changing a draft › clears a value sent as null | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › changing a draft › does not let the applicant be changed | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › changing a draft › refuses to change an application that has been submitted | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › submitting › submits a complete draft, recording who, when and the terms version | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › submitting › records no submitter, time or terms version on a draft, whatever is ticked | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › submitting › accepts obligations of zero as a complete answer | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › submitting › refuses an incomplete draft, listing exactly what is missing | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › submitting › lists every item of an empty draft | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › submitting › refuses a second submission and keeps the first one’s time | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › submitting › lets exactly one of several simultaneous submissions succeed, every time | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › reading › lists applications newest first, with what the list shows | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › reading › returns a draft unchanged after signing out and in again | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › reading › answers 404 for an application that does not exist, whatever is asked of it | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › reading › refuses an application id that is not an id | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › only loan officers capture applications › refuses an approver who tries to create an application | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › only loan officers capture applications › refuses loan operations changing or submitting a draft, and leaves it alone | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › only loan officers capture applications › refuses marco (loan operations) the list, and answers a draft as not found | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › only loan officers capture applications › refuses ella (loan operations) the list, and answers a draft as not found | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › only loan officers capture applications › refuses rina (approver) the list, and answers an application not yet recommended as not found | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › only loan officers capture applications › refuses ben (approver) the list, and answers an application not yet recommended as not found | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Loan applications (HTTP, real PostgreSQL) › only loan officers capture applications › asks a caller with no session to sign in | `apps/api/test/applications.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › reads a table that covers the whole API, and every role | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as paolo (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as rina (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as ben (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as marco (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as ella (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as nobody (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/health › as paolo (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/health › as rina (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/health › as ben (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/health › as marco (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/health › as ella (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/health › as nobody (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/products › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/products › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/products › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/products › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/products › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/products › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applicants › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applicants › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applicants › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applicants › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applicants › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applicants › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as paolo (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as rina (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as ben (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as marco (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as ella (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as nobody (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/approvals › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/approvals › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/approvals › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/approvals › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/approvals › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/approvals › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as paolo (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as rina (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as ben (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as marco (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as ella (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as nobody (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as paolo (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as rina (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as ben (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as marco (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as ella (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as nobody (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as paolo (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as rina (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as ben (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as marco (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as ella (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as nobody (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as paolo (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as rina (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as ben (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as marco (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as ella (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as nobody (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/bookings › as paolo (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/bookings › as rina (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/bookings › as ben (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/bookings › as marco (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/bookings › as ella (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/bookings › as nobody (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/simulation › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/simulation › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/simulation › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/simulation › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/simulation › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/simulation › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as paolo (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as rina (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as ben (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as marco (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as ella (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as nobody (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as paolo (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as rina (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as ben (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as marco (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as ella (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as nobody (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as paolo (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as rina (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as ben (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as marco (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as ella (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as nobody (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/changes › as paolo (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/changes › as rina (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/changes › as ben (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/changes › as marco (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/changes › as ella (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/changes › as nobody (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 1.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › reads a table that covers the whole API, and every role | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as paolo (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as rina (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as ben (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as marco (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as ella (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as nobody (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-in › as app (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/auth/sign-out › as app (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/auth/me › as app (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/health › as paolo (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/health › as rina (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/health › as ben (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/health › as marco (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/health › as ella (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/health › as nobody (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/health › as app (the README says: anyone) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/products › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/products › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/products › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/products › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/products › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/products › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/products › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applicants › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applicants › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applicants › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applicants › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applicants › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applicants › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applicants › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as paolo (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as rina (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as ben (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as marco (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as ella (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as nobody (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id › as app (the README says: loan officer; approver, once it has been recommended; loan operations and loan operations supervisor, once it is approved) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PATCH /api/applications/:id › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/submit › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decision › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/applications/:id/decisions › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/decisions/:id/replay › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as paolo (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as rina (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as ben (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as marco (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as ella (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as nobody (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/recommendation › as app (the README says: loan officer) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/approve › as app (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/decline › as app (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/return › as app (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/escalate › as app (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/approvals › as paolo (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/approvals › as rina (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/approvals › as ben (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/approvals › as marco (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/approvals › as ella (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/approvals › as nobody (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/approvals › as app (the README says: approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as paolo (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as rina (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as ben (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as marco (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as ella (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as nobody (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/review/reason-codes › as app (the README says: loan officer, approver) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as paolo (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as rina (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as ben (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as marco (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as ella (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as nobody (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking › as app (the README says: loan operations) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as paolo (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as rina (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as ben (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as marco (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as ella (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as nobody (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/check › as app (the README says: loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as paolo (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as rina (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as ben (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as marco (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as ella (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as nobody (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/booking/retry › as app (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/bookings › as paolo (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/bookings › as rina (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/bookings › as ben (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/bookings › as marco (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/bookings › as ella (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/bookings › as nobody (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/bookings › as app (the README says: loan operations, loan operations supervisor) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/simulation › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/simulation › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/simulation › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/simulation › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/simulation › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/simulation › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/simulation › as app (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as paolo (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as rina (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as ben (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as marco (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as ella (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as nobody (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › PUT /api/simulation/:service › as app (the README says: any signed-in user) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications › as app (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/offer/acceptance › as app (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as paolo (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as rina (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as ben (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as marco (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as ella (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as nobody (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/offer › as app (the README says: loan operations, loan operations supervisor, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as paolo (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as rina (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as ben (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as marco (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as ella (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as nobody (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-request › as app (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/channel/applications/:id/statements › as app (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as paolo (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as rina (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as ben (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as marco (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as ella (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as nobody (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › POST /api/applications/:id/statement-analysis › as app (the README says: loan officer, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/changes › as paolo (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/changes › as rina (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/changes › as ben (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/changes › as marco (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/changes › as ella (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/changes › as nobody (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/changes › as app (the README says: any signed-in user, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as paolo (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as rina (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as ben (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as marco (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as ella (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as nobody (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Access: every route, as every role, in edition 2.0 (HTTP, real PostgreSQL) › GET /api/channel/customers/:customerReference/applications › as app (the README says: the borrower's app, in edition 2.0 only) | `apps/api/test/access-matrix.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › opens an account and returns its schedule, labelled as simulated | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › opens a different account for a different key, each with a reference of LN- and six digits | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › keeps what it opened in a table of its own, with the tenant identifier | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses a tenor of zero, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses a principal of zero, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses a principal of 1000.5 centavos, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses a rate of -1, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses a rate of 1.5, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses a tenor of 601 months, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses the opening date 2027-02-30, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses the opening date 1 December 2026, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses the opening date 2200-01-01, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses terms whose interest cannot be calculated exactly, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses terms whose total to repay cannot be held exactly, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses a principal that cannot be held exactly, at a rate of zero, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated core banking › refuses no idempotency key, and opens no account | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › the simulated core is idempotent › returns the same account for the same key, and holds one | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › the simulated core is idempotent › opens one account when four requests with one key arrive together, and none fails | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › the simulated core is idempotent › returns the account as first opened when the same key comes with a later opening date | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › the simulated core is idempotent › returns the account as first opened when the same key comes with other terms | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › releases the funds once per key: the second answer, a day later, is the first release | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › gives each key its own reference, of DSB- and six digits | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › releases the funds once when four requests with one key arrive together, and none fails | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › refuses an amount of zero, and releases nothing | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › refuses an amount of 1000.5 centavos, and releases nothing | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › refuses an amount that cannot be held exactly, and releases nothing | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › refuses an amount for no account, and releases nothing | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › simulated disbursement › refuses no idempotency key, and releases nothing | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › an armed failure › core banking: an outage opens nothing, and a timeout opens the account and gives no answer | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › an armed failure › disbursement: an outage releases nothing, and a timeout releases the funds and gives no answer | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › an armed failure › is used up by one call: the call after an outage is answered | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › an armed failure › at core banking is used up by a call for a key already used: that call fails although the account exists, and the next returns it | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Simulated core banking and disbursement (real PostgreSQL) › an armed failure › at one service leaves the other alone | `apps/api/test/booking-simulators.e2e-spec.ts` |
| PASS | Migrations can be undone and applied again (real PostgreSQL) › gives an application approved before the review existed its approved terms, from its decision | `apps/api/test/migrations.e2e-spec.ts` |
| PASS | Migrations can be undone and applied again (real PostgreSQL) › undoes booking with booked loans in place: each application is approved again, and booking can be done again | `apps/api/test/migrations.e2e-spec.ts` |
| PASS | Migrations can be undone and applied again (real PostgreSQL) › undoes the statement requests, the receiving accounts, the offers and the channel intake with an edition 1.0 loan booked, and applies them again | `apps/api/test/migrations.e2e-spec.ts` |
| PASS | Migrations can be undone and applied again (real PostgreSQL) › undoes the decision records and everything after, keeps the application, and applies it all again | `apps/api/test/migrations.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › every change is recorded › records the creation: who, what, the status after, and when | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › every change is recorded › records a change with each old and new value, and nothing else | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › every change is recorded › records nothing for a save that changes nothing | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › every change is recorded › records the submission, with the consents and the terms version | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › every change is recorded › returns the entries in the order they happened, each numbered higher than the last | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › records nothing for a request that is refused | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › does not make the change when its history entry cannot be stored | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › history is permanent › refuses a change to an entry made directly on the stored data | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › history is permanent › refuses the removal of an entry made directly on the stored data | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › history is permanent › refuses to be emptied on its own | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › history is permanent › refuses to be emptied together with the applications | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › history is permanent › refuses to be emptied by emptying the applications it belongs to | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | Case history (HTTP, real PostgreSQL) › history is permanent › offers no route that changes or removes an entry | `apps/api/test/case-history.e2e-spec.ts` |
| PASS | README (API section) › lists exactly the routes the API serves | `apps/api/test/readme.e2e-spec.ts` |
| PASS | README (API section) › names every refusal type the API can answer with | `apps/api/test/readme.e2e-spec.ts` |
| PASS | README (API section) › names every reason code a decision can give | `apps/api/test/readme.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › seeded staff users › lets every seeded user sign in, with their name, role and limit | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › seeded staff users › still has the same five users, with the same ids, after starting a second time | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › seeded staff users › never puts password data in a response | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sign-in › signs a loan officer in with no authority limit | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sign-in › returns each approver's authority limit in centavos | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sign-in › refuses a wrong password and issues no session | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sign-in › answers an unknown username exactly as it answers a wrong password | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sign-in › refuses a request with no password, naming the field | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sign-in › refuses a request with a field it does not know, naming the field | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sessions › refuses a request without a session | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sessions › refuses a session token that was never issued | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sessions › returns the signed-in user | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sessions › ends the session on sign-out | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Staff access (HTTP, real PostgreSQL) › sessions › refuses a session that has expired | `apps/api/test/staff-access.e2e-spec.ts` |
| PASS | Seeded product and applicants (HTTP, real PostgreSQL) › the Personal Loan product › is the only product, with its limits in centavos and months | `apps/api/test/catalogue.e2e-spec.ts` |
| PASS | Seeded product and applicants (HTTP, real PostgreSQL) › the Personal Loan product › cannot be read by loan operations | `apps/api/test/catalogue.e2e-spec.ts` |
| PASS | Seeded product and applicants (HTTP, real PostgreSQL) › the applicants › are the five seeded ones, in reference order | `apps/api/test/catalogue.e2e-spec.ts` |
| PASS | Seeded product and applicants (HTTP, real PostgreSQL) › the applicants › carry what is on file for each of them | `apps/api/test/catalogue.e2e-spec.ts` |
| PASS | Seeded product and applicants (HTTP, real PostgreSQL) › the applicants › cannot be listed by an approver | `apps/api/test/catalogue.e2e-spec.ts` |
| PASS | Seeded product and applicants (HTTP, real PostgreSQL) › puts the seeded values back when it starts again | `apps/api/test/catalogue.e2e-spec.ts` |
| PASS | Seeded product and applicants (HTTP, real PostgreSQL) › still has one product and five applicants, with the same ids, after starting a second time | `apps/api/test/catalogue.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › refuses a route with no access rule, even for a signed-in approver | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › refuses a loan officer on a route for approvers only | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › lets an approver through on a route for approvers only | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › asks an anonymous caller to sign in before saying anything about the route | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › applies a rule declared on a controller to a route with none of its own | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › a mistaken @Public() cannot open a route › treats a route marked both public and restricted as restricted | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › a mistaken @Public() cannot open a route › treats a route marked public inside a role-restricted controller as restricted | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › a mistaken @Public() cannot open a route › ignores @Public() on a controller class: its restricted route stays restricted | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › a mistaken @Public() cannot open a route › ignores @Public() on a controller class: its undeclared route is refused | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | Access is denied by default (HTTP, real PostgreSQL) › keeps the health check open without a session | `apps/api/test/access-rules.e2e-spec.ts` |
| PASS | API reference (HTTP, real PostgreSQL) › is served in the local environment, and describes the sign-in route | `apps/api/test/api-docs.e2e-spec.ts` |
| PASS | API reference (HTTP, real PostgreSQL) › does not exist in the demo environment | `apps/api/test/api-docs.e2e-spec.ts` |
| PASS | API reference (HTTP, real PostgreSQL) › does not exist in the test environment | `apps/api/test/api-docs.e2e-spec.ts` |
| PASS | Session lifetime (HTTP, real PostgreSQL) › issues a session that expires exactly eight hours after sign-in | `apps/api/test/session-lifetime.e2e-spec.ts` |
| PASS | Session lifetime (HTTP, real PostgreSQL) › accepts the session until the last millisecond before it expires | `apps/api/test/session-lifetime.e2e-spec.ts` |
| PASS | Session lifetime (HTTP, real PostgreSQL) › refuses the session from the moment it expires | `apps/api/test/session-lifetime.e2e-spec.ts` |
| PASS | Session lifetime (HTTP, real PostgreSQL) › removes expired sessions the next time anyone signs in | `apps/api/test/session-lifetime.e2e-spec.ts` |
| PASS | Requests refused before a route is reached (HTTP) › answers a body that is not valid JSON with a 400 problem document | `apps/api/test/request-errors.e2e-spec.ts` |
| PASS | Requests refused before a route is reached (HTTP) › answers a field containing the NUL character with a 400 naming the field, not a server error | `apps/api/test/request-errors.e2e-spec.ts` |
| PASS | Requests refused before a route is reached (HTTP) › answers a body nested thousands of levels deep with a 400, not a server error | `apps/api/test/request-errors.e2e-spec.ts` |
| PASS | Requests refused before a route is reached (HTTP) › answers a body over the size limit with a 413 problem document, not a server error | `apps/api/test/request-errors.e2e-spec.ts` |
| PASS | Rate limiting (HTTP, real PostgreSQL) › refuses the sixth health check in a minute when the limit is five | `apps/api/test/rate-limit.e2e-spec.ts` |
| PASS | API foundation (HTTP, real PostgreSQL) › GET /api/health reports ok when the database is reachable | `apps/api/test/health.e2e-spec.ts` |
| PASS | API foundation (HTTP, real PostgreSQL) › answers an unknown route with an RFC 9457 problem document | `apps/api/test/health.e2e-spec.ts` |
| PASS | Database schema management (real PostgreSQL) › never lets the ORM alter tables from entity classes: synchronize is off | `apps/api/test/database.e2e-spec.ts` |
| PASS | Database schema management (real PostgreSQL) › runs the migration runner when the API starts | `apps/api/test/database.e2e-spec.ts` |
| PASS | API start-up configuration › refuses to start with an environment name it does not know | `apps/api/test/configuration.e2e-spec.ts` |
| PASS | API start-up configuration › refuses to start with an empty DATABASE_URL | `apps/api/test/configuration.e2e-spec.ts` |
| PASS | The helper that starts the outside services (real processes) › starts the three, each on an address of its own, and each answers its health | `apps/api/test/outside-services.e2e-spec.ts` |
| PASS | The helper that starts the outside services (real processes) › sets a failure through a service’s own control, and sets every one back together | `apps/api/test/outside-services.e2e-spec.ts` |
| PASS | The helper that starts the outside services (real processes) › stops them: nothing listens where they were | `apps/api/test/outside-services.e2e-spec.ts` |

### System: edition 1.0

| Result | Test | File |
|---|---|---|
| PASS | [desktop] API: foundation › health reports ok, a reachable database and simulated external services | `qa/tests/api-foundation.api.spec.ts` |
| PASS | [desktop] API: foundation › an unknown route is answered with an RFC 9457 problem document | `qa/tests/api-foundation.api.spec.ts` |
| PASS | [desktop] API: foundation › an error response carries no stack trace or internal detail | `qa/tests/api-foundation.api.spec.ts` |
| PASS | [desktop] API: foundation › the API reference page is served | `qa/tests/api-foundation.api.spec.ts` |
| PASS | [desktop] API: foundation › the API reference describes the endpoints that exist | `qa/tests/api-foundation.api.spec.ts` |
| PASS | [desktop] Staff console: capturing an application › starts from what is on file for the applicant, and states the product's limits | `qa/tests/capture.ui.spec.ts` |
| PASS | [phone] Staff console: capturing an application › starts from what is on file for the applicant, and states the product's limits | `qa/tests/capture.ui.spec.ts` |
| PASS | [desktop] Staff console: capturing an application › points out an amount that is not one at its field, and saves nothing | `qa/tests/capture.ui.spec.ts` |
| PASS | [phone] Staff console: capturing an application › points out an amount that is not one at its field, and saves nothing | `qa/tests/capture.ui.spec.ts` |
| PASS | [desktop] Staff console: capturing an application › saves a draft, and shows it unchanged after signing out and in again | `qa/tests/capture.ui.spec.ts` |
| PASS | [phone] Staff console: capturing an application › saves a draft, and shows it unchanged after signing out and in again | `qa/tests/capture.ui.spec.ts` |
| PASS | [desktop] Staff console: capturing an application › changes a draft, and records the change in the case history | `qa/tests/capture.ui.spec.ts` |
| PASS | [phone] Staff console: capturing an application › changes a draft, and records the change in the case history | `qa/tests/capture.ui.spec.ts` |
| PASS | [desktop] Staff console: capturing an application › refuses an amount above the product's limit, naming the limit, and keeps what was typed | `qa/tests/capture.ui.spec.ts` |
| PASS | [phone] Staff console: capturing an application › refuses an amount above the product's limit, naming the limit, and keeps what was typed | `qa/tests/capture.ui.spec.ts` |
| PASS | [desktop] Staff console: capturing an application › does not submit an incomplete draft: it lists what is missing, and the draft stays a draft | `qa/tests/capture.ui.spec.ts` |
| PASS | [phone] Staff console: capturing an application › does not submit an incomplete draft: it lists what is missing, and the draft stays a draft | `qa/tests/capture.ui.spec.ts` |
| PASS | [desktop] Corrections to the console (edition 1.0) › an income of zero is refused in plain words at its field, and nothing is saved | `qa/tests/corrections.ui.spec.ts` |
| PASS | [phone] Corrections to the console (edition 1.0) › an income of zero is refused in plain words at its field, and nothing is saved | `qa/tests/corrections.ui.spec.ts` |
| PASS | [desktop] Corrections to the console (edition 1.0) › a table wider than the screen says that it scrolls, and the page itself never scrolls sideways | `qa/tests/corrections.ui.spec.ts` |
| PASS | [phone] Corrections to the console (edition 1.0) › a table wider than the screen says that it scrolls, and the page itself never scrolls sideways | `qa/tests/corrections.ui.spec.ts` |
| PASS | [desktop] Failure and retry › shows the four simulated services, and says on every page when a failure is armed | `qa/tests/failure.ui.spec.ts` |
| PASS | [phone] Failure and retry › shows the four simulated services, and says on every page when a failure is armed | `qa/tests/failure.ui.spec.ts` |
| PASS | [desktop] Failure and retry › refers an application when the credit bureau is down, and decides it when the decision is run again | `qa/tests/failure.ui.spec.ts` |
| PASS | [phone] Failure and retry › refers an application when the credit bureau is down, and decides it when the decision is run again | `qa/tests/failure.ui.spec.ts` |
| PASS | [desktop] Failure and retry › fails a booking safely when core banking times out, and a retry books it under the same account | `qa/tests/failure.ui.spec.ts` |
| PASS | [phone] Failure and retry › fails a booking safely when core banking times out, and a retry books it under the same account | `qa/tests/failure.ui.spec.ts` |
| PASS | [desktop] Failure and retry › fails a booking when the disbursement service is down, and the booking's maker may retry it | `qa/tests/failure.ui.spec.ts` |
| PASS | [phone] Failure and retry › fails a booking when the disbursement service is down, and the booking's maker may retry it | `qa/tests/failure.ui.spec.ts` |
| PASS | [desktop] Edition 1.0: none of edition 2.0's look › Paolo Tan's pages have the header of links they always had, and nothing of the prototype's look | `qa/tests/frame.ui.spec.ts` |
| PASS | [phone] Edition 1.0: none of edition 2.0's look › Paolo Tan's pages have the header of links they always had, and nothing of the prototype's look | `qa/tests/frame.ui.spec.ts` |
| PASS | [desktop] Edition 1.0: none of edition 2.0's look › a view named in the address changes nothing: the whole list is shown | `qa/tests/frame.ui.spec.ts` |
| PASS | [phone] Edition 1.0: none of edition 2.0's look › a view named in the address changes nothing: the whole list is shown | `qa/tests/frame.ui.spec.ts` |
| PASS | [desktop] Edition 1.0: none of edition 2.0's look › the sign-in page is as it was | `qa/tests/frame.ui.spec.ts` |
| PASS | [phone] Edition 1.0: none of edition 2.0's look › the sign-in page is as it was | `qa/tests/frame.ui.spec.ts` |
| PASS | [desktop] Journey: a loan approved automatically and booked (Maria Santos) › goes from application to a booked loan, with exact amounts | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [phone] Journey: a loan approved automatically and booked (Maria Santos) › goes from application to a booked loan, with exact amounts | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [desktop] Journey: a loan approved automatically and booked (Maria Santos) › replays a stored decision and is told it matches | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [phone] Journey: a loan approved automatically and booked (Maria Santos) › replays a stored decision and is told it matches | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [desktop] Journey: a loan approved automatically and booked (Maria Santos) › declines Ramon Cruz at once, with the reason, and offers nothing further | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [phone] Journey: a loan approved automatically and booked (Maria Santos) › declines Ramon Cruz at once, with the reason, and offers nothing further | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [desktop] Journey: a loan approved automatically and booked (Maria Santos) › refuses a second check of a loan already booked, and leaves one loan | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [phone] Journey: a loan approved automatically and booked (Maria Santos) › refuses a second check of a loan already booked, and leaves one loan | `qa/tests/journey-approved.ui.spec.ts` |
| PASS | [desktop] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › goes from referral to a booked loan whose last instalment takes the remainder | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [phone] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › goes from referral to a booked loan whose last instalment takes the remainder | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [desktop] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › blocks an approver above their authority, who escalates, and a higher authority approves | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [phone] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › blocks an approver above their authority, who escalates, and a higher authority approves | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [desktop] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › lets an approver decline with a reason and a note, which the history keeps | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [phone] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › lets an approver decline with a reason and a note, which the history keeps | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [desktop] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › lets an approver return a case to the loan officer, who can recommend again | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [phone] Journey: a referred loan, reviewed, approved and booked (Joel Reyes) › lets an approver return a case to the loan officer, who can recommend again | `qa/tests/journey-referred.ui.spec.ts` |
| PASS | [desktop] Edition 1.0: no stream of changes › the console asks for no stream, on the Bookings list or anywhere else | `qa/tests/live.ui.spec.ts` |
| PASS | [phone] Edition 1.0: no stream of changes › the console asks for no stream, on the Bookings list or anywhere else | `qa/tests/live.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › sends a visitor without a session to the sign-in page | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › sends a visitor without a session to the sign-in page | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › refuses a wrong password, and says so without saying which part was wrong | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › refuses a wrong password, and says so without saying which part was wrong | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › signs Paolo Tan in as Loan officer, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › signs Paolo Tan in as Loan officer, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › signs Rina Aquino in as Approver, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › signs Rina Aquino in as Approver, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › signs Ben Castro in as Approver, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › signs Ben Castro in as Approver, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › signs Marco Bautista in as Loan operations, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › signs Marco Bautista in as Loan operations, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › signs Ella Reyes in as Loan operations supervisor, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › signs Ella Reyes in as Loan operations supervisor, and offers what that role works on | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › lets a user sign in by choosing their name from the list of demo users | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › lets a user sign in by choosing their name from the list of demo users | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › ends the session on signing out: the console asks to sign in again | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › ends the session on signing out: the console asks to sign in again | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: signing in › tells a role that a page is not its own, and shows it no data | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [phone] Staff console: signing in › tells a role that a page is not its own, and shows it no data | `qa/tests/sign-in.ui.spec.ts` |
| PASS | [desktop] Staff console: system status › opens on the staff console | `qa/tests/system-status.ui.spec.ts` |
| PASS | [phone] Staff console: system status › opens on the staff console | `qa/tests/system-status.ui.spec.ts` |
| PASS | [desktop] Staff console: system status › replaces the loading placeholder with the status | `qa/tests/system-status.ui.spec.ts` |
| PASS | [phone] Staff console: system status › replaces the loading placeholder with the status | `qa/tests/system-status.ui.spec.ts` |
| PASS | [desktop] Staff console: system status › shows that the API and its database are reachable | `qa/tests/system-status.ui.spec.ts` |
| PASS | [phone] Staff console: system status › shows that the API and its database are reachable | `qa/tests/system-status.ui.spec.ts` |
| PASS | [desktop] Staff console: system status › says plainly that external services are simulated | `qa/tests/system-status.ui.spec.ts` |
| PASS | [phone] Staff console: system status › says plainly that external services are simulated | `qa/tests/system-status.ui.spec.ts` |
| PASS | [desktop] Staff console: system status › names the environment it is running in | `qa/tests/system-status.ui.spec.ts` |
| PASS | [phone] Staff console: system status › names the environment it is running in | `qa/tests/system-status.ui.spec.ts` |
| PASS | [desktop] Staff console: system status › shows when the status was checked, as a date and time | `qa/tests/system-status.ui.spec.ts` |
| PASS | [phone] Staff console: system status › shows when the status was checked, as a date and time | `qa/tests/system-status.ui.spec.ts` |
| PASS | [desktop] Staff console: system status › fits the screen without scrolling sideways | `qa/tests/system-status.ui.spec.ts` |
| PASS | [phone] Staff console: system status › fits the screen without scrolling sideways | `qa/tests/system-status.ui.spec.ts` |

### System: edition 2.0

| Result | Test | File |
|---|---|---|
| PASS | [v2-desktop] The borrower's app (simulated) › says what it is, with Maria Santos signed in, and fits the screen on every screen | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › says what it is, with Maria Santos signed in, and fits the screen on every screen | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › calls only the loan microservice, and holds no credential | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › calls only the loan microservice, and holds no credential | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › switches to Joel Reyes, shows his account and none of Maria Santos's applications, and remembers him | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › switches to Joel Reyes, shows his account and none of Maria Santos's applications, and remembers him | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › Maria Santos applies: the page says only that it was received, and the application is in the staff console, from the app | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › Maria Santos applies: the page says only that it was received, and the application is in the staff console, from the app | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › a staff member's application reads as staff-assisted in the console of edition 2.0 | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › a staff member's application reads as staff-assisted in the console of edition 2.0 | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › an amount outside the limits is refused in lending's words, and nothing is created | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › an amount outside the limits is refused in lending's words, and nothing is created | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › Apply waits for the three consents: it cannot be pressed until they are ticked, says what it waits for, and makes no application | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › Apply waits for the three consents: it cannot be pressed until they are ticked, says what it waits for, and makes no application | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › applying again after the loan service gave no answer makes one application, and a new visit makes another | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › applying again after the loan service gave no answer makes one application, and a new visit makes another | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › tells Joel Reyes when his application is received, and counts what is not yet seen | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › tells Joel Reyes when his application is received, and counts what is not yet seen | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › tells Maria Santos twice when her application is approved and offered at once, without covering what she presses next | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › tells Maria Santos twice when her application is approved and offered at once, without covering what she presses next | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › reports the customer profile service as unavailable (503), creates nothing, and succeeds on the next try | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › reports the customer profile service as unavailable (503), creates nothing, and succeeds on the next try | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › reports the customer profile service as not answering (504) | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › reports the customer profile service as not answering (504) | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › reports the loan service itself as unavailable (503), and creates nothing | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › reports the loan service itself as unavailable (503), and creates nothing | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated) › the simulation screen shows three services, sets a failure and sets it back, and the page does not use a failure up by refreshing | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated) › the simulation screen shows three services, sets a failure and sets it back, and the page does not use a failure up by refreshing | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] The borrower's app (simulated): a keyboard and a screen reader › the page asks for news every three seconds without taking the focus, and names the unseen count on the bell | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] The borrower's app (simulated): a keyboard and a screen reader › the page asks for news every three seconds without taking the focus, and names the unseen count on the bell | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] One command starts both systems › each system states its edition, every service answers its health, and the page is served | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] One command starts both systems › each system states its edition, every service answers its health, and the page is served | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] One command starts both systems › the two systems share no application, and edition 1.0 shows no edition and no channel | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-phone] One command starts both systems › the two systems share no application, and edition 1.0 shows no edition and no channel | `qa/tests/borrower-app.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › F3: a staff-assisted application with an income mismatch is referred, recommended, stopped at Ben Castro's authority, escalated, approved by Rina Aquino, signed in the app and released to the account | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › F3: a staff-assisted application with an income mismatch is referred, recommended, stopped at Ben Castro's authority, escalated, approved by Rina Aquino, signed in the app and released to the account | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › an approver declines Nico Villareal's referred application with a reason, and his page says only "Not approved" | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › an approver declines Nico Villareal's referred application with a reason, and his page says only "Not approved" | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › an approver returns Joel Reyes's case to the loan officer, who recommends again; approved, it is offered to him | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › an approver returns Joel Reyes's case to the loan officer, who recommends again; approved, it is offered to him | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › Rafael Gomez asks for ₱400,000 in the app, above the automatic limit: referred, recommended at ₱300,000, and his counter-offer is for ₱300,000 | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › Rafael Gomez asks for ₱400,000 in the app, above the automatic limit: referred, recommended at ₱300,000, and his counter-offer is for ₱300,000 | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › the credit bureau is down when Paolo Tan submits: referred with no score; the decision run again approves, and the offer is prepared | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › the credit bureau is down when Paolo Tan submits: referred with no score; the decision run again approves, and the offer is prepared | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › the customer profile service is down when the decision asks for the income on file: referred, and decided once it is run again | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › the customer profile service is down when the decision asks for the income on file: referred, and decided once it is run again | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › core banking times out when the booking is checked: the booking fails, nothing reaches the account, and the retry books and releases once | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › core banking times out when the booking is checked: the booking fails, nothing reaches the account, and the retry books and releases once | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › the disbursement service is down when the booking is checked: the booking fails with nothing released, and its maker retries it | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › the disbursement service is down when the booking is checked: the booking fails with nothing released, and its maker retries it | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the staff console's flows, with the borrower's journey › F6: Ramon Cruz is declined at once on a sanctions match, whoever captures the application; the case offers nothing, and his page gives no reason | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the staff console's flows, with the borrower's journey › F6: Ramon Cruz is declined at once on a sanctions match, whoever captures the application; the case offers nothing, and his page gives no reason | `qa/tests/console.v2.spec.ts` |
| PASS | [v2-desktop] Corrections to the console (edition 2.0) › an income of zero is refused in plain words at its field, and nothing is saved | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-phone] Corrections to the console (edition 2.0) › an income of zero is refused in plain words at its field, and nothing is saved | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-desktop] Corrections to the console (edition 2.0) › a table wider than the screen says that it scrolls, and the page itself never scrolls sideways | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-phone] Corrections to the console (edition 2.0) › a table wider than the screen says that it scrolls, and the page itself never scrolls sideways | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-desktop] Corrections to the borrower's page › an earlier offer is still within reach: Maria Santos applies twice, opens the first offer from under the second, and signs it | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-phone] Corrections to the borrower's page › an earlier offer is still within reach: Maria Santos applies twice, opens the first offer from under the second, and signs it | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-desktop] Corrections to the borrower's page › a counter-offer that was released reads as what was released, with what was asked for beside it | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-phone] Corrections to the borrower's page › a counter-offer that was released reads as what was released, with what was asked for beside it | `qa/tests/corrections.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the decision under policy version 2 › Maria Santos is approved under policy v2, with the fraud flag and the income mismatch among the rules | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the decision under policy version 2 › Maria Santos is approved under policy v2, with the fraud flag and the income mismatch among the rules | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the decision under policy version 2 › a declared income of ₱85,800.01, one centavo more than 10% above the income on file, refers the application | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the decision under policy version 2 › a declared income of ₱85,800.01, one centavo more than 10% above the income on file, refers the application | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the decision under policy version 2 › exactly 10% above, ₱85,800.00, is approved | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the decision under policy version 2 › exactly 10% above, ₱85,800.00, is approved | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the decision under policy version 2 › the fraud check is set to fail from the command line, by the README's own command: the application is referred, and decided once the decision is run again | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the decision under policy version 2 › the fraud check is set to fail from the command line, by the README's own command: the application is referred, and decided once the decision is run again | `qa/tests/decision-v2.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › Paolo Tan's Applications page is framed by a sidebar with his links and a top bar with who he is | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › Paolo Tan's Applications page is framed by a sidebar with his links and a top bar with who he is | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › on a phone the navigation is closed, opens from a button, and closes when a link is followed | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › on a phone the navigation is closed, opens from a button, and closes when a link is followed | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › every link of Paolo Tan's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › every link of Paolo Tan's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › every link of Rina Aquino's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › every link of Rina Aquino's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › every link of Marco Bautista's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › every link of Marco Bautista's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › every link of Ella Reyes's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › every link of Ella Reyes's sidebar leads to a page that exists and is theirs to see | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › the sidebar is the prototype's ink, the page is set in Manrope and a reference in JetBrains Mono | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › the sidebar is the prototype's ink, the page is set in Manrope and a reference in JetBrains Mono | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › the sign-in page, the Applications list and an application's page ask nothing of another site | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › the sign-in page, the Applications list and an application's page ask nothing of another site | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › the sign-in page wears the look, and says and asks what it always did | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › the sign-in page wears the look, and says and asks what it always did | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › the Bookings page lists a signed application as ready to book with its checklist beside it, and offers each user only their own act | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › the Bookings page lists a signed application as ready to book with its checklist beside it, and offers each user only their own act | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › Documents and signing shows an application awaiting its borrower, Booking exceptions does not, and an unknown view shows the whole list | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › Documents and signing shows an application awaiting its borrower, Booking exceptions does not, and an unknown view shows the whole list | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › Maria Santos's loan is at Offer when she has applied, at Booking when she has signed, and at Released once booked | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › Maria Santos's loan is at Offer when she has applied, at Booking when she has signed, and at Released once booked | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › Ramon Cruz's application, declined by the policy, is marked as stopped at Decision | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › Ramon Cruz's application, declined by the policy, is marked as stopped at Decision | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › an application's page is in two columns on a wide screen and in one on a phone | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › an application's page is in two columns on a wide screen and in one on a phone | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console's frame and look › the lists are headed by counts of their rows, which say what they count | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console's frame and look › the lists are headed by counts of their rows, which say what they count | `qa/tests/frame.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › F1: Maria Santos applies in the app, is approved, signs, is booked by two people, and ₱150,000.00 reaches her savings account | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › F1: Maria Santos applies in the app, is approved, signs, is booked by two people, and ₱150,000.00 reaches her savings account | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › F2: Joel Reyes is referred, recommended at ₱120,000 over 36 months, approved by Rina Aquino, signs his counter-offer, and ₱120,000.00 reaches his account | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › F2: Joel Reyes is referred, recommended at ₱120,000 over 36 months, approved by Rina Aquino, signs his counter-offer, and ₱120,000.00 reaches his account | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › an application that was not approved reads "Not approved" in the app, with no reason, score or code | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › an application that was not approved reads "Not approved" in the app, with no reason, score or code | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › a credit whose answer was lost: the booking fails, the retry books it, and the account is credited once | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the two flows, from the borrower's screen to the borrower's balance › a credit whose answer was lost: the booking fails, the retry books it, and the account is credited once | `qa/tests/journey.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console shows a change without being reloaded › Bookings shows Maria Santos's application as it arrives, and her application's page follows her signature | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console shows a change without being reloaded › Bookings shows Maria Santos's application as it arrives, and her application's page follows her signature | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console shows a change without being reloaded › an offer prepared at another desk shows on Marco Bautista's open page, which no longer offers to prepare it | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console shows a change without being reloaded › an offer prepared at another desk shows on Marco Bautista's open page, which no longer offers to prepare it | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console shows a change without being reloaded › the Applications list shows Joel Reyes's referred application as it arrives | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console shows a change without being reloaded › the Applications list shows Joel Reyes's referred application as it arrives | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console shows a change without being reloaded › a form is not refreshed under its user: what Paolo Tan typed is still there, and the page was not read again | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console shows a change without being reloaded › a form is not refreshed under its user: what Paolo Tan typed is still there, and the page was not read again | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console shows a change without being reloaded › the browser holds no credential for the stream, and asks only the console | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console shows a change without being reloaded › the browser holds no credential for the stream, and asks only the console | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the console shows a change without being reloaded › a visitor with no session gets no stream: sent to sign in, and a session the API no longer accepts is refused | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the console shows a change without being reloaded › a visitor with no session gets no stream: sent to sign in, and a session the API no longer accepts is refused | `qa/tests/live.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: offer, signature and checklist › Maria Santos's offer is filled in for her; she accepts and signs; and the console follows, from awaiting her to ready for booking | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: offer, signature and checklist › Maria Santos's offer is filled in for her; she accepts and signs; and the console follows, from awaiting her to ready for booking | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: offer, signature and checklist › Joel Reyes: no offer while his application is referred; told without reloading when Rina Aquino approves; and his counter-offer names the last instalment | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: offer, signature and checklist › Joel Reyes: no offer while his application is referred; told without reloading when Rina Aquino approves; and his counter-offer names the last instalment | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: offer, signature and checklist › the dashboard follows the application from offer ready to signed without being reloaded | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: offer, signature and checklist › the dashboard follows the application from offer ready to signed without being reloaded | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: offer, signature and checklist › signing again after the e-signature service was unavailable signs once | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: offer, signature and checklist › signing again after the e-signature service was unavailable signs once | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: offer, signature and checklist › an e-signature outage leaves the application approved with no offer; Marco Bautista prepares it, and the borrower is told | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: offer, signature and checklist › an e-signature outage leaves the application approved with no offer; Marco Bautista prepares it, and the borrower is told | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: offer, signature and checklist › a press on "Prepare the offer" that comes second is explained, and the offer is shown | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: offer, signature and checklist › a press on "Prepare the offer" that comes second is explained, and the offer is shown | `qa/tests/offer.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: the application prepared when the stack starts › Joel Reyes's application for ₱200,000 over 36 months was made when the stack started, and a repeat makes no second one | `qa/tests/prepared.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: the application prepared when the stack starts › Joel Reyes's application for ₱200,000 over 36 months was made when the stack started, and a repeat makes no second one | `qa/tests/prepared.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › Paolo Tan asks Joel Reyes for statements, Joel gives them in the app, the analysis arrives by itself, and Paolo recommends on it | `qa/tests/statements.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › Paolo Tan asks Joel Reyes for statements, Joel gives them in the app, the analysis arrives by itself, and Paolo recommends on it | `qa/tests/statements.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › the customer profile service is down when the statements arrive: they are received, the analysis is not available, and Paolo Tan runs it again | `qa/tests/statements.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › the customer profile service is down when the statements arrive: they are received, the analysis is not available, and Paolo Tan runs it again | `qa/tests/statements.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › the loan service gives Joel Reyes no answer: his page learns the statements were received, and lending has them once | `qa/tests/statements.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › the loan service gives Joel Reyes no answer: his page learns the statements were received, and lending has them once | `qa/tests/statements.v2.spec.ts` |
| PASS | [v2-desktop] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › the page where statements are asked for is not for an approver, nor for an application that cannot be asked | `qa/tests/statements.v2.spec.ts` |
| PASS | [v2-phone] Edition 2.0: bank statements for a referred application (F2, steps 03 to 05) › the page where statements are asked for is not for an approver, nor for an application that cannot be asked | `qa/tests/statements.v2.spec.ts` |

## How to reproduce

With Docker running, from the repository root:

```bash
pnpm install
pnpm qa:install   # once per machine: downloads the browser Playwright drives
pnpm qa
```

Browser traces and screenshots of any failure are kept in `qa/results/`.

_Generated by `qa/scripts/run.mjs` from the result files the test runners wrote during this run. Do not edit by hand: run `pnpm qa` again._
