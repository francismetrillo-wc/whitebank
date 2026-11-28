## ADDED Requirements

### Requirement: The borrower's journey is recorded
In edition `2.0` the system SHALL add a case-history entry, in the
transaction of the change, for an application received from the app, an
offer prepared or not, a request to prepare one again, an offer accepted
and signed, and the checklist passed. In place of what "Every change to an
application is recorded" says of an arrival, it SHALL be one entry, not
two, whose actor is the channel identity by name and role, neither a
person nor the system. A refused act SHALL leave no entry.

#### Scenario: An application received from the app is recorded
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends Maria Santos's application for ₱150,000.00 over 24 months
- **THEN** its history begins with an entry by "WhiteBank app (simulated)", role `CHANNEL_APP`, action `APPLICATION_RECEIVED`, no status before and `SUBMITTED` after
- **AND** the summary reads "Received from the WhiteBank app (simulated) on Maria Santos's behalf: ₱150,000.00 over 24 months, with all three consents, terms version 3.2."
- **AND** the next entry is the decision, by System

#### Scenario: An offer prepared is recorded
- **GIVEN** Maria Santos's application from the app, with every service answering
- **WHEN** it is approved automatically and its offer prepared
- **THEN** the history gains an entry by System, marked simulated, action `OFFER_PREPARED`, status `AUTO_APPROVED` before and after
- **AND** the summary reads "Offer prepared: ₱150,000.00 over 24 months at 1.20% a month, ₱193,200.00 to repay in 24 instalments. Agreement ENV-000001 sent for signature. Funds to the account ending 4821.", the reference being the envelope's own

#### Scenario: An offer that could not be prepared is recorded
- **GIVEN** Maria Santos's application from the app, and the e-signature service set to answer its next call with an outage
- **WHEN** it is approved automatically
- **THEN** the history gains an entry by System, marked simulated, action `OFFER_NOT_PREPARED`, status `AUTO_APPROVED` before and after, with the summary "Offer not prepared: the e-signature service did not answer (outage)."

#### Scenario: A request to prepare an offer again is recorded
- **GIVEN** Maria Santos's approved application whose offer could not be prepared
- **WHEN** Marco Bautista asks for the offer to be prepared, and it is
- **THEN** the history gains an entry by Marco Bautista, loan operations, action `OFFER_PREPARATION_REQUESTED`, status `AUTO_APPROVED` before and after, and then the `OFFER_PREPARED` entry

#### Scenario: An offer accepted and the checklist passed are recorded
- **GIVEN** Maria Santos's application with an offer awaiting her, and her signature SIG-000001 at the e-signature service
- **WHEN** the channel identity accepts the offer
- **THEN** the history gains an entry by "WhiteBank app (simulated)", marked simulated, action `OFFER_ACCEPTED`, status `AUTO_APPROVED` before and `READY_FOR_BOOKING` after, with the summary "Maria Santos accepted the offer and signed the agreement in the WhiteBank app (simulated): signature SIG-000001."
- **AND** then an entry by System, action `CHECKLIST_PASSED`, status `READY_FOR_BOOKING` before and after, with the summary "Pre-booking checklist passed: approval complete, offer accepted, agreement signed, receiving account on file."

#### Scenario: A refused acceptance is not recorded
- **GIVEN** Maria Santos's application with an offer awaiting her, and no signature at the e-signature service
- **WHEN** the channel identity accepts the offer and is refused
- **THEN** the history has no new entry

#### Scenario: A repeated key is not recorded
- **GIVEN** Maria Santos's application, made by the channel identity with the key `key-maria-1`
- **WHEN** the same request is sent again with that key
- **THEN** the history has no new entry

#### Scenario: An acceptance and its entries are saved together
- **GIVEN** Maria Santos's application with a signed agreement, and a database that refuses new history entries
- **WHEN** the channel identity accepts the offer
- **THEN** the request fails, the application is still `AUTO_APPROVED`, and its offer has no acceptance

### Requirement: A release names the account in edition 2.0
In edition `2.0`, in place of the summary "Booking acts are recorded"
gives for a loan booked, the entry's summary SHALL also name the receiving
account the funds were released to, by its last four characters.

#### Scenario: Maria Santos's loan is booked in edition 2.0
- **GIVEN** Maria Santos's application, ready for booking with the receiving account `SAV-10004821`, submitted for booking by Marco Bautista
- **WHEN** Ella Reyes checks the booking and the loan is booked under the account reference LN-000001
- **THEN** the `LOAN_BOOKED` entry's summary reads "Booked: loan account LN-000001, 24 instalments, ₱193,200.00 to repay. Disbursed ₱150,000.00 to the account ending 4821.", the reference being the account's own

### Requirement: A decision's entry names the policy that made it
In edition `2.0`, in place of the words "Policy v1" in the summaries
"Decisions are recorded as the system's" gives, the entry for a decision
SHALL name the policy version that made it.

#### Scenario: Maria Santos's approval under version 2 is recorded
- **GIVEN** an edition `2.0` system and Paolo Tan's complete draft for Maria Santos
- **WHEN** he submits it and it is approved automatically
- **THEN** the decision's entry, by System and marked simulated, has a summary that begins "Policy v2 approved the application automatically."
