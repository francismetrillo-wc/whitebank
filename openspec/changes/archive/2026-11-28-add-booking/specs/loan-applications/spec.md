## REMOVED Requirements

### Requirement: Only loan officers capture applications
**Reason**: Its name and two of its scenarios are no longer true. "Loan operations cannot open a recommended or an approved application" is replaced by "Loan operations open an application once it is approved, and not before": loan operations may now open an approved application. "Other roles cannot see applications" keeps its name and changes one answer: a loan operations user who opens a draft is now answered 404, as if it did not exist, where the role alone used to be refused with 403. The requirement is replaced by "Capturing is for loan officers, and opening depends on how far an application has come", which carries the four scenarios that have not changed, unchanged.
**Migration**: None. The routes are the same; who may open an application is as the new requirement states.

## ADDED Requirements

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
