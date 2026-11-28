# simulated-services Specification

## Purpose

Stands in for the external services the lending workflow depends on, so the
whole system runs with no real provider: each simulated service answers the
same way every time for each seeded applicant, says that it is simulated,
and can be made to fail on demand.

## Requirements

### Requirement: Simulated credit bureau
The system SHALL provide a simulated credit bureau that returns, for each
seeded applicant, a fixed file: whether it is a full or a thin file, a
bureau score for a full file, the number of trade lines, whether a payment
was missed in the last 12 months, and whether there is an existing default.
For anyone else it SHALL return a thin file with no trade lines.

#### Scenario: The seeded applicants' files
- **GIVEN** the simulated credit bureau
- **WHEN** it is asked about each seeded applicant
- **THEN** Maria Santos has a full file, bureau score 748, 6 trade lines; Joel Reyes a thin file, no bureau score, 1 trade line; Ramon Cruz a full file, 655, 4 trade lines; Nico Villareal a full file, 671, 5 trade lines; Rafael Gomez a full file, 698, 9 trade lines
- **AND** none of them has a missed payment in the last 12 months or an existing default

#### Scenario: The same question gets the same answer
- **GIVEN** the simulated credit bureau
- **WHEN** it is asked about Maria Santos twice
- **THEN** the two answers are identical

#### Scenario: An applicant the bureau does not know
- **GIVEN** an applicant who is not one of the seeded five
- **WHEN** the simulated credit bureau is asked about them
- **THEN** it returns a thin file with no bureau score and no trade lines

### Requirement: Simulated screening service
The system SHALL provide a simulated screening service that returns, for
each seeded applicant, whether their identity is verified and whether there
is a sanctions or watchlist match. Ramon Cruz SHALL have a match. Everyone
else, seeded or not, SHALL have a verified identity and no match.

#### Scenario: The seeded applicants' screening
- **GIVEN** the simulated screening service
- **WHEN** it is asked about each seeded applicant
- **THEN** all five have a verified identity, Ramon Cruz has a sanctions match, and the other four have none

#### Scenario: An applicant the screening service does not know
- **GIVEN** an applicant who is not one of the seeded five
- **WHEN** the simulated screening service is asked about them
- **THEN** it returns a verified identity and no match

### Requirement: Simulated output is labelled
Everything a simulated service returns SHALL name the provider that produced
it and state that its mode is simulated. A decision record made with a
simulated service, the history entry for that decision, and the console's
view of it SHALL each say that it is simulated.

#### Scenario: An answer says where it came from
- **GIVEN** the simulated credit bureau and the simulated screening service
- **WHEN** each answers
- **THEN** the bureau's answer names the provider `simulated-credit-bureau` and the screening service's names `simulated-screening`, each with the mode `simulated`

#### Scenario: A decision carries the label through
- **GIVEN** Maria Santos's application decided on 1 December 2026
- **WHEN** its decision record and its history are read
- **THEN** the record is marked simulated, both stored answers name their simulated provider, and the history entry for the decision is marked simulated

### Requirement: A simulated service can be made to fail once
Any signed-in user, of any of the four roles, SHALL be able to set the
credit bureau or the screening service to fail on its next call, as an
outage or as a timeout, and to set it back. The failure SHALL apply to
exactly one call, after which the service answers normally again. A service
that does not answer within its waiting time, 3 seconds unless configured
otherwise, SHALL be treated as unavailable.

#### Scenario: Both services answer normally to begin with
- **GIVEN** a freshly started system, and Marco Bautista (loan operations) is signed in
- **WHEN** he reads the simulation settings
- **THEN** the credit bureau and the screening service are each set to answer normally

#### Scenario: Every role can use the settings
- **GIVEN** Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes are each signed in
- **WHEN** each reads the simulation settings, and each sets the credit bureau to be unavailable and back
- **THEN** every request succeeds

#### Scenario: An armed outage is used up by one call
- **GIVEN** Ella Reyes has set the credit bureau to be unavailable for its next call
- **WHEN** Paolo Tan submits Maria Santos's complete draft, and then Joel Reyes's
- **THEN** the first is decided without the credit bureau
- **AND** the second is decided with it, and the settings show the credit bureau answering normally

#### Scenario: A timeout is treated as unavailable
- **GIVEN** the credit bureau is set to time out on its next call
- **WHEN** an application is decided
- **THEN** the decision is made without the credit bureau, within the waiting time and not later

#### Scenario: A failure can be disarmed
- **GIVEN** Rina Aquino has set the screening service to be unavailable for its next call
- **WHEN** she sets it back to answer normally, and Paolo Tan then submits Maria Santos's complete draft
- **THEN** the application is decided with the screening service

#### Scenario: An unknown service or behaviour is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he sets a service named `CORE_BANKING` to fail, and sets the credit bureau to a behaviour named `EXPLODE`
- **THEN** the first is refused with status 404 and the problem type `/problems/not-found`
- **AND** the second with status 400 and the problem type `/problems/validation-failed`

#### Scenario: A caller without a session cannot touch the settings
- **GIVEN** no session
- **WHEN** the simulation settings are read, and the credit bureau is set to fail
- **THEN** each request is refused with status 401 and the problem type `/problems/not-signed-in`

### Requirement: Console simulation controls
The staff console SHALL give every signed-in user a simulation page that
shows each simulated service and how it will answer its next call, and lets
them set an outage or a timeout or set it back. While a failure is armed,
every page of the console shown to a signed-in user SHALL carry a notice
saying so. The page shown in place of one that failed carries none.

#### Scenario: Arming a failure in the console
- **GIVEN** Paolo Tan is signed in to the console
- **WHEN** he opens the simulation page and sets the credit bureau to be unavailable for its next call
- **THEN** the page shows the credit bureau as unavailable for its next call, and every page he opens carries a notice that a simulated failure is armed

#### Scenario: The notice goes when the failure is used
- **GIVEN** a credit bureau outage is armed
- **WHEN** Paolo Tan submits Maria Santos's application and opens the applications list
- **THEN** the notice is no longer shown
