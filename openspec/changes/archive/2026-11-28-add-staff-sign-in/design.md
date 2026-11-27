## Context

The foundation has no notion of a user. ADR-002 requires every route to be
authenticated and to declare its allowed roles (R1), record-level checks to
compare user ids (R3), and every refusal to be a problem document with a
stable type (R6). The reference stack names `@nestjs/throttler` but no
authentication library.

## Goals / Non-Goals

**Goals**
- A user identity (id, role, authority limit) available to every later
  endpoint, enforced by the API alone.
- A forgotten access rule fails closed.
- Small enough to explain line by line.

**Non-Goals**
- Production identity: SSO, MFA, password policy, account lockout.
- Per-user data scoping (which cases a role may see). That arrives with the
  application and review slices, where there are records to scope.

## Decisions

**Opaque server-side sessions, not JWT.** Sign-in creates a random 256-bit
token, returns it once, and stores only its SHA-256 hash with the user id and
an expiry. Each request looks the hash up. Alternatives: a signed JWT (no
lookup, but needs a signing secret and library, and cannot be revoked on
sign-out without a store anyway); a framework session library (more moving
parts than this needs). Sessions in the database are revocable, need no new
dependency and no secret to manage. Cost: one indexed lookup per request,
irrelevant at this scale.

**The API takes a bearer token; the console keeps it in an httpOnly cookie.**
The browser only ever talks to the Next.js server. Sign-in is a server action
that calls the API and stores the token in an httpOnly, SameSite=Lax cookie;
server components and actions forward it as `Authorization: Bearer`. The
token never reaches client-side script, the API needs no CORS and no cookie
handling, and the same API works unchanged for tests and for "an equivalent
submission through an API". Cross-site request forgery is covered by
SameSite=Lax plus Next.js's origin check on server actions.

**Passwords hashed with scrypt from Node's standard library.** One shared
demo password comes from `DEMO_PASSWORD`; each user gets its own salt. No
hashing dependency is added. Unknown usernames run the same hash comparison
against a dummy hash, so timing does not reveal which usernames exist.

**Three global guards, deny by default.** In order: the rate limit, then
authentication, then roles. Authentication requires a session unless the
route is public. The roles guard requires `@Roles(...)` or `@AnyRole()`, on
the route or on its controller, and refuses when neither is present. A route
is public only when `@Public()` is on the route method itself and no role
rule applies to it (see the decisions added after review, below).
Alternative: guards applied per controller, which fails open when someone
forgets one.

**Seeded users are upserted at start-up**, keyed on username, so the
one-command run needs no manual seed step and a restart cannot duplicate
them.

**No public route lists users.** A first draft had the API serve the seeded
user list to the sign-in page without a session. The proposal verifier
rejected it: ADR-002 R1 allows only sign-in and the health check to be
public, and a public list would also undo the care taken not to reveal which
usernames exist. Instead the console carries its own short list of the demo
accounts and shows it, with the demo password, only where
`DEMO_PASSWORD_HINT` is set. The API stays strict; the convenience is
presentation, and a hosted copy leaves it off. Cost: five usernames are
written in two places.

**One rate limit for every route, set by `RATE_LIMIT_PER_MINUTE`**, refused
with its own problem type. The limit is per client address, and the console
calls the API from its server, so all console users share one allowance. A
stricter limit just for sign-in, and a per-user allowance, would be better;
both are deferred and listed as limitations.

**400 for a request that is not valid, 422 for a business rule.** A missing
or malformed field is refused by the DTO with 400 before any rule runs; a
well-formed request that breaks a lending rule gets 422. ADR-002 R6 named
422 but not 400 or 429, so this change adds both to it.

**Decisions added after the independent review of the implementation.**

- *The API reference is mounted only in the local environment.* Swagger is
  served outside the guards, so wherever it exists it is public. The first
  implementation mounted it everywhere, which broke ADR-002 R1. It is now a
  developer's tool for the local run and returns 404 anywhere else.
- *`@Public()` counts only on the route method, and never alongside roles.*
  The first guards read the public marker from the controller class as well,
  so a class marked public would have opened a role-restricted route inside
  it. A mistaken or contradictory declaration now fails closed.
- *Password hashing is asynchronous.* The synchronous form ran on the API's
  only request thread, so a burst of sign-in attempts could have stalled
  every other request. It now runs on worker threads.
- *A sign-out the API did not confirm is not reported as done.* The console
  removes its cookie only when the API has ended the session or says it no
  longer exists. Otherwise it keeps the cookie and reports the failure.
- *No console page renders before the session is accepted.* The console
  layout wraps every page in a check that asks the API who is signed in, so
  a page author cannot forget it, and all lending data is fetched through
  one function that sends an unaccepted session to sign-in.
- *The session cookie is HTTPS-only by default*, switched off only by an
  explicit setting for the plain-HTTP local run, and not by anything a
  request can claim.
- *Expired sessions are deleted at the next sign-in.*

**Decisions added after the second independent check.** Two reviewers
re-read the corrected code; neither found a blocker. What changed:

- *The environment has no default.* `APP_ENV` defaulted to `local`, and
  `local` is what mounts the API reference, so a deployment that forgot the
  variable would have served it publicly. `APP_ENV` is now required.
- *A role rule on the controller also cancels `@Public()`.* A route marked
  public inside a controller restricted to some roles was public. That is a
  contradiction like the others, and now fails closed the same way.
- *Requests no valid caller sends are refused before validation.* A username
  containing the NUL character passed the DTO and failed inside the database
  query as a 500; a body nested a few thousand levels deep exhausted the
  validation library's stack, also a 500. One global pipe now refuses both
  with a 400, for every route, before any DTO is built. It does not recurse,
  so it cannot overflow itself. Alternative: a character pattern on the
  username field, which would have fixed one field on one route.
- *Synchronous password hashing is a lint error*, so the earlier fix cannot
  be undone unnoticed.
- *The local run publishes its ports on 127.0.0.1 only.* The compose file
  uses a known demo password, shows it on the sign-in page and serves the
  API reference; none of that should be reachable from another machine. A
  hosted copy needs its own configuration.

## Risks / Trade-offs

- A shared demo password is weak by design. Mitigation: it is configuration,
  never committed, and the console shows it only where `DEMO_PASSWORD_HINT`
  is set (the local run).
- Sessions are not bound to a device or address, and there is no account
  lockout. Accepted for a demo; listed as limitations.
- Changing `DEMO_PASSWORD` does not end sessions already issued. They stay
  valid until they expire, at most eight hours later. Accepted for a demo.
- The tenant id is a constant column. Single tenant is the PRD's phase 1.
