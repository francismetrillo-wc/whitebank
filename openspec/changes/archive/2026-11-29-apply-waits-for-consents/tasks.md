## 1. The page

- [x] 1.1 `applyWaitsFor(chosen)` in `logic.js`. Verify: unit tests for "What Apply waits for", each step of it and the "remaining 2 consents" wording, and that what is sent (`applicationOf`) is unchanged.
- [x] 1.2 `applyScreen`: the button disabled while Apply waits or a request is on its way; the sentence under the consents, named as the button's description; a ticked consent updates both without redrawing. Verify: unit tests for "Apply waits for the three consents", that ticking a consent does not redraw the screen, and that the screen still sends once; the unit test that said Apply "can be sent without a consent" is replaced, since it is no longer so.
- [x] 1.3 Browser test "Apply waits for the three consents", in place of the test that pressed Apply with a consent missing. Verify: it passes at desktop and at phone size, and the other tests of the borrower's page pass unchanged, among them the one that presses Apply with an amount lending refuses.

## 2. Documents and integration

- [x] 2.1 README and the manual test guide where they describe the Apply screen. Verify: the README test passes.
- [x] 2.2 The full pass. Verify: the `qa` job on GitHub for this branch, since the engineer is testing by hand on the local stack; the report file is regenerated at the next local pass.
- [x] 2.3 Evidence log entry. Verify: the entry exists.
- [x] 2.4 Spec review and code review by agents that did not write the code. Verify: both verdicts are in the pull request.

## Workflow follow-up

- Commit, open the pull request, merge with a merge commit once CI is green on the head commit and both reviews have no open blocker; check CI on `main`.
- Archive the change in the same pull request.
- Nothing is committed to `backup/1.0`.
