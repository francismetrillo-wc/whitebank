# case-history Specification

## Purpose

Keeps a permanent, ordered record of everything that happens to an
application, so that anyone reviewing a case can see who did what and when.

## Requirements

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
summary and time of each entry, and SHALL mark an entry made by the system
and an entry that rests on a simulated service.

#### Scenario: Entries come back in order
- **GIVEN** Paolo Tan created an application for Maria Santos, changed its tenor, and submitted it
- **WHEN** he opens the application
- **THEN** the history lists `APPLICATION_CREATED`, then `APPLICATION_UPDATED`, then `APPLICATION_SUBMITTED`, then `DECISION_MADE`, each numbered higher than the one before

#### Scenario: The console shows the history
- **GIVEN** Paolo Tan has created and submitted an application for Maria Santos
- **WHEN** he opens it in the console
- **THEN** the page lists the two entries by "Paolo Tan", "Loan officer", and then the decision by "System", marked "Simulated", each with its summary and its time in Philippine time

### Requirement: Decisions are recorded as the system's
The system SHALL add an entry to an application's case history for every
decision made for it. The entry SHALL name the system as the actor, with no
person, and SHALL state the policy version, the outcome, the score and grade
where there is one, and each reason in words. It SHALL be marked as
simulated when the decision used a simulated service. It SHALL be saved
together with the decision record and the change of status: all three or
none.

#### Scenario: An approval is recorded
- **GIVEN** Paolo Tan submits Maria Santos's complete draft on 1 December 2026
- **WHEN** the application is opened
- **THEN** its history has, after the submission by Paolo Tan, an entry by System with no role, action `DECISION_MADE`, status `SUBMITTED` before and `AUTO_APPROVED` after, marked simulated
- **AND** the summary reads "Policy v1 approved the application automatically. Score 742, grade A."

#### Scenario: A referral is recorded with its reasons
- **GIVEN** Paolo Tan submits Joel Reyes's complete draft on 1 December 2026
- **WHEN** the application is opened
- **THEN** the entry's summary reads "Policy v1 referred the application for review. Score 612, grade C. Thin credit bureau file. The score is in the referral band, 600 to 699."

#### Scenario: A decline is recorded with its reasons
- **GIVEN** Paolo Tan submits Ramon Cruz's complete draft
- **WHEN** the application is opened
- **THEN** the entry's summary reads "Policy v1 declined the application. No score was calculated. Sanctions or watchlist match."

#### Scenario: The record, the status and the entry are saved together
- **GIVEN** Paolo Tan's complete draft for Maria Santos, and a fault that stops history entries being stored for decisions
- **WHEN** he submits it
- **THEN** the application has no decision record and its status is `SUBMITTED`

### Requirement: A request to run a decision again is recorded
When a person asks for a decision to be run, again or for an application
whose decision did not run, the system SHALL record that request as theirs,
with the status unchanged, before the entry for the decision that follows,
and SHALL save both with that decision or not at all. The summary SHALL say
"again" only when the application already has a decision.

#### Scenario: A decision run again is recorded too
- **GIVEN** Maria Santos's application, referred because the credit bureau did not answer, and Paolo Tan runs the decision again
- **WHEN** the application is opened
- **THEN** the history has two `DECISION_MADE` entries by System, the second with status `REFERRED` before and `AUTO_APPROVED` after
- **AND** between them an entry by Paolo Tan with action `DECISION_RERUN_REQUESTED`, status `REFERRED` before and after

#### Scenario: A first run asked for by a person is recorded
- **GIVEN** Maria Santos's application, left `SUBMITTED` because its decision did not run
- **WHEN** Paolo Tan runs the decision
- **THEN** the history gains an entry by Paolo Tan with action `DECISION_RERUN_REQUESTED` and the summary "Asked for the decision to be run.", and then the `DECISION_MADE` entry by System

#### Scenario: A refused request to run again is not recorded
- **GIVEN** Maria Santos's approved application, with its history
- **WHEN** Paolo Tan asks for its decision to be run again and is refused
- **THEN** the history has no new entry

### Requirement: Review acts are recorded as the person's
The system SHALL add a case-history entry, in the transaction of the act,
for each recommendation, approval, decline, return and escalation: the
person's name and role, the status before and after, and a summary that
states the terms, and for an override, a decline or a return the reason and
what was written. A refused act SHALL leave no entry.

#### Scenario: A recommendation as applied for is recorded
- **GIVEN** Nico Villareal's referred application for ₱250,000.00 over 24 months
- **WHEN** Paolo Tan recommends approval at the same terms
- **THEN** the history gains an entry by Paolo Tan, loan officer, action `RECOMMENDATION_MADE`, status `REFERRED` before and `RECOMMENDED` after
- **AND** the summary reads "Recommended approval of ₱250,000.00 over 24 months, as applied for."

#### Scenario: An override is recorded with its reason
- **GIVEN** Joel Reyes's referred application for ₱200,000.00 over 36 months, for which the system recommends ₱100,000.00 over 36 months
- **WHEN** Paolo Tan recommends approval at ₱120,000.00 over 36 months with the reason `RV-INCOME-VERIFIED` and the rationale "Six months of payslips show a steady income."
- **THEN** the summary reads "Recommended approval of ₱120,000.00 over 36 months, a counter-offer to the ₱200,000.00 over 36 months applied for. This differs from the system's recommendation of ₱100,000.00 over 36 months. Reason: Verified income supports different terms. Rationale: Six months of payslips show a steady income."

#### Scenario: A recommendation to decline is recorded
- **GIVEN** Joel Reyes's referred application
- **WHEN** Paolo Tan recommends decline with the reason `RV-UNVERIFIED` and the rationale "The employer could not be reached."
- **THEN** the summary reads "Recommended that the application be declined. This differs from the system's recommendation of ₱100,000.00 over 36 months. Reason: Information given could not be verified. Rationale: The employer could not be reached."

#### Scenario: An approval is recorded with the authority it was made under
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for approval at ₱120,000.00 over 36 months
- **WHEN** Rina Aquino approves it
- **THEN** the history gains an entry by Rina Aquino, approver, action `APPLICATION_APPROVED`, status `RECOMMENDED` before and `APPROVED` after
- **AND** the summary reads "Approved ₱120,000.00 over 36 months at 1.60% a month (grade C), within an authority of ₱1,000,000.00. Recommended by Paolo Tan."

#### Scenario: A decline by an approver is recorded with its reason
- **GIVEN** Joel Reyes's application, recommended for approval
- **WHEN** Rina Aquino declines it with the reason `RV-AFFORDABILITY` and the note "Obligations were understated."
- **THEN** the history gains an entry with action `APPLICATION_DECLINED`, status `RECOMMENDED` before and `DECLINED` after
- **AND** the summary reads "Declined the application. Reason: Repayment capacity is weaker than the figures show. Note: Obligations were understated."

#### Scenario: A return is recorded with its note
- **GIVEN** Joel Reyes's application, recommended for approval
- **WHEN** Rina Aquino returns it with the note "Please confirm the employment date."
- **THEN** the history gains an entry with action `APPLICATION_RETURNED`, status `RECOMMENDED` before and `REFERRED` after
- **AND** the summary reads "Returned the application to the loan officer. Note: Please confirm the employment date."

#### Scenario: An escalation is recorded with both amounts
- **GIVEN** Rafael Gomez's application, recommended for approval at ₱300,000.00
- **WHEN** Ben Castro escalates it
- **THEN** the history gains an entry by Ben Castro, approver, action `APPLICATION_ESCALATED`, status `RECOMMENDED` before and `ESCALATED` after
- **AND** the summary reads "Escalated the application: ₱300,000.00 is above an authority of ₱250,000.00."

#### Scenario: The act and its entry are saved together
- **GIVEN** Joel Reyes's application, recommended for approval, and a fault that stops history entries being stored
- **WHEN** Rina Aquino approves it
- **THEN** the request fails, the application is still `RECOMMENDED`, and it carries no approved terms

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
