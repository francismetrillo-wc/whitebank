# referral-review Specification

## Purpose

Lets people finish what the automated decision referred: a loan officer
recommends, an approver decides within an authority limit, and nobody
decides their own recommendation.

## Requirements

### Requirement: Recommending on a referred application
A loan officer SHALL be able to recommend on an application that is
`REFERRED` and whose latest decision is complete: approval at an amount and
a tenor, or decline. The application SHALL become `RECOMMENDED`. The
recommendation SHALL record the outcome, the terms, whether they are a
counter-offer to what was applied for, who made it and when. Any other
application SHALL be refused, and a refused request SHALL change nothing.

#### Scenario: Approval as applied for
- **GIVEN** Nico Villareal's application for ₱250,000.00 over 24 months, referred, for which the system recommends the same terms
- **WHEN** Paolo Tan recommends approval at 25000000 centavos over 24 months
- **THEN** the application is `RECOMMENDED`
- **AND** its recommendation is number 1, outcome `APPROVE`, 25000000 centavos, 24 months, not a counter-offer, not an override, made by Paolo Tan

#### Scenario: A counter-offer
- **GIVEN** Joel Reyes's application for ₱200,000.00 over 36 months, referred, for which the system recommends ₱100,000.00 over 36 months
- **WHEN** Paolo Tan recommends approval at 12000000 centavos over 36 months, with the reason `RV-INCOME-VERIFIED` and a rationale
- **THEN** the application is `RECOMMENDED`, and its recommendation is a counter-offer and an override, with the reason and the rationale stored

#### Scenario: A recommendation to decline
- **GIVEN** Joel Reyes's referred application
- **WHEN** Paolo Tan recommends decline, with the reason `RV-UNVERIFIED` and a rationale
- **THEN** the application is `RECOMMENDED`, and its recommendation has outcome `DECLINE`, no amount and no tenor

#### Scenario: Only a referred application can be recommended on
- **GIVEN** a draft, Maria Santos's automatically approved application, Ramon Cruz's declined application, and Joel Reyes's application already recommended
- **WHEN** Paolo Tan recommends approval on each
- **THEN** each request is refused with status 409 and the problem type `/problems/wrong-state`
- **AND** no recommendation is added and no history entry is written

#### Scenario: A decision made without a service is run again first
- **GIVEN** Maria Santos's application, referred because the credit bureau did not answer
- **WHEN** Paolo Tan recommends approval at the terms applied for
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`, and the application is still `REFERRED`

#### Scenario: An unknown or malformed application id
- **GIVEN** Paolo Tan is signed in
- **WHEN** he recommends on an application id that does not exist, and on the id `not-an-id`
- **THEN** the first is refused with status 404 and the problem type `/problems/not-found`
- **AND** the second with status 400 and the problem type `/problems/validation-failed`

#### Scenario: Two recommendations at the same moment
- **GIVEN** Joel Reyes's referred application
- **WHEN** four requests to recommend on it arrive together
- **THEN** exactly one succeeds, the others are refused with status 409, and the application has one recommendation

### Requirement: Recommended terms stay within limits
A recommendation to approve SHALL carry an amount within the product's
limits and not above the amount applied for, and a tenor within the
product's limits. The system SHALL refuse terms outside these with status
422 and the problem type `/problems/terms-not-allowed`, naming the field and
the limit. It SHALL check the terms before it asks whether an override has
its reason. A request that is not well formed SHALL be refused with status
400.

#### Scenario: Terms at and outside the product's limits
- **GIVEN** Joel Reyes's referred application for ₱200,000.00 over 36 months, and the product's limits of ₱20,000.00 to ₱500,000.00 and 6 to 36 months
- **WHEN** Paolo Tan recommends approval at 1999999 centavos, and separately at 5 months and at 37 months, each with a reason and a rationale
- **THEN** each is refused with status 422 and the problem type `/problems/terms-not-allowed`, naming the amount or the tenor and its limits
- **AND** 2000000 centavos over 6 months, with a reason and a rationale, is accepted

#### Scenario: Never more than was applied for
- **GIVEN** Joel Reyes's referred application for ₱200,000.00
- **WHEN** Paolo Tan recommends approval at 20000001 centavos over 36 months, with a reason and a rationale
- **THEN** the request is refused with status 422 and the problem type `/problems/terms-not-allowed`, saying the amount cannot be more than the ₱200,000.00 applied for
- **AND** 20000000 centavos over 36 months, with a reason and a rationale, is accepted

#### Scenario: Terms are checked before the reason
- **GIVEN** Joel Reyes's referred application for ₱200,000.00
- **WHEN** Paolo Tan recommends approval at 20000001 centavos over 36 months with no reason and no rationale
- **THEN** the request is refused with status 422 and the problem type `/problems/terms-not-allowed`, not `/problems/override-reason-required`

#### Scenario: A malformed request is refused before the application is looked at
- **GIVEN** a draft, and an application id that does not exist
- **WHEN** Paolo Tan sends each a decline that carries an amount, and an approval with no terms
- **THEN** every request is refused with status 400 and the problem type `/problems/validation-failed`, not with 404 or 409

#### Scenario: A request that is not well formed
- **GIVEN** Joel Reyes's referred application
- **WHEN** Paolo Tan sends a recommendation with no outcome, with the outcome `MAYBE`, an approval with no amount, an approval with an amount of 1.5, a decline that carries an amount, and an approval that carries a field named `override`
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`, naming the field
- **AND** the application is still `REFERRED`

### Requirement: A recommendation that differs from the system's needs a reason
A recommendation SHALL be an override when it is to decline, or when its
amount or tenor differs from the terms the latest decision recommended. An
override SHALL carry a reason code from the list of review reasons and a
rationale of 10 to 500 characters. Without both the system SHALL refuse it
with status 422 and the problem type `/problems/override-reason-required`,
naming what is missing. Whether it is an override SHALL be decided by the
system, not stated by the caller.

#### Scenario: An override without a reason is refused
- **GIVEN** Joel Reyes's referred application, for which the system recommends ₱100,000.00 over 36 months
- **WHEN** Paolo Tan recommends approval at 12000000 centavos over 36 months with no reason code and no rationale
- **THEN** the request is refused with status 422 and the problem type `/problems/override-reason-required`, naming the reason code and the rationale
- **AND** the application is still `REFERRED`, with no recommendation and no new history entry

#### Scenario: An override with only one of the two is refused
- **GIVEN** Joel Reyes's referred application
- **WHEN** Paolo Tan recommends approval at 12000000 centavos over 36 months with a reason code and no rationale, and separately with a rationale and no reason code
- **THEN** each is refused with status 422 and the problem type `/problems/override-reason-required`, naming only what is missing

#### Scenario: Agreeing with the system needs no reason
- **GIVEN** Joel Reyes's referred application, for which the system recommends ₱100,000.00 over 36 months
- **WHEN** Paolo Tan recommends approval at 10000000 centavos over 36 months with no reason
- **THEN** the application is `RECOMMENDED`, and its recommendation is a counter-offer and not an override

#### Scenario: A different tenor is an override too
- **GIVEN** Joel Reyes's referred application, for which the system recommends ₱100,000.00 over 36 months
- **WHEN** Paolo Tan recommends approval at 10000000 centavos over 24 months with no reason
- **THEN** the request is refused with status 422 and the problem type `/problems/override-reason-required`

#### Scenario: A decline always needs a reason
- **GIVEN** Nico Villareal's referred application
- **WHEN** Paolo Tan recommends decline with no reason code and no rationale
- **THEN** the request is refused with status 422 and the problem type `/problems/override-reason-required`

#### Scenario: A reason that is not on the list, or a rationale too short
- **GIVEN** Joel Reyes's referred application
- **WHEN** Paolo Tan recommends decline with the reason code `BECAUSE`, and separately with a rationale of 9 characters
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`

### Requirement: Review reasons
The system SHALL keep one list of review reasons, each a stable code with a
sentence, used for overrides and for declines by a person: `RV-INCOME-VERIFIED`,
`RV-REPAYMENT-HISTORY`, `RV-AFFORDABILITY`, `RV-UNVERIFIED`,
`RV-NEW-INFORMATION` and `RV-OTHER`. Loan officers and approvers SHALL be
able to read the list.

#### Scenario: The codes and their sentences
- **GIVEN** Paolo Tan (loan officer) and Rina Aquino (approver) are each signed in
- **WHEN** each reads the review reasons
- **THEN** each receives the six codes in the order above, with the sentences "Verified income supports different terms.", "Repayment history with the bank supports it.", "Repayment capacity is weaker than the figures show.", "Information given could not be verified.", "Information the automated decision did not have." and "Other, explained in the note."

### Requirement: Approvers decide within their authority
An approver SHALL be able to approve or decline a `RECOMMENDED` or
`ESCALATED` application only when the amount at stake is not above their
authority limit. The amount at stake SHALL be the recommended amount, or the
amount applied for when the recommendation is to decline. Above the limit
the system SHALL refuse with status 403 and the problem type
`/problems/above-authority`, stating both amounts, and SHALL change nothing.

#### Scenario: At the limit
- **GIVEN** Nico Villareal's application, recommended by Paolo Tan for approval at ₱250,000.00 over 24 months as applied for, and Ben Castro's authority limit of ₱250,000.00
- **WHEN** Ben Castro approves it
- **THEN** the application is `APPROVED`

#### Scenario: One centavo above the limit
- **GIVEN** Rafael Gomez's application, recommended by Paolo Tan for approval at 25000001 centavos over 36 months, with a reason and a rationale because it differs from the system's ₱300,000.00
- **WHEN** Ben Castro approves it
- **THEN** the request is refused with status 403 and the problem type `/problems/above-authority`, stating ₱250,000.01 and ₱250,000.00
- **AND** the application is still `RECOMMENDED` and its history has no new entry

#### Scenario: Declining is within authority too
- **GIVEN** Rafael Gomez's application, recommended by Paolo Tan for approval at ₱300,000.00 over 36 months
- **WHEN** Ben Castro declines it with a reason and a note
- **THEN** the request is refused with status 403 and the problem type `/problems/above-authority`, and the application is still `RECOMMENDED`

#### Scenario: A recommendation to decline is measured by the amount applied for
- **GIVEN** Rafael Gomez's application for ₱500,000.00, recommended by Paolo Tan for decline, with a reason and a rationale
- **WHEN** Ben Castro declines it, and then Rina Aquino declines it
- **THEN** Ben Castro is refused with status 403 and the problem type `/problems/above-authority`, stating ₱500,000.00
- **AND** Rina Aquino's request succeeds and the application is `DECLINED`

### Requirement: Approving
An approver SHALL be able to approve a recommendation to approve, at the
recommended terms and no others: the request carries nothing, and one that
carries any field SHALL be refused with status 400. The application SHALL
become `APPROVED` and carry its approved terms: the recommended amount and
tenor, and the grade and monthly rate of its latest decision. An application
approved automatically SHALL carry the terms and price its decision
recommended.

#### Scenario: A counter-offer is approved
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for approval at ₱120,000.00 over 36 months, decided at grade C
- **WHEN** Rina Aquino approves it
- **THEN** the application is `APPROVED` with approved terms of 12000000 centavos, 36 months, grade C and 160 basis points a month

#### Scenario: An automatic approval carries approved terms
- **GIVEN** Paolo Tan submits Maria Santos's application for ₱150,000.00 over 24 months on 1 December 2026
- **WHEN** the application is opened
- **THEN** it is `AUTO_APPROVED` with approved terms of 15000000 centavos, 24 months, grade A and 120 basis points a month

#### Scenario: An application not yet approved carries none
- **GIVEN** Joel Reyes's referred application, and the same application once recommended
- **WHEN** each is opened
- **THEN** neither carries approved terms

#### Scenario: An earlier automatic approval is given its approved terms
- **GIVEN** Maria Santos's application, approved automatically before approved terms were kept
- **WHEN** the system is upgraded and the application is opened
- **THEN** it carries approved terms of 15000000 centavos, 24 months, grade A and 120 basis points a month, taken from its decision

#### Scenario: A recommendation to decline cannot be approved
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for decline
- **WHEN** Rina Aquino approves it
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`, and the application is still `RECOMMENDED`

#### Scenario: An approval that carries terms is refused
- **GIVEN** Joel Reyes's application, recommended for approval at ₱120,000.00 over 36 months
- **WHEN** Rina Aquino approves it with a request that carries an amount of 20000000 centavos
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`, and the application is still `RECOMMENDED`

#### Scenario: Two approvals at the same moment
- **GIVEN** Joel Reyes's application, recommended for approval
- **WHEN** Rina Aquino sends four requests to approve it together
- **THEN** exactly one succeeds, the others are refused with status 409, and the history has one approval entry

### Requirement: Declining and returning
An approver SHALL be able to decline an application awaiting approval, with
a review reason and a note of 10 to 500 characters: it becomes `DECLINED`
and carries no approved terms. Any approver other than the maker SHALL be
able to return it to the loan officer, whatever its amount, with a note of
10 to 500 characters: it becomes `REFERRED` again and can be recommended on
again. A request without what it needs SHALL be refused with status 400.

#### Scenario: An approver declines a recommended approval
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for approval at ₱120,000.00 over 36 months
- **WHEN** Rina Aquino declines it with the reason `RV-AFFORDABILITY` and a note
- **THEN** the application is `DECLINED`, with no approved terms

#### Scenario: An approver confirms a recommendation to decline
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for decline
- **WHEN** Rina Aquino declines it with a reason and a note
- **THEN** the application is `DECLINED`

#### Scenario: Returning to the loan officer
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for approval at ₱120,000.00 over 36 months
- **WHEN** Rina Aquino returns it with a note, and Paolo Tan then recommends approval at ₱100,000.00 over 36 months
- **THEN** after the return the application is `REFERRED`, and after the second recommendation it is `RECOMMENDED` with recommendation number 2 for 10000000 centavos
- **AND** the application has two recommendations

#### Scenario: Returning does not need authority
- **GIVEN** Rafael Gomez's application, recommended for approval at ₱300,000.00, and a second such application that Ben Castro has escalated
- **WHEN** Ben Castro, whose authority limit is ₱250,000.00, returns each with a note
- **THEN** each becomes `REFERRED`

#### Scenario: A decline or a return without what it needs
- **GIVEN** Joel Reyes's application, recommended for approval
- **WHEN** Rina Aquino declines it with no reason, with the reason code `BECAUSE`, with a reason and no note, and with a field named `amountCentavos`; and returns it with a note of 9 characters
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`, naming the field, and the application is still `RECOMMENDED`

### Requirement: Escalating
An approver whose authority limit is below the amount at stake SHALL be able
to escalate a `RECOMMENDED` application: it becomes `ESCALATED`, and an
approver whose limit covers the amount can then approve or decline it. The
system SHALL refuse an escalation by an approver whose limit covers the
amount, and of an application that is already `ESCALATED`, with status 409
and the problem type `/problems/wrong-state`. An escalation carries nothing.

#### Scenario: Escalating a case above one's authority
- **GIVEN** Rafael Gomez's application, recommended by Paolo Tan for approval at ₱300,000.00 over 36 months
- **WHEN** Ben Castro escalates it
- **THEN** the application is `ESCALATED`

#### Scenario: An approver with enough authority decides the escalated case
- **GIVEN** Rafael Gomez's application at ₱300,000.00, escalated by Ben Castro
- **WHEN** Ben Castro approves it, and then Rina Aquino approves it
- **THEN** Ben Castro is refused with status 403 and the problem type `/problems/above-authority`
- **AND** Rina Aquino's request succeeds: the application is `APPROVED` with approved terms of 30000000 centavos, 36 months, grade B and 140 basis points a month

#### Scenario: A case within one's authority is not escalated
- **GIVEN** Rafael Gomez's application, recommended for approval at ₱300,000.00
- **WHEN** Rina Aquino escalates it
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`, and the application is still `RECOMMENDED`

#### Scenario: An escalated case is not escalated again
- **GIVEN** Rafael Gomez's application at ₱300,000.00, escalated by Ben Castro
- **WHEN** Ben Castro escalates it again
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`

### Requirement: An approver's act needs an application awaiting approval
Approving, declining, returning and escalating SHALL be refused, in this
order: for an application that does not exist or has never been
recommended, with status 404; for one that is not `RECOMMENDED` or
`ESCALATED`, with status 409 and the problem type `/problems/wrong-state`;
then for its maker; and last by the rule of the act itself. A malformed id
SHALL be refused with status 400. A refused act SHALL change nothing.

#### Scenario: An unknown or malformed application id for an approver's act
- **GIVEN** Rina Aquino is signed in
- **WHEN** she approves, declines, returns and escalates an application id that does not exist, and then the id `not-an-id`, each decline with a reason and a note and each return with a note
- **THEN** each request with the unknown id is refused with status 404 and the problem type `/problems/not-found`
- **AND** each with `not-an-id` is refused with status 400 and the problem type `/problems/validation-failed`

#### Scenario: An application never recommended is not found by an approver's act
- **GIVEN** Joel Reyes's referred application and Maria Santos's automatically approved application, neither ever recommended
- **WHEN** Rina Aquino approves, declines, returns and escalates each, each decline with a reason and a note and each return with a note
- **THEN** every request is refused with status 404 and the problem type `/problems/not-found`, and neither application changes

#### Scenario: Only an application awaiting approval can be acted on
- **GIVEN** an application Rina Aquino has approved, one she has declined, and one she has returned to the loan officer
- **WHEN** Rina Aquino approves, declines, returns and escalates each, each decline with a reason and a note and each return with a note
- **THEN** every request is refused with status 409 and the problem type `/problems/wrong-state`, and no history entry is written

#### Scenario: The status is checked before the authority
- **GIVEN** Rafael Gomez's application at ₱300,000.00, already approved by Rina Aquino
- **WHEN** Ben Castro, whose authority limit is ₱250,000.00, approves it
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`, not `/problems/above-authority`

### Requirement: Nobody decides their own recommendation
The user who made an application's latest recommendation SHALL NOT approve,
decline, return or escalate it, whatever their role. The system SHALL
compare user ids, refuse with status 403 and the problem type
`/problems/maker-checker`, and change nothing. It SHALL make this check
before it looks at the authority limit. A recommendation SHALL record who
escalated it and who decided it, and the database SHALL refuse a row in
which either is its maker.

#### Scenario: The maker of a recommendation cannot approve it
- **GIVEN** Joel Reyes's application, recommended for approval at ₱120,000.00, where the recorded maker of the recommendation is Rina Aquino
- **WHEN** Rina Aquino approves it
- **THEN** the request is refused with status 403 and the problem type `/problems/maker-checker`
- **AND** the application is still `RECOMMENDED` and its history has no new entry

#### Scenario: Another approver can
- **GIVEN** the same application, whose recommendation Rina Aquino is recorded as having made
- **WHEN** Ben Castro approves it
- **THEN** the application is `APPROVED`

#### Scenario: The maker cannot decline, return or escalate it either
- **GIVEN** Rafael Gomez's application, recommended for approval at ₱300,000.00, where the recorded maker of the recommendation is Ben Castro
- **WHEN** Ben Castro declines it, returns it, and escalates it
- **THEN** each request is refused with status 403 and the problem type `/problems/maker-checker`
- **AND** the decline is not answered as above his authority, although ₱300,000.00 is above it

#### Scenario: A recommendation records who escalated and who decided it
- **GIVEN** Rafael Gomez's application, recommended by Paolo Tan for approval at ₱300,000.00, escalated by Ben Castro and approved by Rina Aquino
- **WHEN** the application is opened
- **THEN** its recommendation says it was escalated by Ben Castro and approved by Rina Aquino, each with the time

#### Scenario: The database refuses a recommendation decided by its maker
- **GIVEN** a recommendation made by Paolo Tan
- **WHEN** a change is made directly on the stored data to record Paolo Tan as the user who decided it, and separately as the user who escalated it
- **THEN** the database refuses each change

### Requirement: A recommendation is permanent
What a recommendation recommends, its reason and its maker SHALL NOT change
once it is made, and a recommendation SHALL NOT be removed. Who escalated
it, and how it ended, SHALL each be recorded once and not changed
afterwards, and an escalation SHALL NOT be recorded on a recommendation
that has ended. The database SHALL refuse anything else, so that what an
approver approves is what the officer recommended.

#### Scenario: What was recommended cannot be changed, removed or emptied
- **GIVEN** Joel Reyes's application, recommended for approval at ₱120,000.00
- **WHEN** a change to the amount, to the outcome and to the maker, a removal, and the removal of every recommendation at once are each made directly on the stored data
- **THEN** the database refuses each, and an approval then approves 12000000 centavos

#### Scenario: An escalation and an ending are recorded once
- **GIVEN** Rafael Gomez's application, escalated by Ben Castro and approved by Rina Aquino
- **WHEN** the time of the escalation, and then the ending, are changed directly on the stored data
- **THEN** the database refuses each

#### Scenario: A recommendation that has ended cannot be escalated
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan and approved by Rina Aquino without an escalation
- **WHEN** an escalation by Ben Castro is written directly on the stored data
- **THEN** the database refuses it, and the recommendation still has no escalation

### Requirement: Review is by role
Recommending SHALL be allowed to loan officers only. Approving, declining,
returning, escalating and reading the approvals list SHALL be allowed to
approvers only. The system SHALL refuse every other role with status 403 and
the problem type `/problems/not-permitted`, and any caller without a session
with status 401, and a refused request SHALL change nothing.

#### Scenario: A loan officer cannot approve
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for approval
- **WHEN** Paolo Tan approves it, declines it, returns it, escalates it, and reads the approvals list
- **THEN** each request is refused with status 403 and the problem type `/problems/not-permitted`, and the application is still `RECOMMENDED`

#### Scenario: An approver cannot recommend
- **GIVEN** Joel Reyes's referred application
- **WHEN** Rina Aquino recommends approval on it
- **THEN** the request is refused with status 403 and the problem type `/problems/not-permitted`, and the application is still `REFERRED`

#### Scenario: Loan operations can do none of it
- **GIVEN** Joel Reyes's application, referred and then recommended
- **WHEN** Marco Bautista (loan operations) and Ella Reyes (loan operations supervisor) each recommend, approve, decline, return, escalate, read the approvals list and read the review reasons
- **THEN** every request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A caller without a session cannot review
- **GIVEN** no session
- **WHEN** each of the review routes is called
- **THEN** each request is refused with status 401 and the problem type `/problems/not-signed-in`

### Requirement: Approvers see what has come to them
An approver SHALL be able to open an application that has at least one
recommendation, with its applicant, values, latest decision, latest
recommendation and history. Any other application SHALL be answered to an
approver as not found (ADR-002 R6). The latest recommendation SHALL be the
one with the highest number; it stays on the application after it is
decided or returned, and says how it ended.

#### Scenario: An approver opens a recommended application
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan for approval at ₱120,000.00 over 36 months
- **WHEN** Rina Aquino opens it
- **THEN** she receives the applicant, the values applied for, the decision with score 612 and grade C, the recommendation and the history

#### Scenario: An approver cannot open what has not been recommended
- **GIVEN** a draft, Joel Reyes's referred application, Maria Santos's automatically approved application and Ramon Cruz's declined application
- **WHEN** Rina Aquino opens each
- **THEN** each request is refused with status 404 and the problem type `/problems/not-found`, exactly as an application that does not exist

### Requirement: The approvals list
The approvals list SHALL show an approver the applications that are
`RECOMMENDED` or `ESCALATED`, in the order their latest recommendations were
made, earliest first and by reference when two were made at the same
moment, each with its recommended terms, who recommended it, whether the
amount is within the caller's authority, and whether the caller made the
recommendation. An escalation does not change the order.

#### Scenario: The approvals list
- **GIVEN** Joel Reyes's application recommended at ₱120,000.00, and after it Rafael Gomez's recommended at ₱300,000.00 and escalated by Ben Castro, Nico Villareal's still referred, and Maria Santos's approved automatically
- **WHEN** Ben Castro and Rina Aquino each read the approvals list
- **THEN** each sees Joel Reyes's and then Rafael Gomez's, and no other
- **AND** for Ben Castro, Joel Reyes's is within his authority and Rafael Gomez's is not; for Rina Aquino both are

#### Scenario: A returned recommendation stays on the application
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan and returned by Rina Aquino
- **WHEN** Paolo Tan opens it, and Rina Aquino opens it
- **THEN** each sees the status `REFERRED` and recommendation number 1, marked as returned by Rina Aquino

#### Scenario: Two cases recommended at the same moment
- **GIVEN** Joel Reyes's application and then Rafael Gomez's, recommended at the same moment
- **WHEN** Rina Aquino reads the approvals list
- **THEN** Joel Reyes's comes first, by its lower reference

#### Scenario: A decided application leaves the list and stays readable
- **GIVEN** Joel Reyes's application, approved by Rina Aquino
- **WHEN** Rina Aquino reads the approvals list and then opens the application
- **THEN** the list does not show it, and the application opens with the status `APPROVED`

### Requirement: The application states what the caller may do
An application returned to a signed-in user SHALL state the review actions
that user may take on it now, among recommend, approve, decline, return and
escalate; why deciding is not offered to an approver, when it is not; and,
for an approver, the amount at stake and their authority limit. What it
states SHALL be what the system would allow, so that a console never works a
permission out.

#### Scenario: A loan officer on a referral
- **GIVEN** Joel Reyes's referred application, and the same application once recommended
- **WHEN** Paolo Tan opens each
- **THEN** the first offers `RECOMMEND` and the second offers nothing

#### Scenario: A loan officer on a referral made without a service
- **GIVEN** Maria Santos's application, referred because the credit bureau did not answer
- **WHEN** Paolo Tan opens it
- **THEN** it offers no review action, and says the decision can be run

#### Scenario: An approver within authority
- **GIVEN** Joel Reyes's application, recommended for approval at ₱120,000.00
- **WHEN** Rina Aquino opens it
- **THEN** it offers `APPROVE`, `DECLINE` and `RETURN`, nothing is blocked, and the amount at stake is 12000000 centavos against a limit of 100000000

#### Scenario: An approver above authority
- **GIVEN** Rafael Gomez's application, recommended for approval at ₱300,000.00
- **WHEN** Ben Castro opens it, and opens it again after escalating it
- **THEN** it first offers `ESCALATE` and `RETURN`, blocked as above his authority, with 30000000 centavos against a limit of 25000000
- **AND** after the escalation it offers `RETURN` only

#### Scenario: An approver on a recommendation to decline
- **GIVEN** Joel Reyes's application, recommended for decline
- **WHEN** Rina Aquino opens it
- **THEN** it offers `DECLINE` and `RETURN`, and not `APPROVE`

#### Scenario: The maker of the recommendation
- **GIVEN** Joel Reyes's application, where the recorded maker of the recommendation is Rina Aquino
- **WHEN** Rina Aquino opens it
- **THEN** it offers nothing, blocked as her own recommendation

### Requirement: Console recommendation
The application page SHALL offer a loan officer "Recommend" on an
application the API says may be recommended on, leading to a page that
states what a recommendation does, holds the outcome, the terms (starting
from the system's recommended terms), the reason and the rationale, and has
the one button that sends it. A refusal SHALL be explained there. Afterwards
the application page SHALL show the status and the recommendation.

#### Scenario: Recommending a counter-offer in the console
- **GIVEN** Joel Reyes's referred application, open in the console as Paolo Tan
- **WHEN** he chooses Recommend, enters 120,000 over 36 months with a reason and a rationale, and sends it
- **THEN** the application page shows "Recommended, awaiting approval" and the recommendation: approval at ₱120,000.00 over 36 months, a counter-offer, an override, with the reason and the rationale

#### Scenario: The form starts from the system's recommended terms
- **GIVEN** Joel Reyes's referred application, for which the system recommends ₱100,000.00 over 36 months
- **WHEN** Paolo Tan opens the recommendation page
- **THEN** the amount field holds 100,000.00 and the tenor field 36

#### Scenario: An override without a reason is explained
- **GIVEN** the recommendation page for Joel Reyes's application
- **WHEN** Paolo Tan sends approval at 120,000 over 36 months with no reason and no rationale
- **THEN** the page says a reason and a rationale are needed because this differs from the system's recommendation, and the application is still referred

#### Scenario: Nothing to recommend on
- **GIVEN** Maria Santos's automatically approved application
- **WHEN** Paolo Tan opens it, and opens its recommendation page by its address
- **THEN** the application page offers no Recommend, and the recommendation page sends him back to the application

### Requirement: Console approvals
The console SHALL give an approver an Approvals list, and on the application
page the recommendation, the amount against their authority, and only the
actions the API allows them. Each action SHALL lead to a page that states
what it does, holds what it needs, and has the one button that does it; a
refusal SHALL be explained there. A role the API refuses SHALL be told so
and shown no data.

#### Scenario: Approving in the console
- **GIVEN** Joel Reyes's application, recommended for approval at ₱120,000.00 over 36 months, and Rina Aquino signed in to the console
- **WHEN** she opens Approvals, opens the application, chooses Approve and confirms
- **THEN** the confirmation names Joel Reyes, ₱120,000.00 and 36 months before she confirms
- **AND** afterwards the application page shows "Approved" with the approved terms, and Approvals no longer lists it

#### Scenario: Above authority in the console
- **GIVEN** Rafael Gomez's application, recommended for approval at ₱300,000.00, and Ben Castro signed in to the console
- **WHEN** he opens the application, and then chooses Escalate and confirms
- **THEN** the page first says ₱300,000.00 is above his authority of ₱250,000.00 and offers Escalate and Return, and not Approve or Decline
- **AND** afterwards it shows "Escalated to a higher authority"

#### Scenario: Declining in the console needs a reason
- **GIVEN** the decline page for Joel Reyes's recommended application, as Rina Aquino
- **WHEN** she sends it with no reason and no note, and then with both
- **THEN** the first is not sent and the page says what is missing
- **AND** after the second the application page shows "Declined"

#### Scenario: Returning in the console
- **GIVEN** Joel Reyes's recommended application, as Rina Aquino
- **WHEN** she chooses Return, enters a note and confirms, and Paolo Tan then opens the application
- **THEN** Paolo Tan sees "Referred for review", the note in the history, and Recommend offered again

#### Scenario: A refusal is explained
- **GIVEN** the approval page for Joel Reyes's application, kept open by Rina Aquino since before Ben Castro approved it
- **WHEN** she confirms
- **THEN** she is shown the application as it now is, and told the action could not be taken because the application has changed

#### Scenario: Each role is offered its own work
- **GIVEN** Rina Aquino (approver) and Paolo Tan (loan officer) are each signed in to the console
- **WHEN** each opens the start page, and Paolo Tan opens Approvals by its address
- **THEN** Rina Aquino is offered Approvals and not Applications, Paolo Tan is offered Applications and not Approvals
- **AND** Paolo Tan is told his role cannot see approvals, and no application is shown
