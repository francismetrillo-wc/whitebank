## ADDED Requirements

### Requirement: A fault of edition 1.0 is corrected in both editions
A fault found in what edition `1.0` does SHALL be corrected in the code
both editions share, and the correction SHALL be recorded in the evidence
log with the test that holds it. For such a correction this applies in
place of "the system SHALL behave as the requirements written" before the
editions describe it, in "Edition 1.0 is the system as it was"; edition
`2.0` SHALL still alter nothing that edition `1.0` does.

#### Scenario: The console of each edition says an income of zero plainly
- **GIVEN** Paolo Tan on the page for a new application, in the console of edition `1.0` and in that of edition `2.0`
- **WHEN** he enters a declared monthly income of 0 and saves
- **THEN** each says "Enter an income above zero, or leave it empty until it is known." at the field, nothing is saved, and neither shows a field name of the API

#### Scenario: A recommendation of nothing is refused in words
- **GIVEN** Paolo Tan on the page to recommend on a referred application
- **WHEN** he enters an amount of 0 and a tenor of 0 and sends
- **THEN** the page says "Enter an amount above zero." and "Enter a tenor of at least one month.", and nothing is sent

#### Scenario: A table wider than a phone says that it scrolls
- **GIVEN** the Applications list, the Approvals list, the Bookings list, a decision's rules and a loan's repayment schedule, on a screen narrower than 640 pixels
- **WHEN** each is shown
- **THEN** each says "Scroll sideways to see every column." above its table, and on a wider screen none does

#### Scenario: A booked loan's terms are headed as booked
- **GIVEN** Maria Santos's loan, booked
- **WHEN** Marco Bautista opens the application
- **THEN** the booking's terms are headed "Booked", and before it is booked "To be booked"

#### Scenario: The server's earlier message does not outlive it
- **GIVEN** Paolo Tan's recommendation refused by the server for lacking a reason, and its message above the form
- **WHEN** he chooses a reason, writes a rationale of nine characters and sends
- **THEN** the field says "Write at least 10 characters.", the earlier message is gone, and nothing is sent
