# staff-access Specification

## Purpose

Lets seeded staff sign in to the lending system, and makes the API refuse
every request that does not come from a signed-in user whose role is allowed
to make it.

## Requirements

### Requirement: Seeded staff users
The system SHALL provide five seeded staff users for demonstration: Paolo Tan
(loan officer), Rina Aquino (approver, authority limit ₱1,000,000.00), Ben
Castro (approver, authority limit ₱250,000.00), Marco Bautista (loan
operations) and Ella Reyes (loan operations supervisor). Only approvers have
an authority limit. A restart SHALL NOT duplicate a user or change a user's
id. No API response SHALL contain a password or anything derived from one.

#### Scenario: Every seeded user can sign in after start-up
- **GIVEN** a freshly started system
- **WHEN** paolo.tan, rina.aquino, ben.castro, marco.bautista and ella.reyes each sign in with the demo password
- **THEN** each receives a session, with the name and role listed above

#### Scenario: Starting twice does not duplicate or replace users
- **GIVEN** a system that has already started once
- **WHEN** it starts again
- **THEN** there are still exactly five staff users, each with the id it had before, and paolo.tan can still sign in

#### Scenario: Responses carry no password data
- **GIVEN** Paolo Tan signs in and then requests the current user
- **WHEN** both responses are inspected
- **THEN** neither contains a password or a password hash

### Requirement: Sign-in
The system SHALL let a seeded staff user sign in with their username and the
demo password, and SHALL return a session together with the user's name, role
and, for an approver, authority limit.

#### Scenario: A loan officer signs in
- **GIVEN** the seeded user paolo.tan
- **WHEN** he signs in with the demo password
- **THEN** a session is issued
- **AND** the response names Paolo Tan with the role loan officer and no authority limit

#### Scenario: An approver's authority limit is returned
- **GIVEN** the seeded users rina.aquino and ben.castro
- **WHEN** each signs in with the demo password
- **THEN** Rina Aquino's authority limit is 100000000 centavos and Ben Castro's is 25000000 centavos

#### Scenario: A wrong password is refused
- **GIVEN** the seeded user paolo.tan
- **WHEN** he signs in with a wrong password
- **THEN** the request is refused with status 401 and the problem type `/problems/invalid-credentials`
- **AND** no session is issued

#### Scenario: An unknown username is refused the same way
- **GIVEN** no user named nobody
- **WHEN** someone signs in as nobody
- **THEN** the response is identical to the wrong-password response, so it does not reveal whether a username exists

#### Scenario: An incomplete sign-in request is refused
- **GIVEN** a sign-in request with no password
- **WHEN** it is submitted
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, naming the password field

#### Scenario: A sign-in request with an unknown field is refused
- **GIVEN** a sign-in request for paolo.tan with the demo password and an extra field named role
- **WHEN** it is submitted
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, naming the role field
- **AND** no session is issued

### Requirement: Sessions
The system SHALL require a valid session on every API request except sign-in
and the health check. A session SHALL end on sign-out or eight hours after it
was issued.

#### Scenario: A request without a session is refused
- **GIVEN** no session
- **WHEN** the current user is requested
- **THEN** the request is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: A request with an invalid session is refused
- **GIVEN** a session token that was never issued
- **WHEN** the current user is requested with it
- **THEN** the request is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: A signed-in user can read their own details
- **GIVEN** Marco Bautista is signed in
- **WHEN** he requests the current user
- **THEN** the response names Marco Bautista with the role loan operations

#### Scenario: Sign-out ends the session
- **GIVEN** Ella Reyes is signed in
- **WHEN** she signs out and then requests the current user with the same session
- **THEN** the request is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: A session lasts exactly eight hours
- **GIVEN** Paolo Tan signs in at 01:00:00.000
- **WHEN** the session is issued
- **THEN** its stated expiry is 09:00:00.000 the same day

#### Scenario: A session is accepted until the last millisecond
- **GIVEN** Paolo Tan signed in at 01:00:00.000
- **WHEN** he requests the current user at 08:59:59.999
- **THEN** the request succeeds

#### Scenario: An expired session is refused
- **GIVEN** Paolo Tan signed in at 01:00:00.000
- **WHEN** he requests the current user at 09:00:00.000
- **THEN** the request is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: Expired sessions are removed
- **GIVEN** Marco Bautista's session has expired
- **WHEN** Ella Reyes signs in
- **THEN** Marco Bautista's expired session is no longer stored

### Requirement: Access is denied by default
Every API route SHALL declare which roles may call it, on the route itself or
on the group of routes it belongs to. The system SHALL refuse a route with no
declaration, and SHALL refuse a signed-in user whose role is not among those
declared. A route SHALL be callable without a session only when the route
itself is declared public and no role declaration applies to it.

#### Scenario: A route with no access declaration is refused
- **GIVEN** Rina Aquino is signed in
- **WHEN** she calls a route that declares no allowed roles
- **THEN** the request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A role that is not allowed is refused
- **GIVEN** a route that allows only approvers, and Paolo Tan (loan officer) is signed in
- **WHEN** he calls it
- **THEN** the request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: An allowed role gets through
- **GIVEN** a route that allows only approvers, and Ben Castro (approver) is signed in
- **WHEN** he calls it
- **THEN** the request succeeds

#### Scenario: A declaration on a group applies to a route with none of its own
- **GIVEN** a group of routes declared for approvers only, and a route in it with no declaration of its own
- **WHEN** Paolo Tan (loan officer) calls it, and then Ben Castro (approver)
- **THEN** the first call is refused with status 403 and `/problems/not-permitted`, and the second succeeds

#### Scenario: A route declared both public and restricted is restricted
- **GIVEN** a route declared public and also declared for approvers only
- **WHEN** it is called with no session, and then by Paolo Tan (loan officer)
- **THEN** the first call is refused with status 401 and `/problems/not-signed-in`, and the second with status 403 and `/problems/not-permitted`

#### Scenario: Declaring a whole group of routes public opens none of them
- **GIVEN** a group of routes declared public as a group, one of them for approvers only and one with no declaration of its own
- **WHEN** each is called with no session
- **THEN** each is refused with status 401 and `/problems/not-signed-in`

#### Scenario: A route declared public inside a restricted group is restricted
- **GIVEN** a group of routes declared for approvers only, and a route in it declared public
- **WHEN** it is called with no session, then by Paolo Tan (loan officer), then by Rina Aquino (approver)
- **THEN** the first call is refused with status 401 and `/problems/not-signed-in`, the second with status 403 and `/problems/not-permitted`, and the third succeeds

### Requirement: API reference only in the local environment
The interactive API reference SHALL be served only where the system runs in
the local environment. In every other environment its addresses SHALL not
exist. The system SHALL NOT assume an environment: started without one, it
SHALL refuse to start.

#### Scenario: The reference is served locally
- **GIVEN** the system running in the local environment
- **WHEN** `/api/docs` is requested with no session
- **THEN** the reference is served, and it describes the sign-in route

#### Scenario: The reference does not exist elsewhere
- **GIVEN** the system running in the demo environment
- **WHEN** `/api/docs` or `/api/docs-json` is requested
- **THEN** each is answered with status 404

#### Scenario: The environment is never assumed
- **GIVEN** a configuration that states no environment
- **WHEN** the system is started with it
- **THEN** it refuses to start and names the missing setting

### Requirement: Requests the system cannot process are refused, not failed
The system SHALL refuse a request that contains the NUL character, which the
database cannot store, or a value nested more than ten levels deep. It SHALL
answer with status 400 and the problem type `/problems/validation-failed`,
and SHALL NOT answer with a server error.

#### Scenario: A NUL character in a field is refused
- **GIVEN** a sign-in request whose username contains the NUL character
- **WHEN** it is submitted
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, naming the username field

#### Scenario: A deeply nested request is refused
- **GIVEN** a sign-in request whose username is a list nested 5,000 levels deep
- **WHEN** it is submitted
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, saying the username field is nested too deeply

### Requirement: Rate limiting
The system SHALL limit how many requests one client may make per minute and
SHALL refuse the excess.

#### Scenario: Requests over the limit are refused
- **GIVEN** a limit of 5 requests per minute
- **WHEN** one client requests the health check a sixth time within the minute
- **THEN** it is refused with status 429 and the problem type `/problems/rate-limited`

### Requirement: Console sign-in and sign-out
The staff console SHALL offer a sign-in page, SHALL show the signed-in user's
name and role on every page, and SHALL return a user who is not signed in to
the sign-in page. Where demo hints are switched on, the sign-in page SHALL
offer the seeded users to choose from and show the demo password; where they
are off, it SHALL show neither.

#### Scenario: Signing in through the console
- **GIVEN** the sign-in page
- **WHEN** a staff member enters paolo.tan and the demo password and submits
- **THEN** the console opens and shows "Paolo Tan" and "Loan officer"

#### Scenario: A wrong password in the console
- **GIVEN** the sign-in page
- **WHEN** a staff member enters paolo.tan with a wrong password and submits
- **THEN** the page stays on sign-in and says the username or password is not correct

#### Scenario: Demo hints are shown only where switched on
- **GIVEN** a console with demo hints switched on, and another with them off
- **WHEN** each sign-in page is opened
- **THEN** the first lists the five seeded users and the demo password, and the second lists no users and no password

#### Scenario: Opening the console without a session
- **GIVEN** a browser with no session
- **WHEN** it opens the console's home page
- **THEN** it is taken to the sign-in page

#### Scenario: Signing out of the console
- **GIVEN** Paolo Tan is signed in to the console
- **WHEN** he signs out
- **THEN** he is taken to the sign-in page and the console's home page no longer opens for him

#### Scenario: A sign-out the API did not confirm is not reported as done
- **GIVEN** Paolo Tan is signed in to the console and the API cannot confirm his sign-out
- **WHEN** he signs out
- **THEN** the console says the action did not complete and he remains signed in, so he can try again

#### Scenario: No console page renders without an accepted session
- **GIVEN** a browser holding a session cookie the API does not accept
- **WHEN** it opens the console's home page
- **THEN** no page content is shown and it is taken to the sign-in page
