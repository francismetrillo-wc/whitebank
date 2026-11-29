## 1. The preparation

- [x] 1.1 `simulated-borrower-app/app/prepare.js`: what is sent, the tries, the outcome, the log line. Verify: unit tests for "What is sent", "Already there", "Not ready yet", "No answer, then already there", "It gives up" and "What is logged".
- [x] 1.2 `serve.js` calls it when run as a program with the setting. Verify: unit tests for "Not asked for" and "Nothing of it reaches the browser", and tests that start `serve.js` as a program for "The page is served all the same" and "The health answer says what became of it".
- [x] 1.3 `docker-compose.yml` sets `PREPARE_LOAN_SERVICE_URL` on `borrower-app`. Verify, by hand after a reset of edition 2.0's data: Joel Reyes's application is referred and in Paolo Tan's work queue.

## 2. The running stack

- [x] 2.1 A test against the stack for "In the running stack", at desktop and phone size. Verify: `pnpm qa` passes with every earlier test unchanged.

## 3. Documents and integration

- [x] 3.1 README (what the stack prepares, and that the stack gave the consents) and the manual test guide's Flow 2. Verify: the README test passes.
- [x] 3.2 Evidence log entry. Verify: the entry.
- [x] 3.3 Spec review and code review by agents that did not write the code. Verify: both verdicts are in the pull request.
