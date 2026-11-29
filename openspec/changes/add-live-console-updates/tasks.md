## 1. Decision and configuration

- [x] 1.1 ADR-005 R2 amended: in edition 2.0 a committed change is announced, and the change stream exists. A dated "(Amended … by change `add-live-console-updates`)" line. `Edition`'s comment lists it. Verify: the line is in the ADR and design.md cites it.
- [x] 1.2 `CHANGE_STREAM_MAX_MS` in `env.validation.ts` and `.env.example`, a whole number of at least 100, 300000 by default. Verify: unit tests for "A value that cannot be a time" and for the default.

## 2. Lending announces and streams (API)

- [x] 2.1 `CaseHistoryService.record` issues `pg_notify('lending_changes', <application id>)` on the caller's entity manager, in edition 2.0 only. Verify: HTTP-level tests with a connection of the test's own listening on the channel, for "An application from the app is announced", "A change that is not committed is not announced" (a database trigger that refuses history entries, put in place and removed by the test) and "Nothing is announced in edition 1.0".
- [x] 2.2 `ChangeFeed`: one listening connection for the process, opened once the application has started in edition 2.0 and closed with it; it connects again when the connection is lost and then tells every stream. Verify: an HTTP-level test for "The listening connection is cut" (the test ends the connection with `pg_terminate_backend`); a test that an edition 1.0 API opens no listening connection, and that an edition 2.0 API leaves none behind when it is closed.
- [x] 2.3 `GET /api/changes`: `ready`, `changed`, a `ping` every 25 seconds, ended after `CHANGE_STREAM_MAX_MS`; any staff role; edition 2.0 only. Verify: HTTP-level tests for "Marco Bautista is told of an application from the app", "The event says nothing of what changed", "Every staff role may listen", "No session", "The borrower's app's identity", "Not in edition 1.0", "The stream ends after its time", "An open stream ends when the API stops" and "A session that has ended cannot reopen the stream"; the access matrix and the README test pass with the route's row.
- [x] 2.4 Test support: a helper that opens the stream over a real connection and waits for an event or for its end; a helper that listens on the channel with a connection of its own; edition 2.0 test APIs start with a short `CHANGE_STREAM_MAX_MS`. Verify: the tests of 2.1 to 2.3 use them, and the existing HTTP-level tests pass unchanged.

## 3. The console shows a change (console)

- [x] 3.1 `/live`: the console's relay of the stream, with the session's token added on the server, `Cache-Control: no-cache, no-transform`, the API's refusal passed on as a status with no body. Verify: unit tests of the route for a relayed stream, for no session (401, the API not asked), for "The relay passes on what the API answered", and for the browser's request ending the API's stream.
- [x] 3.2 The pure rules: on which pages a change refreshes; one refresh for a burst. Verify: unit tests for each list, an application's page, and every page with a form or a confirmation; a burst of five changes followed by one refresh.
- [x] 3.3 The client component in the console's frame, in edition 2.0 only: opens `/live`, refreshes on `changed` and on a `ready` after the first, tries again when the stream cannot be opened. Verify: unit tests with a stand-in for `EventSource`, for each of those and for "A form is not refreshed under its user", "A stream that was closed is followed by one reading", "A reading put off for a form is made once the form is gone", "A ping changes nothing" and "A burst of changes is followed by one reading"; a unit test that nothing is rendered in edition 1.0.
- [x] 3.4 Browser tests against the Docker Compose stack: "Bookings shows Maria Santos's application as it arrives", "An application page follows the borrower's signature", "The Applications list shows a referred application as it arrives", "A form is not refreshed under its user", "The browser holds no credential for the stream", "A visitor with no session gets no stream", "A session the API no longer accepts gets no stream", and, at the console of edition 1.0, "Nothing of this in edition 1.0". Verify: `pnpm qa` passes.

## 4. Documents and integration

- [x] 4.1 README: how a change reaches the console, why it is announced in the database's transaction and not by a timer, what the event carries, the route's row and the new variable. AGENTS.md: where the live code lives. Verify: the README test passes.
- [ ] 4.2 `pnpm exec turbo run lint test test:e2e build --force` passes, and `docker compose up --build` starts both systems. Verify: the commands' output.
- [ ] 4.3 Evidence log entry: what was asked, what was refused and why, what was built, how it was verified. Verify: the entry exists and its counts match the commands' output.
- [ ] 4.4 Spec review and code review by agents that did not write the code; their blocking findings fixed. Verify: both verdicts are in the pull request.

## Workflow follow-up

- Commit, open the pull request, and merge with a merge commit once CI is green on the head commit and both reviews have no open blocker. Then check the CI run on `main`.
- Archive the change in the same pull request, and check what it changed in `openspec/specs/`.
- Nothing is committed to `backup/1.0`.
