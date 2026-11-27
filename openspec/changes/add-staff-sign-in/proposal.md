## Why

Nothing else in the lending slice can be built safely until the system knows
who is acting and what that person may do. The brief requires controlled demo
access for at least three seeded roles, with permissions enforced on the
backend, and it scores role boundaries and unauthorized-action tests. This
change puts that base in place before any lending endpoint exists, so every
later endpoint is born behind it.

## What Changes

- Five seeded staff users can sign in to the staff console with a username
  and a shared demo password: a loan officer, two approvers with different
  authority limits, a loan operations user and a loan operations supervisor.
- The API issues a session on sign-in and requires it on every request.
  Sign-out ends the session.
- Every API route must declare who may call it. A route with no declaration
  is refused, so a forgotten check fails closed.
- Refusals are RFC 9457 problem documents with stable types: not signed in,
  invalid credentials, not permitted, rate limited.
- Requests are rate limited per client.
- A request containing a character the database cannot store, or nested
  absurdly deep, is refused with a 400 instead of failing as a server error.
- The staff console gets a sign-in page, a signed-in frame showing the user's
  name and role, and sign-out. Pages other than sign-in require a session.
- The only public API routes remain sign-in and the health check (ADR-002
  R1). The API has no route that lists users. For demo convenience the
  console itself can offer the seeded accounts and show the demo password on
  its sign-in page, only where `DEMO_PASSWORD_HINT` is set.
- ADR-002 R6 is clarified: 400 for a request that is not valid and 429 for a
  rate-limited one are added to the list of refusal statuses.
- ADR-002 R1 is clarified: what makes a route public, and that the API
  reference exists only in the local environment, which is never assumed.

Out of scope: single sign-on, multi-factor authentication, password change
and reset, user administration, and every role other than the four seeded
ones. The PRD's reuse of the WhiteBank backoffice identity module
(LND-PLT-001) is deferred; this is a stand-in for it.

PRD requirements covered in part: LND-WF-005 (the identity that maker-checker
compares), LND-NFR-009 (role-based access; MFA deferred), LND-CMP-011
(segregation of duties by role design).

Assumptions where the brief is silent:
- One shared demo password for all seeded users is acceptable "controlled
  demo access". It is configuration, stored only as a hash.
- The second approver's authority limit is ₱250,000, so that a personal loan
  (maximum ₱500,000) can exceed it. The first approver keeps the ₱1,000,000
  limit from the PRD's F2 flow.
- A session lasts eight hours.

## Capabilities

### New Capabilities
- `staff-access`: sign-in and sign-out for seeded staff, sessions, the rule
  that every API route declares its allowed roles, and how refusals are
  reported.

### Modified Capabilities

None.

## Impact

- `apps/api`: new `auth` module (sign-in, sessions, guards, role
  declarations), new `demo-data` module (seeded users), a migration creating
  `users` and `sessions`, two new environment variables (`DEMO_PASSWORD`,
  `RATE_LIMIT_PER_MINUTE`), a new dependency (`@nestjs/throttler`, part of the
  reference stack). The health check becomes an explicitly public route.
  `APP_ENV` becomes required. The request pipeline in `common/` gains a check
  that runs before DTO validation. The API reference is mounted only locally.
- `apps/backoffice`: sign-in page, signed-in layout, sign-out, a session
  cookie, and one optional environment variable (`DEMO_PASSWORD_HINT`) that
  switches the demo hints on.
- `docs/adr/002-rules-are-enforced-in-the-api.md`: R1 and R6, as above.
- `docker-compose.yml`, `.env.example` files, `README.md`: the new variables
  and the seeded users. The compose file publishes its ports on 127.0.0.1
  only, because it is a local run with a known demo password.
