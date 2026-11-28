# ADR-002: Every rule is enforced in the API; the console only presents

Status: Accepted (2026-11-27)

## Context
The brief requires critical business rules, permissions and authority limits
to be validated on the backend, and says that hiding buttons is not enough: a
loan officer must not be able to approve, an approver must not be able to
book, and whoever prepares an override or a booking must not also approve it.

The prototype enforces all of this by deciding which buttons to render. Its
handlers have no role checks, any role can open any case by address, and a
booking retry has no check at all. Calling the API directly would bypass
every control.

## Decision
- R1: Every route is authenticated and declares the roles allowed to call it.
  Access is denied by default: a route with no declaration is refused. The
  only public routes are sign-in and the health check. A route is public only
  when it is declared public itself and no role rule applies to it, from the
  route or from its controller: declaring a whole controller public opens
  nothing, and a contradictory declaration is treated as restricted. The
  interactive API reference is served outside the guards, so it is mounted
  only in the local environment and does not exist anywhere else; the
  environment has no default, so a forgotten setting stops the start-up
  instead of opening it.
  (Amended 2026-11-28 by change `add-staff-sign-in`: the last two sentences.)
- R2: A check that needs the record (case status, product limits, authority
  limit, maker-checker) runs in the service that makes the change, inside the
  same database transaction, immediately before the write.
- R3: Maker-checker and authority compare user ids and stored limits, never
  role names: the approver is not the user who made the recommendation, and
  the booking checker is not the user who submitted the booking. Where both
  ids sit in one row, a database CHECK constraint backs the rule.
- R4: The console may hide or disable an action a user cannot take, but
  nothing relies on that. Every refusal has an HTTP-level test that calls the
  API directly and proves it is refused.
- R5: Request bodies are validated by DTOs and unknown fields are rejected.
  Business limits (product amount and tenor) are validated in the service
  against stored product data, not against values the client sent.
- R6: Every refusal is an RFC 9457 problem response with a stable `type`:
  400 request not valid (a missing or malformed field), 401 not signed in,
  403 not permitted, 404 not visible to this role, 409 wrong state or
  duplicate, 422 business rule not met, 429 rate limited.
  (Amended 2026-11-28 by change `add-staff-sign-in`: 400 and 429 added.)
  (Amended 2026-11-28 by change `add-borrower-journey`: 503 service
  unavailable, for the one case ADR-005 R11 states.)
- R7: Anything that must never happen twice (one booking per application, one
  account per booking, one disbursement per idempotency key) is a unique
  constraint in the database, not only an application check.

## Consequences
Easier: one place to look for each rule; the tests for role boundaries,
authority limits and duplicates run over HTTP and do not depend on the UI;
the Demo Day trace for any behaviour ends in a guard, a service check, a
constraint and a test.

Harder: each rule is written twice when the console also reflects it (once to
hide the action, once to refuse it), and the two must be kept in step. The
API is the one that counts.
