# loan-applications Specification

## Purpose

Lets a loan officer capture a personal loan application for a seeded
applicant, keep it as a draft, and submit it for a decision, with the
product's limits and the completeness of the application enforced by the API.

## Requirements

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

### Requirement: Seeded applicants
The system SHALL provide five seeded applicants, all synthetic: Maria Santos,
Joel Reyes, Ramon Cruz, Nico Villareal and Rafael Gomez. Each SHALL have a
reference, a date of birth, an employer, an employment start date, and a
monthly income and monthly obligations on file. A loan officer SHALL be able
to list them. A restart SHALL NOT duplicate an applicant or change its id.

#### Scenario: A loan officer lists the applicants
- **GIVEN** Paolo Tan is signed in
- **WHEN** he requests the applicants
- **THEN** there are exactly five, in reference order: `APL-0001` Maria Santos, `APL-0002` Joel Reyes, `APL-0003` Ramon Cruz, `APL-0004` Nico Villareal, `APL-0005` Rafael Gomez

#### Scenario: What is on file for each applicant
- **GIVEN** Paolo Tan is signed in
- **WHEN** he requests the applicants
- **THEN** Maria Santos was born on 1995-03-14, works at Lumen Health Systems since 2019-06-01, and has an income of 7800000 centavos and obligations of 1200000 centavos
- **AND** Joel Reyes was born on 1999-08-22, works at Brightline BPO Services since 2023-09-01, with income 5600000 and obligations 600000
- **AND** Ramon Cruz was born on 1974-05-09, works at Undisclosed trading company since 2021-02-01, with income 6000000 and obligations 0
- **AND** Nico Villareal was born on 1991-01-30, works at Sierra Telecom since 2018-04-01, with income 7000000 and obligations 3010000
- **AND** Rafael Gomez was born on 1982-07-17, works at Gomez Hardware (owner) since 2012-03-01, with income 18000000 and obligations 3500000

#### Scenario: Starting twice does not duplicate or replace applicants
- **GIVEN** a system that has already started once
- **WHEN** it starts again
- **THEN** there are still exactly five applicants and one product, each with the id it had before

#### Scenario: Another role cannot list the applicants
- **GIVEN** Rina Aquino (approver) is signed in
- **WHEN** she requests the applicants
- **THEN** the request is refused with status 403 and the problem type `/problems/not-permitted`

### Requirement: Creating a draft application
A loan officer SHALL be able to create an application for a seeded applicant
on the Personal Loan product. A new application SHALL be a draft with its own
reference: `APP-` followed by six digits, issued in sequence. In a draft the
amount, tenor, declared income, obligations and consents are optional.

#### Scenario: A loan officer creates an application
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos on product `PL` with amount 15000000 centavos, tenor 24 months, declared income 7800000 centavos, obligations 1200000 centavos and all three consents
- **THEN** the application is created with status `DRAFT` and a reference matching `APP-` and six digits
- **AND** it holds exactly those values, names Maria Santos and Personal Loan, and names Paolo Tan as its creator

#### Scenario: A draft may be partial
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Joel Reyes on product `PL` and gives nothing else
- **THEN** the application is created with status `DRAFT`, with no amount, tenor, income or obligations, and none of the three consents

#### Scenario: Two applications get different references
- **GIVEN** Paolo Tan has created an application for Maria Santos
- **WHEN** he creates another for Maria Santos
- **THEN** both exist, and the second has a different, later reference

#### Scenario: An unknown applicant is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for an applicant id that does not exist
- **THEN** the request is refused with status 422 and the problem type `/problems/unknown-applicant`
- **AND** no application is created

#### Scenario: An unknown product is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos on product `HL`
- **THEN** the request is refused with status 422 and the problem type `/problems/unknown-product`
- **AND** no application is created

### Requirement: Values must be well formed
The system SHALL refuse, with status 400 and the problem type
`/problems/validation-failed`, a malformed value: an amount, income or
obligations that is not a whole number, is negative or exceeds 100000000000
centavos; a tenor that is not a whole number, is negative or exceeds 1200
months; a declared income of zero; a consent that is not true or false; an
applicant id that is not an id; or an undefined field. The refusal SHALL name
the field and nothing SHALL be saved.

#### Scenario: A malformed amount is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with an amount of 1500000.5, or the text "150000", or -1
- **THEN** each request is refused with status 400 and the problem type `/problems/validation-failed`, naming the amount field
- **AND** no application is created

#### Scenario: A malformed tenor, income or obligations is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with a tenor of 24.5, or a tenor of -1, or a declared income of -1, or obligations of -1
- **THEN** each request is refused with status 400 and the problem type `/problems/validation-failed`, naming the field concerned
- **AND** no application is created

#### Scenario: A declared income of zero is refused when it is entered
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with a declared income of 0
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, naming the declared income field
- **AND** no application is created

#### Scenario: A draft's income cannot be changed to zero
- **GIVEN** Paolo Tan's draft for Maria Santos with a declared income of 7800000 centavos
- **WHEN** he changes the declared income to 0
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`
- **AND** the draft still holds 7800000 centavos

#### Scenario: A value too large to be real is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with a declared income of 100000000001 centavos, or an amount of 100000000001 centavos, or obligations of 100000000001 centavos, or a tenor of 1201 months
- **THEN** each request is refused with status 400 and the problem type `/problems/validation-failed`, naming the field concerned
- **AND** no application is created

#### Scenario: A consent that is not true or false is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with the credit bureau consent given as the text "yes"
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, naming that consent

#### Scenario: A malformed applicant id is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for the applicant id `not-an-id`
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, naming the applicant field
- **AND** no application is created

#### Scenario: A field the request does not define is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos and adds a field named status with the value `SUBMITTED`
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, naming the status field
- **AND** no application is created

### Requirement: Amounts and tenors stay within the product's limits
The system SHALL refuse an amount or a tenor outside the product's limits
whenever an application is created, changed or submitted. The refusal SHALL
name the field and state the limit. The limits applied SHALL be the ones
stored for the product at that moment.

#### Scenario: An amount below the minimum is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with amount 1999999 centavos (₱19,999.99)
- **THEN** the request is refused with status 422 and the problem type `/problems/outside-product-limits`
- **AND** the refusal names the amount field and says the amount must be between ₱20,000.00 and ₱500,000.00
- **AND** no application is created

#### Scenario: An amount above the maximum is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with amount 50000001 centavos (₱500,000.01)
- **THEN** the request is refused with status 422 and the problem type `/problems/outside-product-limits`, naming the amount field
- **AND** no application is created

#### Scenario: A tenor outside the range is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with a tenor of 5 months, and another with 37 months
- **THEN** each request is refused with status 422 and the problem type `/problems/outside-product-limits`
- **AND** each refusal names the tenor field and says the tenor must be between 6 and 36 months

#### Scenario: An amount or tenor of zero is outside the limits
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with amount 0, and another with a tenor of 0 months
- **THEN** each request is refused with status 422 and the problem type `/problems/outside-product-limits`, naming the amount field and the tenor field respectively

#### Scenario: A large but well-formed amount or tenor is a matter for the limits
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with amount 100000000000 centavos, and another with a tenor of 1200 months
- **THEN** each request is refused with status 422 and the problem type `/problems/outside-product-limits`, not as a malformed value

#### Scenario: Both wrong at once are both reported
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates an application for Maria Santos with amount 100 centavos and a tenor of 60 months
- **THEN** the refusal names both the amount field and the tenor field

#### Scenario: The limits themselves are allowed
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates applications for Maria Santos with amount 2000000 centavos and tenor 6 months, and with amount 50000000 centavos and tenor 36 months
- **THEN** both are created

#### Scenario: A change that breaks a limit is refused and nothing changes
- **GIVEN** Paolo Tan's draft for Maria Santos at 15000000 centavos over 24 months
- **WHEN** he changes the amount to 50000001 centavos
- **THEN** the request is refused with status 422 and the problem type `/problems/outside-product-limits`
- **AND** the draft still holds 15000000 centavos

#### Scenario: A save that changes nothing is not checked, and any real change is
- **GIVEN** Paolo Tan's draft for Rafael Gomez at 50000000 centavos over 36 months, and a product maximum since lowered to 40000000 centavos
- **WHEN** he saves it with the same amount and tenor, and then changes only the tenor to 24 months
- **THEN** the first save is accepted and writes nothing
- **AND** the second is refused with status 422 and the problem type `/problems/outside-product-limits`, naming the amount field, and the tenor is still 36 months

#### Scenario: The limits in force at submission apply
- **GIVEN** Paolo Tan's complete draft for Rafael Gomez at 50000000 centavos over 36 months, and a product maximum since lowered to 40000000 centavos
- **WHEN** he submits the draft
- **THEN** the request is refused with status 422 and the problem type `/problems/outside-product-limits`, saying the amount must be between ₱20,000.00 and ₱400,000.00
- **AND** the application is still a draft

### Requirement: Changing a draft
A loan officer SHALL be able to change a draft's amount, tenor, declared
income, obligations and consents, and to clear any of them. The applicant and
the product SHALL NOT be changeable. An application that is no longer a draft
SHALL NOT be changeable.

#### Scenario: A loan officer completes a partial draft
- **GIVEN** Paolo Tan's partial draft for Joel Reyes
- **WHEN** he sets the amount to 20000000 centavos, the tenor to 36 months, the declared income to 5600000 centavos, the obligations to 600000 centavos and all three consents
- **THEN** the draft holds those values and is still a draft

#### Scenario: Only what is sent is changed
- **GIVEN** Paolo Tan's draft for Maria Santos at 15000000 centavos over 24 months
- **WHEN** he changes only the tenor to 12 months
- **THEN** the tenor is 12 months and the amount is still 15000000 centavos

#### Scenario: A value can be cleared
- **GIVEN** Paolo Tan's draft for Maria Santos with a tenor of 24 months
- **WHEN** he clears the tenor
- **THEN** the draft has no tenor

#### Scenario: The applicant cannot be changed
- **GIVEN** Paolo Tan's draft for Maria Santos
- **WHEN** he sends a change naming Joel Reyes as the applicant
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`
- **AND** the draft is still for Maria Santos

#### Scenario: A submitted application cannot be changed
- **GIVEN** Paolo Tan has submitted his application for Maria Santos
- **WHEN** he changes its amount to 10000000 centavos
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`
- **AND** the amount is unchanged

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

### Requirement: Reading applications
A loan officer SHALL be able to list all applications, newest first, and to
open one with its applicant, product, entered values, status and case
history. What is returned SHALL be what is stored, so it is the same after
signing out and in again.

#### Scenario: Listing applications
- **GIVEN** Paolo Tan created an application for Maria Santos and then one for Joel Reyes
- **WHEN** he lists the applications
- **THEN** Joel Reyes's comes first, and each entry shows its reference, applicant name, amount, tenor and status

#### Scenario: A draft is unchanged after signing out and in again
- **GIVEN** Paolo Tan's draft for Maria Santos with amount 15000000 centavos, tenor 24 months and the credit bureau consent only
- **WHEN** he signs out, signs in again and opens it
- **THEN** every value is as he left it, and the status is still `DRAFT`

#### Scenario: An unknown application is not found
- **GIVEN** Paolo Tan is signed in
- **WHEN** he opens, changes or submits an application id that does not exist
- **THEN** each request is refused with status 404 and the problem type `/problems/not-found`

#### Scenario: A malformed application id is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he opens the application id `not-an-id`
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`

### Requirement: Records carry the tenant identifier
Every product, applicant, application and history entry SHALL be stored with
the identifier of the bank it belongs to. In this release there is one bank,
identified as `whitebank`.

#### Scenario: Stored records name their tenant
- **GIVEN** Paolo Tan creates an application for Maria Santos
- **WHEN** the stored application, its applicant, its product and its history entry are inspected
- **THEN** each carries the tenant identifier `whitebank`

### Requirement: Console application list and capture form
The staff console SHALL give a loan officer a list of applications and a way
to create one: choose a seeded applicant, then enter the amount in pesos, the
tenor in months, the declared income and obligations, and tick the consents.
Choosing an applicant SHALL open the form with the income and obligations on
file already filled in, which the officer may change.

#### Scenario: Creating a draft in the console
- **GIVEN** Paolo Tan is signed in to the console
- **WHEN** he opens New application, chooses Maria Santos, enters an amount of 150,000 and a tenor of 24, and saves the draft
- **THEN** the application page opens showing Maria Santos, Personal Loan, ₱150,000.00 over 24 months and the status Draft
- **AND** the applications list shows it

#### Scenario: Choosing an applicant fills in what is on file
- **GIVEN** Paolo Tan has opened New application, which lists the five seeded applicants
- **WHEN** he chooses Maria Santos
- **THEN** the form opens for Maria Santos with the declared income showing 78,000.00 and the obligations showing 12,000.00

#### Scenario: An amount that is not a peso amount is caught
- **GIVEN** the new-application form with Maria Santos chosen
- **WHEN** Paolo Tan enters an amount of "150k" and saves
- **THEN** nothing is saved and the amount field says to enter an amount in pesos

#### Scenario: An amount outside the limits is shown at the field
- **GIVEN** the new-application form with Maria Santos chosen
- **WHEN** Paolo Tan enters an amount of 600,000 and saves
- **THEN** nothing is saved and the amount field says the amount must be between ₱20,000.00 and ₱500,000.00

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

### Requirement: Capturing is for loan officers, and opening depends on how far an application has come
Creating, changing, submitting and listing applications SHALL be allowed to
loan officers only. Opening one SHALL be allowed to a loan officer, to an
approver once it has a recommendation, and to loan operations once it is
approved; before that an approver or loan operations SHALL be answered as
if it did not exist. The system SHALL refuse every other request and any
caller without a session, and a refused request SHALL change nothing.

#### Scenario: An approver cannot create an application
- **GIVEN** Rina Aquino (approver) is signed in
- **WHEN** she creates an application for Maria Santos
- **THEN** the request is refused with status 403 and the problem type `/problems/not-permitted`
- **AND** no application is created

#### Scenario: Loan operations cannot change or submit a draft
- **GIVEN** Paolo Tan's complete draft for Maria Santos, and Marco Bautista (loan operations) is signed in
- **WHEN** Marco changes its amount, and then submits it
- **THEN** each request is refused with status 403 and the problem type `/problems/not-permitted`
- **AND** the draft is unchanged and still a draft

#### Scenario: Other roles cannot see applications
- **GIVEN** Paolo Tan's draft for Maria Santos
- **WHEN** Marco Bautista (loan operations) and Ella Reyes (loan operations supervisor) each list the applications, and each open that draft
- **THEN** each listing is refused with status 403 and the problem type `/problems/not-permitted`
- **AND** each opening is refused with status 404 and the problem type `/problems/not-found`

#### Scenario: An approver cannot list applications, or open one not yet recommended
- **GIVEN** Paolo Tan's draft for Maria Santos
- **WHEN** Rina Aquino (approver) and Ben Castro (approver) each list the applications, and each open that draft
- **THEN** each listing is refused with status 403 and the problem type `/problems/not-permitted`
- **AND** each opening is refused with status 404 and the problem type `/problems/not-found`

#### Scenario: Loan operations open an application once it is approved, and not before
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan and then approved by Rina Aquino
- **WHEN** Marco Bautista (loan operations) and Ella Reyes (loan operations supervisor) each open it while it is recommended, and again once it is approved
- **THEN** while it is recommended each request is refused with status 404 and the problem type `/problems/not-found`
- **AND** once it is approved each of them receives the application

#### Scenario: A caller without a session is refused
- **GIVEN** no session
- **WHEN** the applications are listed, or one is created
- **THEN** each request is refused with status 401 and the problem type `/problems/not-signed-in`
