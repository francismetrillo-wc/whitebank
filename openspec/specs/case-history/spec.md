# case-history Specification

## Purpose

Keeps a permanent, ordered record of everything that happens to an
application, so that anyone reviewing a case can see who did what and when.

## Requirements

### Requirement: Every change to an application is recorded
The system SHALL add an entry to an application's case history for every
change to it: when it is created, each time a draft is changed, and when it
is submitted. Each entry SHALL state who acted (name and role), what they
did, the status before and after, a readable summary, and the time. An entry
for a changed draft SHALL list each changed value with its old and new value.

#### Scenario: Creation is recorded
- **GIVEN** Paolo Tan creates an application for Maria Santos with amount 15000000 centavos and tenor 24 months
- **WHEN** the application is opened
- **THEN** its history has one entry: Paolo Tan, loan officer, action `APPLICATION_CREATED`, no status before, status `DRAFT` after
- **AND** the summary reads "Created a Personal Loan application for Maria Santos: ₱150,000.00 over 24 months"

#### Scenario: A change is recorded with old and new values
- **GIVEN** Paolo Tan's draft for Maria Santos at 15000000 centavos over 24 months
- **WHEN** he changes the amount to 20000000 centavos and the tenor to 36 months
- **THEN** the history gains an entry with action `APPLICATION_UPDATED`, status `DRAFT` before and after
- **AND** the entry lists the amount changing from 15000000 to 20000000 and the tenor from 24 to 36, and nothing else

#### Scenario: A save that changes nothing is not recorded
- **GIVEN** Paolo Tan's draft for Maria Santos at 15000000 centavos over 24 months
- **WHEN** he saves it again with the same amount and tenor
- **THEN** the history has no new entry

#### Scenario: Submission is recorded with the consents
- **GIVEN** Paolo Tan's complete draft for Maria Santos
- **WHEN** he submits it
- **THEN** the history gains an entry: Paolo Tan, action `APPLICATION_SUBMITTED`, status `DRAFT` before and `SUBMITTED` after
- **AND** the summary states that consent was recorded for the credit bureau check, data processing, and terms and conditions version 3.2

### Requirement: A change and its history entry are saved together
The system SHALL save a change to an application and the history entry
describing it as one unit: either both are stored or neither is.

#### Scenario: If the entry cannot be stored, the change does not happen
- **GIVEN** Paolo Tan's complete draft for Maria Santos, and a fault that stops history entries being stored
- **WHEN** he submits it
- **THEN** the request fails with status 500, a server failure and not a refusal, because the caller did nothing wrong
- **AND** the application is still a draft and its history is unchanged

### Requirement: A refused request leaves no trace in the history
The system SHALL NOT add a history entry for a request it refuses.

#### Scenario: Refused requests record nothing
- **GIVEN** Paolo Tan's draft for Joel Reyes with one history entry
- **WHEN** Paolo Tan changes its amount to 50000001 centavos, Paolo Tan submits it while it is incomplete, and Marco Bautista (loan operations) tries to submit it
- **THEN** all three requests are refused
- **AND** the history still has exactly one entry

### Requirement: History is permanent
The system SHALL NOT allow a history entry to be changed or removed, one at
a time or all at once. Any attempt SHALL be refused, from any source,
including one that bypasses the API and acts on the stored data directly.
The API SHALL offer no way to change or remove an entry.

#### Scenario: An entry cannot be changed
- **GIVEN** the history entry for the creation of Paolo Tan's application for Maria Santos
- **WHEN** a change to its summary is attempted on the stored data directly, bypassing the API
- **THEN** the attempt is refused and the entry is unchanged

#### Scenario: An entry cannot be removed
- **GIVEN** the history entry for the creation of Paolo Tan's application for Maria Santos
- **WHEN** its removal is attempted on the stored data directly, bypassing the API
- **THEN** the attempt is refused and the entry is still there

#### Scenario: The history cannot be emptied
- **GIVEN** the history entry for the creation of Paolo Tan's application for Maria Santos
- **WHEN** the removal of every entry at once is attempted on the stored data directly, on its own, together with the applications, or by emptying the applications it belongs to
- **THEN** each attempt is refused and the entry is still there

### Requirement: History is shown in the order it happened
The system SHALL return an application's history oldest first, numbered in
the order the entries were made, to anyone allowed to open the application.
The staff console SHALL show it on the application page with the name, role,
summary and time of each entry.

#### Scenario: Entries come back in order
- **GIVEN** Paolo Tan created an application for Maria Santos, changed its tenor, and submitted it
- **WHEN** he opens the application
- **THEN** the history lists `APPLICATION_CREATED`, then `APPLICATION_UPDATED`, then `APPLICATION_SUBMITTED`, each numbered higher than the one before

#### Scenario: The console shows the history
- **GIVEN** Paolo Tan has created and submitted an application for Maria Santos
- **WHEN** he opens it in the console
- **THEN** the page lists both entries with "Paolo Tan", "Loan officer", each summary and each time in Philippine time
