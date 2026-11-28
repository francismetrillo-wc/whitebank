# system-editions Specification

## Purpose

The two editions one codebase runs as, and the one command that starts
both systems side by side: edition 1.0, a loan from a staff member's form
to a booked loan, which never changes; and edition 2.0, which adds the
borrower's journey through systems simulated outside lending. It says what
the switch turns on, that a route of edition 2.0 does not exist in edition
1.0, and how each system says which it is (ADR-005).

## Requirements

### Requirement: The system runs as one of two editions
The API SHALL read its edition, `1.0` or `2.0`, from its configuration at
start-up, and SHALL be edition `1.0` when none is given. It SHALL refuse to
start with any other value, and in edition `2.0` without the addresses of
the customer profile service, the fraud check and the e-signature service
and a channel credential of at least 32 characters. The health answer SHALL
state the edition.

#### Scenario: No edition given means 1.0
- **GIVEN** the API is started with no edition in its configuration
- **WHEN** its health is requested
- **THEN** the answer states the edition `1.0`

#### Scenario: Edition 2.0 is stated
- **GIVEN** the API is started as edition `2.0` with the three service addresses and a channel credential of 32 characters
- **WHEN** its health is requested
- **THEN** the answer states the edition `2.0`

#### Scenario: An unknown edition stops the start
- **GIVEN** a configuration whose edition is `3.0`
- **WHEN** the API is started
- **THEN** it does not start, and the message names the edition

#### Scenario: Edition 2.0 without a service address stops the start
- **GIVEN** a configuration with the edition `2.0` and no address for the e-signature service
- **WHEN** the API is started
- **THEN** it does not start, and the message names the missing address

#### Scenario: Edition 2.0 with a short channel credential stops the start
- **GIVEN** a configuration with the edition `2.0`, the three service addresses and a channel credential of 31 characters
- **WHEN** the API is started
- **THEN** it does not start, and the message names the credential

### Requirement: Edition 1.0 is the system as it was
In edition `1.0` the system SHALL behave as the requirements written
before this change describe. Every route this change adds SHALL be
answered there with status 404 and `/problems/not-found`, whoever calls it
and whatever it carries. A requirement written before this change
describes both editions, unless a requirement of this change says that it
applies in its place in edition `2.0`.

#### Scenario: The routes of edition 2.0 are not found in edition 1.0
- **GIVEN** an edition `1.0` system
- **WHEN** `POST /api/channel/applications`, `GET /api/channel/customers/CUS-0001/applications`, `POST /api/channel/applications/:id/offer/acceptance` and `POST /api/applications/:id/offer` are each called without a session, with the channel credential of a 2.0 system, and by Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes
- **THEN** every call is answered with status 404 and the problem type `/problems/not-found`

#### Scenario: Maria Santos's loan in edition 1.0
- **GIVEN** an edition `1.0` system, and the date 1 December 2026
- **WHEN** Paolo Tan submits Maria Santos's application for ₱150,000.00 over 24 months, Marco Bautista submits it for booking and Ella Reyes checks it
- **THEN** its decision record names the policy version `v1`, its status passes from `AUTO_APPROVED` to `BOOKING_PENDING_CHECK` to `BOOKED`, and it has no offer and no checklist
- **AND** its channel is `STAFF_ASSISTED`

#### Scenario: There is no channel identity in edition 1.0
- **GIVEN** an edition `1.0` system that has started
- **WHEN** the stored users are counted
- **THEN** there are five, and none has the role `CHANNEL_APP`

### Requirement: One command starts both systems
`docker compose up --build` SHALL start the edition `1.0` system at the
addresses it has today (console 3000, API 3001) and the edition `2.0`
system beside it: console 4000, API 4001, the borrower's app 4002, the loan
microservice 4003, the customer profile service 4004, the fraud check 4005
and the e-signature service 4006. Each system SHALL have its own database,
and every port SHALL be published on 127.0.0.1 only.

#### Scenario: Both systems answer after one command
- **GIVEN** `docker compose up --build` has finished starting
- **WHEN** the health of the API at 3001 and of the API at 4001 is requested
- **THEN** the first states the edition `1.0` and the second the edition `2.0`
- **AND** the health of the services at 4003, 4004, 4005 and 4006 each answers with status 200, and the page at 4002 is served

#### Scenario: The two systems share no application
- **GIVEN** both systems started, with no applications
- **WHEN** Paolo Tan saves a draft for Maria Santos in the console at 3000
- **THEN** the applications list of the console at 4000 is empty

### Requirement: The console says when it is edition 2.0
The staff console of an edition `2.0` system SHALL show "Edition 2.0" in
its header on every page shown to a signed-in user. The console of an
edition `1.0` system SHALL show no edition.

#### Scenario: The mark in edition 2.0
- **GIVEN** Paolo Tan is signed in to the console of an edition `2.0` system
- **WHEN** he opens the applications list
- **THEN** the header shows "Edition 2.0"

#### Scenario: No mark in edition 1.0
- **GIVEN** Paolo Tan is signed in to the console of an edition `1.0` system
- **WHEN** he opens the applications list
- **THEN** the header shows no edition
