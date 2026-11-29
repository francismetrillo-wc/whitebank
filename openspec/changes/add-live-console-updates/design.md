## Context

The console's pages are rendered on its server from one read of the lending
API (`apps/backoffice/src/lib/lending.ts`). Nothing tells a page that the
data has changed since. Every state change in lending writes a row to
`case_history` through `CaseHistoryService.record`, inside the transaction
of the change (AGENTS.md, ADR-002): that is the one place every change
passes through.

The browser never calls the API and holds no token: the console's server
reads the session cookie and calls the API (`apps/backoffice/src/lib/api.ts`,
`session.ts`). Whatever tells the browser of a change has to keep that.

Edition 1.0 does not change (ADR-005 R4), and ADR-005 R2 lists everything
the edition switch decides.

## Goals / Non-Goals

**Goals**
- A change committed in lending is on the screen of a staff member who has
  the list or the application open, within about a second, without a
  reload and without a timer that asks.
- No change is announced before it is committed, and none is committed
  without being announced.
- Nothing about an application reaches anyone by this path.

**Non-Goals**
- Sending the changed data itself, or which application changed.
- The borrower's page, the Simulation page's notice, edition 1.0.
- More than one API process, though nothing here prevents it.

## Decisions

### D1. The announcement is a PostgreSQL NOTIFY in the transaction of the change

`CaseHistoryService.record` runs `SELECT pg_notify('lending_changes', <application id>)`
on the caller's entity manager, in edition 2.0. PostgreSQL queues a
notification until its transaction commits and discards it on rollback, so
the announcement has exactly the fate of the change. This covers every
change that writes a history entry, which is every state change: writing
that entry in the transaction of the change is a rule of the repository
(AGENTS.md), and `record` is the only code that writes one.

*Alternatives.* An event emitted in the API's memory after the service
call returns: it can be emitted for a change that then fails to commit, or
skipped by a code path that forgets it, and it reaches only the process
that made the change. A timer in the console: refused by the engineer, and
rightly. A database trigger on `case_history`: the same guarantee, but a
schema change that edition 1.0's database would carry too.

### D2. One listening connection for each API process

A `ChangeFeed` provider opens one connection of its own with the `pg`
driver the API already depends on, runs `LISTEN lending_changes`, and
passes each notification to the streams open in that process. It starts
when the application has started, in edition 2.0 only, and closes with the
application. If the connection is lost it connects again after a second,
and then tells every stream that something changed, because a change may
have been committed while nobody was listening.

A pooled connection cannot be used: a notification is delivered to the
connection that listened, and a pool hands connections back. The
connection is given five seconds to be made, so that a database that
accepts and then says nothing does not hold the API's start, and it keeps
itself alive, so that a connection cut without a word is noticed.

### D3. Server-sent events

`GET /api/changes`, by Nest's `@Sse`, for any staff role (`@AnyRole()`),
edition 2.0 only (`@EditionTwoOnly()`). It sends `ready` once, `changed`
for each notification, and `ping` every 25 seconds so that nothing between
the API and the browser closes an idle connection. It ends after
`CHANGE_STREAM_MAX_MS` (300000 by default), and when the application is
closing: a server waits for its open connections, and a stream left open
would keep the API from stopping until its time was up.

Server-sent events are one-way, plain HTTP, pass through the console's
server as a response body, and the browser's `EventSource` connects again
by itself. A WebSocket would add a second protocol for traffic that only
ever goes one way.

The guards run before the stream opens, so a caller with no session, the
borrower's app's identity and edition 1.0 are refused with the same
problem documents as on any route.

### D4. The event carries nothing

`data` is `{}`. A loan officer's console and an approver's are told the
same thing: look again. What each then sees is decided, as always, by the
API when the page reads its data (ADR-002 R1). Had the event named the
application, every staff member would learn of applications that are not
theirs to open.

### D5. The console relays the stream through its own server

`apps/backoffice/src/app/live/route.ts` reads the session cookie, opens
`/api/changes` with the token and returns the API's body as its own
response. The browser opens `/live`, on the console's own origin, with its
cookie and nothing else. The response carries `Cache-Control: no-cache,
no-transform`, so that no layer compresses it into a buffer.

The route reads the session cookie, so it is answered at request time and
never prerendered. It passes the browser's own request signal to the call
it makes, so that a closed tab ends the API's stream as well.

When the API refuses (401, 404 in edition 1.0) the route answers with that
status and no body, which closes the browser's `EventSource`. A visitor
with no session cookie never reaches the route: the console's proxy sends
them to the sign-in page, as from any address.

### D6. The page reads its data again, where there is nothing being typed

A client component in the console's frame, rendered in edition 2.0 only,
opens `/live`. The console has no edition setting of its own: it learns
the edition from the API's health answer, as its "Edition 2.0" mark does,
so `Edition` stays the one reader of the variable (ADR-005 R2). On `changed` it calls the router's `refresh`, which reads
the server components of the current page again and keeps the client's own
state. Changes that come together (a decision and its offer are two
transactions) are followed by one refresh: it waits a quarter of a second
for the burst to end.

It refreshes on the lists (`/applications`, `/approvals`, `/bookings`) and
on an application's own page, and nowhere else: a page with a form to fill
in, or a confirmation, is not refreshed under its user. An application
that is still a draft is edited on its own page, so the address does not
settle it alone: a page that shows a form with something to fill in is not
refreshed either. A `ready` that follows a gap in listening (a stream that
ended and was opened again, or one that could not be opened at first)
refreshes the page once, in case something was missed in the gap.

After a stream that ended, the browser's `EventSource` opens the next by
itself. It gives up only when a stream could not be opened at all; then
the component closes it and opens another, one at a time, waiting longer
each time up to thirty seconds. One stream is open for the console's
frame, whatever page is in it.

### D7. Edition 2.0 only

ADR-005 R2 gains: "a committed change is announced, and the change stream
exists". In edition 1.0 `record` issues no `NOTIFY`, no connection listens,
the route answers 404 (R3), and the console renders no component and opens
no stream.

## Risks / Trade-offs

- **A missed notification.** A notification sent while the listening
  connection is down is lost. → On reconnecting, every stream is told to
  look again; and a stream that is opened again refreshes once.
- **A burst of refreshes.** Many changes at once would each refresh every
  open page. → One refresh for a burst, in the browser.
- **A long-lived connection for each open tab.** → It ends every five
  minutes and is reopened; a `ping` keeps it from being cut early.
- **A session that ends while a stream is open** keeps receiving `changed`
  until the stream's five minutes are up. → The event carries nothing, and
  the refresh it causes is refused by the API and leads to the sign-in
  page.

## Migration Plan

No schema change. Rolling back is removing the code: nothing is stored.

## Open Questions

None.
