## 1. Contracts and schema

- [x] 1.1 Define the staff roles and the authenticated-user shape used by guards and services
- [x] 1.2 Add problem types for not signed in, invalid credentials, not permitted and rate limited, and a problem exception the error filter maps
- [x] 1.3 Migration: `users` (role and authority-limit constraints) and `sessions` (unique token hash, expiry)
- [x] 1.4 Add `DEMO_PASSWORD` and `RATE_LIMIT_PER_MINUTE` to environment validation and the `.env.example` files; `DEMO_PASSWORD_HINT` is documented as local-only and left unset anywhere shared
- [x] 1.5 ADR-002 R6: add 400 (request not valid) and 429 (rate limited)
- [x] 1.6 ADR-002 R1: what makes a route public, and the API reference being local-only

## 2. API

- [x] 2.1 Password hashing and verification with scrypt, off the request thread
- [x] 2.2 Seed the five staff users at start-up, idempotently
- [x] 2.3 Sign-in, sign-out and current-user endpoints (no endpoint lists users)
- [x] 2.4 Global authentication guard with `@Public()`
- [x] 2.5 Global roles guard with `@Roles()` and `@AnyRole()`, refusing undeclared routes
- [x] 2.6 Rate limiting with `@nestjs/throttler`, refused as `/problems/rate-limited`
- [x] 2.7 Mark the health check public
- [x] 2.8 `@Public()` counts only on the route method and never alongside roles
- [x] 2.9 Mount the API reference only in the local environment
- [x] 2.10 Delete expired sessions at sign-in
- [x] 2.11 `APP_ENV` is required, with no default
- [x] 2.12 A role rule on the controller also cancels `@Public()`
- [x] 2.13 Refuse the NUL character and nesting deeper than ten levels in any request value, before DTO validation
- [x] 2.14 Lint error on synchronous password hashing

## 3. Console

- [x] 3.1 Server-side session cookie helpers and current-user lookup
- [x] 3.2 Sign-in page with the sign-in server action; demo accounts and password shown only where `DEMO_PASSWORD_HINT` is set
- [x] 3.3 Signed-in layout showing name and role, with sign-out
- [x] 3.4 Send a visitor without a session to the sign-in page
- [x] 3.5 Wrap every console page in a session check, and fetch lending data through one function that sends an unaccepted session to sign-in
- [x] 3.6 Keep the session when the API did not confirm a sign-out, and show an error page with a retry
- [x] 3.7 Session cookie HTTPS-only unless `SESSION_COOKIE_SECURE=false`
- [x] 3.8 The local run publishes its ports on 127.0.0.1 only

## 4. Tests

- [x] 4.1 Unit: password hashing; roles guard decisions; problem exception mapping
- [x] 4.2 HTTP: every seeded user can sign in; a restart leaves exactly five users with unchanged ids; responses carry no password data
- [x] 4.3 HTTP: sign-in for a loan officer and both approvers' limits; wrong password; unknown username answered identically; incomplete request; request with an unknown field
- [x] 4.4 HTTP: no session, invalid session, current user, sign-out, expired session
- [x] 4.5 HTTP: undeclared route refused; wrong role refused; allowed role succeeds
- [x] 4.6 HTTP: a sixth health-check request within the minute, at a limit of 5, is refused as rate limited
- [x] 4.7 Console unit tests: role labels, and the demo hints being on or off
- [x] 4.8 HTTP, with the clock replaced: expiry exactly eight hours after sign-in; accepted one millisecond before; refused at the moment of expiry; expired sessions removed at the next sign-in
- [x] 4.9 HTTP: a route declared both public and restricted is restricted; a controller declared public opens none of its routes
- [x] 4.10 HTTP: the API reference is served in the local environment and is 404 in the demo and test environments
- [x] 4.11 Console unit tests for the sign-in and sign-out actions: success, wrong credentials, API unreachable, sign-out not confirmed, session already over
- [ ] 4.12 Console scenarios in a real browser. Walked by script without JavaScript: no session redirects; demo hints; sign-in sets the cookie and opens the console; name and role shown; sign-out; a session cookie the API does not accept shows no page content and redirects. NOT yet seen in a browser: the wrong-password message, the error page after a failed sign-out, and demo hints switched off. Browser automation is paused by decision; these are for the engineer's hand check now and the full QA pass later.
- [x] 4.13 Unit: a configuration with no `APP_ENV` is refused; the request-shape check (NUL in a value, in a nested value, in a field name; nesting at and past the limit, and at a depth that would exhaust a recursive walk; a capped number of problems)
- [x] 4.14 HTTP: a NUL character in the username is a 400 naming the field; a body nested 5,000 levels deep is a 400; a controller's role rule applies to a route with none of its own; a route marked public inside a restricted controller is restricted
- [x] 4.15 Console unit tests: the session cookie's flags (HTTPS-only unless the setting is exactly `false`); fetching as the signed-in user (no session, session refused, another refusal, API unreachable); no page handed back before the API accepts the session

## 5. Docs

- [x] 5.1 README: seeded users, demo sign-in, new variables
- [x] 5.2 Evidence log entry, including the verifier's rejection, the review findings and what changed
- [x] 5.3 Evidence log: the second independent check, what it found and what changed
