# live-updates Specification

## Purpose

How a change in lending reaches a staff member's screen without a
reload, in edition 2.0: lending announces every committed change on a
database notification channel, in the transaction that makes it; the API
passes each announcement on to signed-in staff as a stream of events that
say something changed and nothing about what; and the console, through its
own server, has the page read its data again. Nothing is asked on a timer,
and edition 1.0 has none of it.

## Requirements

### Requirement: A committed change is announced
In edition `2.0` every change that writes a case-history entry SHALL be
announced on the database notification channel `lending_changes`, in the
transaction that makes the change, so that the announcement is delivered
when and only when the change is committed. Edition `1.0` SHALL announce
nothing.

#### Scenario: An application from the app is announced
- **GIVEN** an edition `2.0` system and a connection listening on `lending_changes`
- **WHEN** Maria Santos's application arrives from the borrower's app
- **THEN** the connection receives a notification whose payload is the application's id

#### Scenario: A change that is not committed is not announced
- **GIVEN** an edition `2.0` system, a connection listening on `lending_changes`, Maria Santos's offer signed at the e-signature service, and the database set to refuse the second of the two history entries an acceptance writes
- **WHEN** the acceptance is sent, its first entry is recorded and announced inside the transaction, and the transaction fails at the second
- **THEN** the connection receives no notification, and no entry of the acceptance is stored
- **AND** when the acceptance is sent again and committed, the connection receives its notification

#### Scenario: Nothing is announced in edition 1.0
- **GIVEN** an edition `1.0` system and a connection listening on `lending_changes`
- **WHEN** Paolo Tan submits Maria Santos's application and it is approved
- **THEN** the connection receives no notification

### Requirement: A stream of changes for staff
In edition `2.0` `GET /api/changes` SHALL answer a signed-in staff member
with a stream of server-sent events: one `ready` event when the stream
opens, and one `changed` event after each announced change. An event SHALL
carry no data about the change: its data is an empty object. A `ping`
event, sent now and then to keep the connection open, SHALL mean nothing
changed.

#### Scenario: Marco Bautista is told of an application from the app
- **GIVEN** an edition `2.0` system and Marco Bautista's stream open, its `ready` event received
- **WHEN** Maria Santos's application arrives from the borrower's app
- **THEN** within two seconds his stream carries a `changed` event

#### Scenario: The event says nothing of what changed
- **GIVEN** Paolo Tan's stream and Rina Aquino's stream open
- **WHEN** Joel Reyes's application arrives from the borrower's app and is referred
- **THEN** each stream carries a `changed` event whose data is `{}`, and nothing either stream carries holds the application's id, its reference or the applicant's name

#### Scenario: Every staff role may listen
- **GIVEN** an edition `2.0` system
- **WHEN** Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes each open the stream
- **THEN** each is answered with status 200, the content type `text/event-stream` and a `ready` event

#### Scenario: A ping changes nothing
- **GIVEN** Marco Bautista with the Bookings list open
- **WHEN** his stream carries a `ping` event
- **THEN** the list is not read again

### Requirement: The stream is refused like any route
The stream SHALL be refused before it opens for a caller with no session,
with status 401; for the borrower's app's identity, with status 403; and
in edition `1.0`, for anyone, with status 404. Each refusal SHALL be the
problem document any route gives.

#### Scenario: No session
- **GIVEN** an edition `2.0` system
- **WHEN** the stream is asked for with no credential
- **THEN** the answer is status 401 with the problem type `/problems/not-signed-in`

#### Scenario: The borrower's app's identity
- **GIVEN** an edition `2.0` system
- **WHEN** the stream is asked for with the channel credential
- **THEN** the answer is status 403 with the problem type `/problems/not-permitted`

#### Scenario: Not in edition 1.0
- **GIVEN** an edition `1.0` system and Marco Bautista signed in
- **WHEN** he asks for the stream
- **THEN** the answer is status 404 with the problem type `/problems/not-found`

### Requirement: A stream ends and is opened again
A stream SHALL end by itself after `CHANGE_STREAM_MAX_MS` milliseconds,
300000 when the variable is unset, so that the session is checked again
when it is reopened, and SHALL end when the API stops, so that an open
stream never keeps it from stopping. A value that is not a whole number
of at least 100 SHALL stop the API from starting.

#### Scenario: The stream ends after its time
- **GIVEN** an edition `2.0` system with `CHANGE_STREAM_MAX_MS` set to 300, and Marco Bautista's stream open
- **WHEN** 300 milliseconds have passed
- **THEN** the stream has ended, having carried its `ready` event

#### Scenario: A session that has ended cannot reopen the stream
- **GIVEN** Marco Bautista's stream ended, and Marco Bautista signed out
- **WHEN** the stream is asked for again with the same token
- **THEN** the answer is status 401

#### Scenario: An open stream ends when the API stops
- **GIVEN** an edition `2.0` system with `CHANGE_STREAM_MAX_MS` set to 60000, and Marco Bautista's stream open
- **WHEN** the API is closed
- **THEN** his stream ends within five seconds, and the API has stopped

#### Scenario: A value that cannot be a time
- **GIVEN** the configuration with `CHANGE_STREAM_MAX_MS` set to `soon`, to `0` and to `99`
- **WHEN** the configuration is validated
- **THEN** each is refused

### Requirement: The listener recovers
When the API's listening connection to the database is lost, the API SHALL
connect and listen again, and SHALL then send a `changed` event to every
open stream, because a change may have been committed in between.

#### Scenario: The listening connection is cut
- **GIVEN** an edition `2.0` system and Marco Bautista's stream open
- **WHEN** the database ends the API's listening connection
- **THEN** within five seconds his stream carries a `changed` event
- **AND** when Maria Santos's application then arrives, his stream carries another

### Requirement: The console shows a change without being reloaded
In an edition `2.0` console the Applications, Approvals and Bookings lists
and an application's page SHALL show a change made elsewhere without being
reloaded, by reading their data again when the stream says something
changed. The browser SHALL open the stream at the console's own address
and SHALL hold no credential for it. A page with a form to fill in, or a
confirmation, SHALL NOT be refreshed.

#### Scenario: Bookings shows Maria Santos's application as it arrives
- **GIVEN** Marco Bautista with the Bookings list of the console at 4000 open
- **WHEN** Maria Santos applies in the borrower's app and is approved
- **THEN** within five seconds, without reloading, the list shows her application

#### Scenario: An application page follows the borrower's signature
- **GIVEN** Marco Bautista with Maria Santos's application open, its offer awaiting her
- **WHEN** she accepts and signs in the borrower's app
- **THEN** within five seconds, without reloading, the page reads "Ready for booking" and offers "Submit for booking"

#### Scenario: The Applications list shows a referred application as it arrives
- **GIVEN** Paolo Tan with the Applications list of the console at 4000 open
- **WHEN** Joel Reyes applies in the borrower's app
- **THEN** within five seconds, without reloading, the list shows his application

#### Scenario: A form is not refreshed under its user
- **GIVEN** Paolo Tan on the page for a new application, with an amount typed and not yet saved
- **WHEN** Maria Santos applies in the borrower's app
- **THEN** the page is not read again, and what he typed is still there

#### Scenario: The browser holds no credential for the stream
- **GIVEN** Marco Bautista with the Bookings list open
- **WHEN** the requests his browser made are read
- **THEN** the stream was asked for at the console's own address, no request went to the lending API, and none carried an `Authorization` header

#### Scenario: A visitor with no session gets no stream
- **GIVEN** the console at 4000 and a browser with no session cookie
- **WHEN** it asks for the console's stream address
- **THEN** it is sent to the sign-in page, as from any address of the console, and is given no stream

#### Scenario: A session the API no longer accepts gets no stream
- **GIVEN** the console at 4000 and a browser whose session cookie the API does not accept
- **WHEN** it asks for the console's stream address
- **THEN** the answer is status 401 with no body

#### Scenario: A stream that was closed is followed by one reading
- **GIVEN** Marco Bautista with the Bookings list open, and its stream ended after its time
- **WHEN** the browser opens the stream again
- **THEN** the list is read once more, in case something changed in between

#### Scenario: A reading put off for a form is made once the form is gone
- **GIVEN** Paolo Tan on the page of a draft he is editing, and a change announced while its form was on the page
- **WHEN** the form is gone from the page and the stream next sends a `ping`
- **THEN** the page is read again, once

#### Scenario: The relay passes on what the API answered
- **GIVEN** the console's relay, and an API that answers its stream with status 403, with status 404, with status 500, or not at all
- **WHEN** the relay is asked for the stream
- **THEN** it answers 403, 404, 502 and 502, each with no body

#### Scenario: A burst of changes is followed by one reading
- **GIVEN** Marco Bautista with the Bookings list open
- **WHEN** five changes are announced within half a second
- **THEN** the list is read again once, after the last

#### Scenario: Nothing of this in edition 1.0
- **GIVEN** Marco Bautista with the Bookings list of the console at 3000 open
- **WHEN** the requests his browser made are read
- **THEN** no stream was asked for
