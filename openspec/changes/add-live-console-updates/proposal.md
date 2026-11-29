## Why

A page of the staff console shows the lending data as it was when the page
was loaded. On 29 November 2026 the engineer, running F1 by hand, had the
Bookings page open as Marco Bautista while Maria Santos applied in the
borrower's app, and the application did not appear until the page was
reloaded. Loan operations watching a queue should not have to reload it to
see their work arrive.

The engineer was offered a page that asks again every few seconds and
refused it: "feels like a bandaid fix, i need a real fix". A timer asks
whether or not anything happened, shows a change late by up to its period,
and loads the API for nothing. The fix asked for is that lending says when
something has changed.

## What Changes

- **Lending announces every committed change.** Every state change already
  writes its case-history entry in the same transaction. In edition 2.0
  that transaction also issues a PostgreSQL `NOTIFY`. The database delivers
  a notification only when its transaction commits, so a change that is
  rolled back announces nothing, and no change that writes a history
  entry, which is every state change, can commit unannounced.
- **A stream of changes for staff.** A new route, `GET /api/changes`,
  answers a signed-in staff member with server-sent events: `ready` when
  it opens, and `changed` whenever a change is announced. The event says
  that something changed and nothing else, so it cannot tell anyone about
  an application their role may not see.
- **The console shows a change without being reloaded.** The console's own
  server relays the stream, so no credential reaches the browser. When
  told of a change, a list or an application page reads its data again
  through the same authorised path it always used. A page with a form
  someone is filling in is left alone.
- **Edition 2.0 only.** Edition 1.0 announces nothing, its route answers
  404 and its console opens no stream. ADR-005 R2 lists what the edition
  switch decides, and gains this.

## Capabilities

### New Capabilities
- `live-updates`: lending's announcement of a committed change, the stream
  of changes for staff, and the console showing a change without being
  reloaded.

### Modified Capabilities

None. No existing requirement is rewritten.

## Impact

- **API** (`apps/api`): a `live` module (the listener on the database's
  notification channel, and the stream's route); one statement more in the
  case-history service, in edition 2.0; `CHANGE_STREAM_MAX_MS` in the
  configuration. New route, answering not found in edition 1.0:
  `GET /api/changes`.
- **Database**: no schema change. `NOTIFY` and `LISTEN` are statements, and
  the API holds one more connection, for listening, in edition 2.0.
- **Dependencies**: none at run time. The type declarations of the `pg`
  driver the API already uses (`@types/pg`) are added for development.
- **Console** (`apps/backoffice`): a route of its own, `/live`, that relays
  the stream; a small client component in the console's frame, in edition
  2.0.
- **Decision**: ADR-005 R2 amended (the console is told of changes, in
  edition 2.0).
- **Tests and QA**: HTTP-level tests of the announcement and the stream
  against a real PostgreSQL; unit tests of the console's part; browser
  tests in which Bookings and an application page change without a reload.
- **Out of scope**: the borrower's page keeps asking its own backend every
  three seconds, as its spec says; the armed-failure notice of the
  Simulation page is not pushed; edition 1.0.

## Assumptions

Each is the engineer's to accept or change.

1. Edition 2.0 only, because edition 1.0 does not change (ADR-005 R4). The
   engineer met the fault in edition 2.0.
2. The event carries nothing about the change. The console reads the page's
   data again; it is not sent the data.
3. One API process listens on one connection and tells every open stream.
   More than one API process would each listen, and each be told by the
   database, which is why the announcement is made there and not in memory.
4. A stream ends after five minutes and the console opens it again, so
   that a session is checked again at least that often.
5. Pages with a form to fill in (a new application, an edit, a
   recommendation, a confirmation) are not refreshed.
