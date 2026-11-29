## 1. Decision

- [ ] 1.1 ADR-005 R4 amended: a fault found in edition 1.0 is corrected in both editions and recorded; edition 2.0 still alters nothing edition 1.0 does. A dated "(Amended … by change `fix-what-qa-found`)" line, and the same in AGENTS.md. Verify: the lines are there.

## 2. The borrower's page

- [ ] 2.1 The card shows the offer's terms once there is one, and what was asked for when they differ. Verify: unit tests for "A counter-offer that was released", "An offer for what was asked" and "Before there is an offer".
- [ ] 2.2 Earlier applications whose offer still waits are listed under the newest, each with its link. Verify: unit tests for "An earlier offer is still within reach" and "Nothing is listed when no earlier offer waits"; a browser test in which Maria Santos applies twice, opens the first offer from the list and signs it.

## 3. The staff console

- [ ] 3.1 An income of zero, and a recommended amount or tenor of zero, are said in words at their fields before anything is sent. Verify: unit tests of both schemas, and that one centavo and one month are still left to the API.
- [ ] 3.2 A hint above each table that scrolls sideways on a narrow screen. Verify: a unit test of the hint in a table; a browser test at phone size that it is shown and that the page still does not scroll sideways.
- [ ] 3.3 The review forms drop the server's message once the browser finds a fault with what is typed. Verify: a unit test for "The server's earlier message does not outlive it".
- [ ] 3.4 A booked loan's terms are headed "Booked". Verify: a unit test of the card before and after booking.

## 4. Integration

- [ ] 4.1 `pnpm qa` passes, with the report regenerated. Verify: its first line.
- [ ] 4.2 Evidence log entry: what the two QA agents found, what was corrected and what was left, with reasons. Verify: the entry exists.
- [ ] 4.3 Spec review and code review by agents that did not write the code. Verify: both verdicts are in the pull request.

## Workflow follow-up

- Commit, open the pull request, and merge with a merge commit once CI is green on the head commit and both reviews have no open blocker. Then check the CI run on `main`.
- Archive the change in the same pull request.
- Nothing is committed to `backup/1.0`.
