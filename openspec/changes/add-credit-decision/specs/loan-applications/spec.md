## MODIFIED Requirements

### Requirement: Seeded personal loan product
The system SHALL provide one seeded product, Personal Loan (code `PL`), with
an amount range of ₱20,000.00 to ₱500,000.00 and a tenor range of 6 to 36
months, an automatic approval limit of ₱300,000.00, and a monthly add-on
rate for each grade: A 1.20%, B 1.40%, C 1.60%. A loan officer SHALL be able
to read it. The seeded product and applicants are demonstration data: a
restart SHALL put their seeded values back.

#### Scenario: A loan officer reads the product
- **GIVEN** Paolo Tan (loan officer) is signed in
- **WHEN** he requests the products
- **THEN** there is exactly one, with code `PL`, name Personal Loan, minimum amount 2000000 centavos, maximum amount 50000000 centavos, minimum tenor 6 months and maximum tenor 36 months
- **AND** an automatic approval limit of 30000000 centavos, and monthly rates of 120, 140 and 160 basis points for grades A, B and C

#### Scenario: A restart puts the seeded values back
- **GIVEN** the product's maximum amount was changed to 40000000 centavos, and Maria Santos's income on file to 1 centavo, directly in the stored data
- **WHEN** the system starts again
- **THEN** the product's maximum amount is 50000000 centavos and Maria Santos's income on file is 7800000 centavos

#### Scenario: Another role cannot read the product
- **GIVEN** Marco Bautista (loan operations) is signed in
- **WHEN** he requests the products
- **THEN** the request is refused with status 403 and the problem type `/problems/not-permitted`

### Requirement: Submitting an application
A loan officer SHALL be able to submit a complete draft: one with an amount,
a tenor, a declared income, obligations (which may be zero) and all three
consents. The system SHALL record who submitted it, when, and the version
of the terms and conditions consented to, and SHALL then decide it at once,
so that its status becomes `AUTO_APPROVED`, `REFERRED` or `DECLINED`. The
system SHALL refuse to submit an incomplete draft, listing every missing
item, and it SHALL stay a draft.

#### Scenario: A complete draft is submitted
- **GIVEN** Paolo Tan's draft for Maria Santos with amount 15000000 centavos, tenor 24 months, declared income 7800000 centavos, obligations 1200000 centavos and all three consents
- **WHEN** he submits it
- **THEN** it names Paolo Tan as the submitter with the time of submission, and records terms and conditions version 3.2 as the version consented to
- **AND** it has been decided: its status is `AUTO_APPROVED`

#### Scenario: A draft records no terms version
- **GIVEN** Paolo Tan's draft for Maria Santos with all three consents ticked
- **WHEN** he opens it
- **THEN** it has no submitter, no time of submission and no terms version

#### Scenario: Zero obligations is a complete answer
- **GIVEN** Paolo Tan's draft for Ramon Cruz with amount 5000000 centavos, tenor 12 months, declared income 6000000 centavos, obligations 0 and all three consents
- **WHEN** he submits it
- **THEN** it is accepted as complete and decided: it is no longer a draft

#### Scenario: A decision that cannot run leaves the application submitted
- **GIVEN** Paolo Tan's complete draft for Maria Santos, and a fault that stops decision records being stored
- **WHEN** he submits it
- **THEN** the request fails with status 500, a server failure and not a refusal
- **AND** the application is `SUBMITTED`, with its submitter and time recorded and no decision, so the decision can be run again

#### Scenario: Another request decides the application in between
- **GIVEN** Paolo Tan's complete draft for Maria Santos
- **WHEN** he submits it, and a second request runs its decision before the submission's own decision is stored
- **THEN** the submission answers with status 200 and the application, submitted by Paolo Tan and decided
- **AND** the application has exactly one decision record

#### Scenario: An incomplete draft is refused, listing everything missing
- **GIVEN** Paolo Tan's draft for Joel Reyes with amount 20000000 centavos, obligations 600000 centavos, and only the credit bureau and terms consents
- **WHEN** he submits it
- **THEN** the request is refused with status 422 and the problem type `/problems/application-incomplete`
- **AND** the refusal lists the tenor, the declared income and the data processing consent, and nothing else
- **AND** the application is still a draft

#### Scenario: An empty draft lists every item
- **GIVEN** Paolo Tan's partial draft for Joel Reyes with nothing entered
- **WHEN** he submits it
- **THEN** the refusal lists the amount, the tenor, the declared income, the obligations and each of the three consents

#### Scenario: An application cannot be submitted twice
- **GIVEN** Paolo Tan has submitted his application for Maria Santos
- **WHEN** he submits it again
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`
- **AND** the time of submission is unchanged

#### Scenario: Two submissions at the same moment
- **GIVEN** Paolo Tan's complete draft for Maria Santos
- **WHEN** two submissions of it arrive at the same time
- **THEN** exactly one succeeds and the other is refused with status 409 and the problem type `/problems/wrong-state`
- **AND** the application has exactly one decision record

### Requirement: Console confirmation before submission
Choosing Submit application SHALL first save what is in the form, as Save
changes does, and then show a confirmation naming the applicant, the amount
and the tenor. The application SHALL be submitted only when the officer
confirms there. Going back instead SHALL leave it a draft. A submission that
is refused SHALL be explained there, and the console SHALL NOT say that
nothing was submitted when something was.

#### Scenario: Submitting asks for confirmation
- **GIVEN** Paolo Tan's complete draft for Maria Santos, open in the console
- **WHEN** he chooses Submit application
- **THEN** a confirmation shows Maria Santos, ₱150,000.00 and 24 months, and the application is still a draft
- **AND** the application is submitted only when he confirms there

#### Scenario: Submit application saves the form first
- **GIVEN** Paolo Tan's draft for Maria Santos at ₱150,000.00, open in the console
- **WHEN** he changes the amount to 160,000 and chooses Submit application
- **THEN** the confirmation shows ₱160,000.00
- **AND** the draft now holds ₱160,000.00, with that change in its history and no submission

#### Scenario: Declining the confirmation leaves the draft alone
- **GIVEN** the confirmation for submitting Maria Santos's draft
- **WHEN** Paolo Tan goes back to the draft instead of confirming
- **THEN** the application is still a draft, and nothing was added to its history after the confirmation opened

#### Scenario: Confirming twice does not claim that nothing happened
- **GIVEN** Paolo Tan has confirmed the submission of Maria Santos's application
- **WHEN** the same confirmation is sent a second time
- **THEN** he is shown the application with its decision, and is not told that nothing was submitted

#### Scenario: An incomplete submission says what is missing
- **GIVEN** Paolo Tan's draft for Joel Reyes with no tenor and no data processing consent, open in the console
- **WHEN** he chooses Submit application and confirms
- **THEN** the page says the application is incomplete and lists the tenor and the data processing consent as missing
- **AND** the application is still a draft

### Requirement: Console draft and refusals
The application page SHALL let a loan officer change a draft. A refusal of a
saved value SHALL be shown next to its field. An application that is no
longer a draft SHALL be shown with no way to change it. A role the API
refuses SHALL be told so and shown no application data.

#### Scenario: A submitted application is read-only
- **GIVEN** Paolo Tan has submitted his application for Maria Santos
- **WHEN** he opens it in the console
- **THEN** it shows the status Approved automatically and its values, with nothing to edit and no submit button

#### Scenario: A role without access is told so
- **GIVEN** Rina Aquino (approver) is signed in to the console
- **WHEN** she opens the applications list by its address
- **THEN** she is told her role cannot see applications, and no application is shown
