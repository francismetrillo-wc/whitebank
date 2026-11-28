## ADDED Requirements

### Requirement: Policy version 2 decides in edition 2.0
In edition `2.0` the current policy SHALL be version `v2`; in edition `1.0`
it SHALL be `v1`. Version `v2` SHALL decide exactly as `v1` does and add
two referral triggers. Version `v1` SHALL NOT change, and a record SHALL
be replayed under its own version in either edition. Where an earlier
scenario names `v1` on a new decision, its record or its console view, a
decision made in edition `2.0` SHALL name `v2` in its place.

#### Scenario: Maria Santos is approved under version 2
- **GIVEN** an edition `2.0` system, the date 1 December 2026, every simulated service answering, and Paolo Tan's complete draft for Maria Santos: 15000000 centavos over 24 months, declared income 7800000 centavos, obligations 1200000 centavos
- **WHEN** he submits it
- **THEN** the decision names the policy version `v2`, with outcome `APPROVE`, score 742, grade A, no reason codes, and recommended terms of 15000000 centavos over 24 months at 120 basis points a month
- **AND** its rules include the fraud flag and the income mismatch, each not triggered

#### Scenario: The seeded applicants come out as they do under version 1
- **GIVEN** an edition `2.0` system, the date 1 December 2026, and every simulated service answering
- **WHEN** Paolo Tan submits Joel Reyes's application for 20000000 centavos over 36 months, Ramon Cruz's for 5000000 centavos over 12 months, Nico Villareal's and Rafael Gomez's, each with the income and obligations on file
- **THEN** each has the outcome, score, grade, reason codes and recommended terms that version `v1` gives it

#### Scenario: A version 1 record replays under version 1 in an edition 2.0 system
- **GIVEN** a decision record made for Maria Santos by a system running as edition `1.0`, and the same database then opened by a system running as edition `2.0`
- **WHEN** Paolo Tan replays the record
- **THEN** the replay names the policy version `v1` and matches

#### Scenario: A version 2 record replays
- **GIVEN** Maria Santos's decision record made under version `v2`
- **WHEN** Paolo Tan replays it
- **THEN** the replay names the policy version `v2` and matches

### Requirement: A fraud flag refers
In edition `2.0` the system SHALL ask the fraud check about the applicant
when it decides, and SHALL store its answer in the decision record's
inputs. Version `v2` SHALL refer an application that would be approved when
the fraud check flags the applicant, with the code `R-FRAUD-FLAG`. A flag
SHALL never decline, and a decline SHALL stand whatever the fraud check
says.

#### Scenario: A clear answer is stored
- **GIVEN** Maria Santos's application decided in an edition `2.0` system
- **WHEN** Paolo Tan opens its decision record
- **THEN** its inputs hold the fraud check's answer, not flagged, from the provider `simulated-fraud-check` in the mode `simulated`

#### Scenario: A flagged applicant is referred
- **GIVEN** version `v2` and Maria Santos's inputs of 1 December 2026, with a fraud check that answers flagged
- **WHEN** the policy decides
- **THEN** the outcome is `REFER`, with score 742, grade A, the single reason code `R-FRAUD-FLAG` and recommended terms of 15000000 centavos over 24 months

#### Scenario: A flag does not soften or harden a decline
- **GIVEN** version `v2` and Ramon Cruz's inputs, with a fraud check that answers flagged
- **WHEN** the policy decides
- **THEN** the outcome is `DECLINE` with the single reason code `K-SANCTIONS`

### Requirement: A declared income well above the income on file refers
In edition `2.0` the system SHALL ask the customer profile service for the
applicant's income on file when it decides, and SHALL store it in the
record's inputs. Version `v2` SHALL refer an application that would be
approved when the declared income is more than 10% above the income on
file, with the code `R-INCOME-MISMATCH`. Exactly 10% above, equal or lower
SHALL pass. The comparison SHALL be made on whole centavos.

#### Scenario: Exactly 10% above passes
- **GIVEN** an edition `2.0` system, the date 1 December 2026, and Maria Santos's income on file of 7800000 centavos
- **WHEN** Paolo Tan submits her application for 15000000 centavos over 24 months with a declared income of 8580000 centavos
- **THEN** its status is `AUTO_APPROVED` and the income mismatch is not triggered

#### Scenario: One centavo more refers
- **GIVEN** the same system and date
- **WHEN** Paolo Tan submits her application with a declared income of 8580001 centavos
- **THEN** its status is `REFERRED`, with score 742, grade A and the single reason code `R-INCOME-MISMATCH`
- **AND** the rule's value states the declared income, ₱85,800.01, and the income on file, ₱78,000.00

#### Scenario: A lower declared income passes
- **GIVEN** the same system and date
- **WHEN** Paolo Tan submits her application with a declared income of 7000000 centavos
- **THEN** its status is `AUTO_APPROVED` and the income mismatch is not triggered

#### Scenario: The income on file is stored
- **GIVEN** Maria Santos's application decided in an edition `2.0` system
- **WHEN** Paolo Tan opens its decision record
- **THEN** its inputs hold an income on file of 7800000 centavos, from the provider `simulated-customer-profile` in the mode `simulated`

#### Scenario: A mismatch does not change a decline on score
- **GIVEN** version `v2` and inputs that score below 600, with a declared income twice the income on file
- **WHEN** the policy decides
- **THEN** the outcome is `DECLINE` with the single reason code `D-SCORE`

### Requirement: A fraud check or a profile service that does not answer refers
When the fraud check or the customer profile service does not answer, by an
outage, a timeout, an error or an answer that is not well formed, version
`v2` SHALL do what `v1` does for the bureau: evaluate the knockouts it can
and nothing else, refer without a score, with one code for each service
that did not answer and no other, and mark the record as made without it,
so that the decision can be run again. A knockout that fails SHALL still
decline.

#### Scenario: A fraud check outage refers Maria Santos
- **GIVEN** an edition `2.0` system, and the fraud check set to answer its next call with an outage
- **WHEN** Paolo Tan submits Maria Santos's application for 15000000 centavos over 24 months
- **THEN** its status is `REFERRED`, with no score, the single reason code `R-FRAUD-UNAVAILABLE`, and a record marked as made without a service

#### Scenario: A fraud check that stays silent refers the same way
- **GIVEN** an edition `2.0` system, and the fraud check set to answer its next call with a timeout
- **WHEN** Paolo Tan submits Maria Santos's application
- **THEN** after the waiting time its status is `REFERRED` with the single reason code `R-FRAUD-UNAVAILABLE`

#### Scenario: A customer profile outage refers
- **GIVEN** an edition `2.0` system, and the customer profile service set to answer its next call with an outage
- **WHEN** Paolo Tan submits Maria Santos's application
- **THEN** its status is `REFERRED`, with no score and the single reason code `R-PROFILE-UNAVAILABLE`

#### Scenario: The decision is run again once the service is back
- **GIVEN** Maria Santos's application, referred because the fraud check did not answer
- **WHEN** Paolo Tan runs the decision again
- **THEN** its status is `AUTO_APPROVED`, with score 742, and the application has two decision records

#### Scenario: A knockout still declines during an outage
- **GIVEN** an edition `2.0` system, and the fraud check set to answer its next call with an outage
- **WHEN** Paolo Tan submits Ramon Cruz's application
- **THEN** its status is `DECLINED` with the single reason code `K-SANCTIONS`

#### Scenario: Every service down at once
- **GIVEN** version `v2` and Maria Santos's inputs, with the bureau, the screening service, the fraud check and the customer profile service all unavailable
- **WHEN** the policy decides
- **THEN** the outcome is `REFER` with the codes `R-BUREAU-UNAVAILABLE`, `R-SCREENING-UNAVAILABLE`, `R-FRAUD-UNAVAILABLE` and `R-PROFILE-UNAVAILABLE`, in that order, and no score

#### Scenario: A profile service that does not know the customer is treated as no answer
- **GIVEN** an edition `2.0` system whose customer profile service holds no customer `CUS-0005`
- **WHEN** Paolo Tan submits Rafael Gomez's application
- **THEN** its status is `REFERRED` with the single reason code `R-PROFILE-UNAVAILABLE`

### Requirement: Reason codes of version 2
Version `v2` SHALL add four codes, each with its sentence. In edition
`2.0`, in place of the order "Reason codes" gives, codes SHALL be listed
in that order with these in their groups: among the services that did not
answer, after the screening service, `R-FRAUD-UNAVAILABLE` then
`R-PROFILE-UNAVAILABLE`; among the triggers, `R-FRAUD-FLAG` after the
identity and `R-INCOME-MISMATCH` after the debt.

#### Scenario: The new codes and their sentences
- **GIVEN** version `v2`
- **WHEN** its reason codes are read
- **THEN** `R-FRAUD-UNAVAILABLE` reads "The fraud check did not answer.", `R-PROFILE-UNAVAILABLE` "The customer profile service did not answer.", `R-FRAUD-FLAG` "The fraud check raised a flag." and `R-INCOME-MISMATCH` "Declared income is more than 10% above the income on file."
- **AND** every code and sentence of version `v1` is unchanged

#### Scenario: The order of the triggers
- **GIVEN** version `v2` and inputs that would be approved, with an unverified identity, a fraud flag, a thin file, obligations of 45% of income, a declared income twice the income on file and an amount above the automatic approval limit
- **WHEN** the policy decides
- **THEN** the codes are `R-IDENTITY-UNVERIFIED`, `R-FRAUD-FLAG`, `R-THIN-FILE`, `R-DTI`, `R-INCOME-MISMATCH` and `R-AMOUNT`, in that order

### Requirement: Console decision view of version 2
The application page of an edition `2.0` console SHALL show, on a decision
made under version `v2`, the fraud flag and the income mismatch among the
rules with their results and values, the policy version `v2`, and each new
reason code with its sentence.

#### Scenario: An income mismatch in the console
- **GIVEN** Maria Santos's application, referred for a declared income of ₱85,800.01, and Paolo Tan signed in to the console of an edition `2.0` system
- **WHEN** he opens the application
- **THEN** the page shows the outcome as referred, the code `R-INCOME-MISMATCH` with its sentence, the income mismatch rule as triggered with both incomes, the fraud flag as not triggered, and the policy version `v2`

#### Scenario: A fraud check that did not answer in the console
- **GIVEN** Maria Santos's application, referred because the fraud check did not answer
- **WHEN** Paolo Tan opens the application
- **THEN** the page shows the code `R-FRAUD-UNAVAILABLE` with its sentence and offers to run the decision again
