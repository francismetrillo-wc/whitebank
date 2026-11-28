## ADDED Requirements

### Requirement: Booking acts are recorded
The system SHALL add a case-history entry, in the transaction of the act,
for a booking submitted, checked and retried, each as the person's, and for
a loan booked and a booking failed, each as the system's and marked
simulated. The entries SHALL state the terms, the account reference and the
amounts, or which service failed and how. A refused act SHALL leave no
entry.

#### Scenario: A booking submitted is recorded
- **GIVEN** Maria Santos's application, approved automatically at ₱150,000.00 over 24 months
- **WHEN** Marco Bautista submits it for booking
- **THEN** the history gains an entry by Marco Bautista, loan operations, action `BOOKING_SUBMITTED`, status `AUTO_APPROVED` before and `BOOKING_PENDING_CHECK` after
- **AND** the summary reads "Submitted for booking: ₱150,000.00 over 24 months at 1.20% a month."

#### Scenario: A booking checked and the loan booked are recorded
- **GIVEN** Maria Santos's application, submitted for booking by Marco Bautista
- **WHEN** Ella Reyes checks the booking and the loan is booked, under a core account reference such as LN-000001
- **THEN** the history gains an entry by Ella Reyes, loan operations supervisor, action `BOOKING_CHECKED`, status `BOOKING_PENDING_CHECK` before and after, with the summary "Checked the booking submitted by Marco Bautista."
- **AND** then an entry by System, marked simulated, action `LOAN_BOOKED`, status `BOOKING_PENDING_CHECK` before and `BOOKED` after, with the summary "Booked: loan account LN-000001, 24 instalments, ₱193,200.00 to repay. Disbursed ₱150,000.00.", the reference being the account's own

#### Scenario: A failed booking is recorded
- **GIVEN** Maria Santos's application, submitted for booking, and core banking set to be unavailable
- **WHEN** Ella Reyes checks the booking
- **THEN** after her `BOOKING_CHECKED` entry the history gains an entry by System, marked simulated, action `BOOKING_FAILED`, status `BOOKING_PENDING_CHECK` before and `BOOKING_FAILED` after
- **AND** the summary reads "The booking could not be completed: core banking did not answer. No loan has been recorded. It can be retried safely: the same request is sent again."

#### Scenario: A failure at the disbursement service is recorded
- **GIVEN** Maria Santos's application, submitted for booking, and the disbursement service set to be unavailable
- **WHEN** Ella Reyes checks the booking
- **THEN** the `BOOKING_FAILED` entry's summary reads "The booking could not be completed: the disbursement service did not answer. No loan has been recorded. It can be retried safely: the same request is sent again."

#### Scenario: A failure because an answer did not agree is recorded
- **GIVEN** Maria Santos's application, submitted for booking, and a core banking service whose answer does not agree with the booking
- **WHEN** Ella Reyes checks the booking
- **THEN** the `BOOKING_FAILED` entry's summary reads "The booking could not be completed: the answer from core banking did not agree with the booking, so no funds were requested. No loan has been recorded. A retry sends the same request again; core banking's answer has to be corrected first."

#### Scenario: A failure because the disbursement service's answer did not agree is recorded
- **GIVEN** Maria Santos's application, submitted for booking, and a disbursement service whose answer does not agree with the booking
- **WHEN** Ella Reyes checks the booking
- **THEN** the `BOOKING_FAILED` entry's summary reads "The booking could not be completed: the answer from the disbursement service did not agree with the booking. No loan has been recorded. A retry sends the same request again; the disbursement service's answer has to be corrected first."

#### Scenario: A retry is recorded
- **GIVEN** Maria Santos's booking, failed because core banking was unavailable
- **WHEN** Marco Bautista retries it and the loan is booked
- **THEN** the history gains an entry by Marco Bautista, action `BOOKING_RETRIED`, status `BOOKING_FAILED` before and after, with the summary "Asked for the booking to be tried again."
- **AND** then an entry by System, action `LOAN_BOOKED`, status `BOOKING_FAILED` before and `BOOKED` after

#### Scenario: A retry that fails is recorded
- **GIVEN** Maria Santos's booking, failed because core banking was unavailable, and core banking set to be unavailable again
- **WHEN** Ella Reyes retries it
- **THEN** the history gains an entry by Ella Reyes, action `BOOKING_RETRIED`, and then an entry by System, marked simulated, action `BOOKING_FAILED`, status `BOOKING_FAILED` before and after

#### Scenario: A refused booking act is not recorded
- **GIVEN** Maria Santos's booking awaiting its check
- **WHEN** Marco Bautista submits it for booking again, Marco Bautista checks it, and Ella Reyes retries it
- **THEN** each request is refused, and the history has no new entry

#### Scenario: The loan and its entry are saved together
- **GIVEN** Maria Santos's application, submitted for booking, and a fault that stops history entries being stored
- **WHEN** Ella Reyes checks the booking
- **THEN** the request fails with status 500, the application is still `BOOKING_PENDING_CHECK`, its booking has no checker, and lending holds no loan account and no disbursement
- **AND** when the fault is gone and she checks it again, the loan is booked under the account the core opened the first time, and the funds were released once

## MODIFIED Requirements

### Requirement: Every change to an application is recorded
The system SHALL add an entry to an application's case history for every
change to it: its creation, each change to a draft, its submission, each
decision, each review act and each booking act. Each entry SHALL state who
acted (a person's name and role, or the system), what was done, the status
before and after, a readable summary, and the time. An entry for a changed
draft SHALL list each changed value with its old and new value.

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
