## 1. Decision and groundwork

- [x] 1.1 ADR-005 R2 amended: in edition 2.0 the staff console has the prototype's frame and look, with views of each role's list. A dated "(Amended … by change `match-prototype-look`)" line. Verify: the line is in the ADR and design.md cites it.
- [x] 1.2 `@fontsource-variable/manrope` and `@fontsource-variable/jetbrains-mono` added to the console with explicit version ranges; `prototype-look.css`, every rule under `[data-look="prototype"]`, imported by `globals.css`. Verify: the console builds; a unit test reads the stylesheet and fails on a rule outside that scope and on an address of another site.

## 2. Pure modules

- [x] 2.1 `navigationGroups(role)` and the views of a list (`viewOf`, `rowsInView`). Verify: unit tests for "Each role's links", "The rows of each view", "A view filters the role's own list" and "A view the page does not know"; `navigationFor` and its tests are unchanged.
- [x] 2.2 `statusTone(status)`. Verify: unit tests for "The tone of each status" and "A status the console does not know".
- [x] 2.3 `stagesFor(application)`. Verify: unit tests for "The stage of each status", "Where a declined application stopped", "A failed booking" and "A status the console does not know has no stages".
- [x] 2.4 Counts of rows for each list. Verify: unit tests for "The counts above the Applications list", "The counts above the Approvals list" and "A count is never of money".

## 3. The frame

- [x] 3.1 `ConsoleShell` chooses the frame from the API's health answer; `ClassicShell` is the present header, moved unchanged; `PrototypeShell` is the sidebar and top bar, with one "Sign out", one `current-user-name` and the `edition-mark`. Verify: unit tests for "The frame of edition 1.0 is the header it had" and "The API does not say which edition it is", and that edition 2.0 renders the prototype's frame; the browser tests of edition 1.0 pass unchanged.
- [x] 3.2 Client parts: the sidebar's open state and its closing on a followed link, on the page behind it, on Escape and on a changed address; the current link; the breadcrumb; a count as its link's description. Verify: unit tests for each, and for "A link counts the rows of its view" and "A list that cannot be read".
- [x] 3.3 The sign-in page wears the look in edition 2.0. Verify: the browser test "The sign-in page in each edition", at 4000 and at 3000.

## 4. The pages

- [x] 4.1 Shared markup gains `data-page` and `data-status`; the stylesheet dresses headers, cards, tables, facts, notices, forms, pills, the history and the checklist. Verify: the unit tests of the shared components pass unchanged; the browser test "The palette and the type are the prototype's" reads computed styles; pictures of each page at both sizes are looked at beside the prototype's.
- [x] 4.2 The Bookings page of edition 2.0: counts, groups, views and the checklist panel. Verify: unit tests of the grouping ("The groups of a view, and a status no group has"), of "The counts in a view" and of which application the panel shows; browser tests "Marco Bautista's Bookings page" and "The panel offers a user only what the API allows"; "Nothing to book" as a unit test of the page with an empty list, since the system the browser tests share is never empty.
- [x] 4.3 The Applications and Approvals pages of edition 2.0: counts, and the loan officer's work queue. Verify: unit tests of the counts; the browser test "Every link leads to a page" as each of the four roles; the page says its counts are of the rows listed.
- [x] 4.4 The application's page of edition 2.0: stages and two columns. Verify: browser tests "Maria Santos's loan moves along the stages" and "Two columns on a wide screen, one on a phone".
- [x] 4.5 Browser tests of the frame: "A sidebar and a top bar in edition 2.0", "On a phone the navigation opens from a button", "Every link leads to a page", "No request leaves the console", and at the console of edition 1.0 "Edition 1.0 is as it was". Verify: `pnpm qa` passes with every earlier test unchanged, except `support.ts`'s scroll-hint helper taking the first of several tables.

## 5. Documents and integration

- [x] 5.1 README (what edition 2.0's console looks like and why, what it leaves out), AGENTS.md (where the look lives), the manual test guide where a step's wording changed. Verify: the README test passes.
- [ ] 5.2 `pnpm qa` passes and `docker compose up --build` starts both systems. Verify: the report.
- [ ] 5.3 Evidence log entry. Verify: its counts match the report.
- [ ] 5.4 Spec review and code review by agents that did not write the code; blocking findings fixed. Verify: both verdicts are in the pull request.

## Workflow follow-up

- Commit, open the pull request, merge with a merge commit once CI is green on the head commit and both reviews have no open blocker; check CI on `main`.
- Archive the change in the same pull request.
- Nothing is committed to `backup/1.0`.
