## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Every change to an application is recorded
The system SHALL add an entry to an application's case history for every
change to it: its creation, each change to a draft, its submission, each
decision and each review act. Each entry SHALL state who acted (a person's
name and role, or the system), what was done, the status before and after,
a readable summary, and the time. An entry for a changed draft SHALL list
each changed value with its old and new value.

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
