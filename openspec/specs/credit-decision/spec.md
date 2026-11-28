# credit-decision Specification

## Purpose

Decides a submitted loan application automatically: approve, refer to a
person, or decline, with reasons a person can read and a record from which
the decision can be reproduced.

## Requirements

### Requirement: An application is decided when it is submitted
The system SHALL decide an application as part of submitting it, under the
current policy, and SHALL set its status to `AUTO_APPROVED`, `REFERRED` or
`DECLINED`. The decision SHALL use the figures stored on the application,
the applicant's facts, the product's limits and rates, and what the credit
bureau and the screening service answer.

#### Scenario: Maria Santos is approved automatically
- **GIVEN** the date is 1 December 2026, and Paolo Tan's complete draft for Maria Santos: 15000000 centavos over 24 months, declared income 7800000 centavos, obligations 1200000 centavos
- **WHEN** he submits it
- **THEN** its status is `AUTO_APPROVED`, with outcome `APPROVE`, score 742, grade A and no reason codes
- **AND** the recommended terms are 15000000 centavos over 24 months, at grade A's rate of 120 basis points a month

#### Scenario: Joel Reyes is referred
- **GIVEN** the date is 1 December 2026, and Paolo Tan's complete draft for Joel Reyes: 20000000 centavos over 36 months, declared income 5600000 centavos, obligations 600000 centavos
- **WHEN** he submits it
- **THEN** its status is `REFERRED`, with outcome `REFER`, score 612 and grade C
- **AND** the reason codes are `R-THIN-FILE` and `R-SCORE-BAND`, in that order
- **AND** the recommended terms are 10000000 centavos over 36 months, at grade C's rate of 160 basis points a month

#### Scenario: Ramon Cruz is declined
- **GIVEN** the date is 1 December 2026, and Paolo Tan's complete draft for Ramon Cruz: 5000000 centavos over 12 months, declared income 6000000 centavos, obligations 0
- **WHEN** he submits it
- **THEN** its status is `DECLINED`, with outcome `DECLINE`, the reason code `K-SANCTIONS`, no score, no grade and no recommended terms

#### Scenario: Nico Villareal is referred for his debt
- **GIVEN** the date is 1 December 2026, and Paolo Tan's complete draft for Nico Villareal: 25000000 centavos over 24 months, declared income 7000000 centavos, obligations 3010000 centavos
- **WHEN** he submits it
- **THEN** its status is `REFERRED`, with score 615 and grade C, and the reason codes `R-DTI` and `R-SCORE-BAND`, in that order
- **AND** the recommended terms are 25000000 centavos over 24 months

#### Scenario: Rafael Gomez is referred for the amount
- **GIVEN** the date is 1 December 2026, and Paolo Tan's complete draft for Rafael Gomez: 50000000 centavos over 36 months, declared income 18000000 centavos, obligations 3500000 centavos
- **WHEN** he submits it
- **THEN** its status is `REFERRED`, with score 707 and grade B, and the single reason code `R-AMOUNT`
- **AND** the recommended terms are 30000000 centavos over 36 months, at grade B's rate of 140 basis points a month

### Requirement: Knockout rules run before any score
The system SHALL decline, without calculating a score, an application that
fails any knockout rule: the applicant's age in whole years on the decision
date is below 21 or above 65; the screening service reports a sanctions
match; the bureau reports an existing default; or monthly obligations are
above 50% of declared monthly income. It SHALL report every knockout that
failed.

#### Scenario: The age limits
- **GIVEN** a decision date of 1 December 2026
- **WHEN** applicants born on 2005-12-02 (aged 20), 2005-12-01 (21 that day), 1961-12-01 (65 that day) and 1960-12-01 (66 that day) are each decided
- **THEN** the first and the last are declined with the reason code `K-AGE` and no score
- **AND** the other two pass the age rule

#### Scenario: An existing default declines
- **GIVEN** an applicant whose bureau file shows an existing default
- **WHEN** the application is decided
- **THEN** the outcome is `DECLINE` with the reason code `K-DEFAULT` and no score

#### Scenario: Debt above half of income declines
- **GIVEN** Paolo Tan's complete draft for Maria Santos with declared income 7800000 centavos
- **WHEN** it is submitted with obligations of 3900001 centavos, and another with 3900000 centavos
- **THEN** the first is declined with the reason code `K-DTI` and no score
- **AND** the second, at exactly 50%, is not declined by this rule

#### Scenario: Every failed knockout is reported
- **GIVEN** an applicant aged 20 with a sanctions match and obligations above half of income
- **WHEN** the application is decided
- **THEN** the reason codes are `K-AGE`, `K-SANCTIONS` and `K-DTI`, in that order, and there is no score

### Requirement: Ages and years are counted on the Philippine date
The decision date SHALL be the calendar date in the Philippines at the
moment of the decision. Age, and years with the employer, SHALL be counted
in whole years completed on that date. The decision date SHALL be part of
the stored inputs.

#### Scenario: A decision just after midnight in the Philippines
- **GIVEN** a decision made at 16:30 UTC on 30 November 2026, which is 00:30 on 1 December in the Philippines
- **WHEN** an applicant born on 2005-12-01 is decided
- **THEN** the decision date is 2026-12-01 and the applicant is counted as 21

### Requirement: Scorecard
For an application that passes the knockouts, the system SHALL calculate a
score: a base of 350, plus points for the bureau file, for debt to income
and for years with the employer, minus 70 for a missed payment in the last
12 months. The grade SHALL be A from 740, B from 700, C from 600, D from 560
and E below. Grades A, B and C have a rate; D and E have none and are always
declined. The record SHALL show each part of the score.

#### Scenario: A recent missed payment costs 70 points
- **GIVEN** two applicants alike in everything except a missed payment in the last 12 months
- **WHEN** both are scored
- **THEN** the one with the missed payment scores exactly 70 less

#### Scenario: How Maria Santos's score is made up
- **GIVEN** Maria Santos's application decided on 1 December 2026
- **WHEN** the decision record is read
- **THEN** it shows base 350, bureau file 235, debt to income 87, years with the employer 70 and no deduction, totalling 742

#### Scenario: The grades
- **GIVEN** the scorecard
- **WHEN** scores of 740, 739, 700, 699, 600, 599, 560 and 559 are graded
- **THEN** the grades are A, B, B, C, C, D, D and E

#### Scenario: An applicant the bureau does not know is scored as a thin file
- **GIVEN** an applicant the credit bureau has no file for, with a verified identity, an amount within the automatic approval limit, obligations below 20% of income and three whole years with the employer on the decision date
- **WHEN** the application is decided
- **THEN** the score is 612, made up of 350, 145 for the file, 87 and 30, and the outcome is `REFER` with the reason codes `R-THIN-FILE` and `R-SCORE-BAND`

### Requirement: Scorecard points
The points SHALL be: for the bureau file, 235 for a full file with a bureau
score of 740 or more, 205 from 700, 170 from 660, 130 from 620 and 80 below,
and 145 for a thin file; for debt to income, 87 when obligations are below
20% of income, 70 below 30%, 45 below 40%, and 15 from 40% to 50%; for the
employer, 10 for each whole year, to a maximum of 100.

#### Scenario: Points for the bureau file
- **GIVEN** the scorecard
- **WHEN** a full file is scored with a bureau score of 740, 739, 700, 699, 660, 659, 620 and 619, and a thin file is scored
- **THEN** the points are 235, 205, 205, 170, 170, 130, 130 and 80, and 145 for the thin file

#### Scenario: Points for debt to income
- **GIVEN** a declared income of 10000000 centavos
- **WHEN** obligations are 1999999, 2000000, 2999999, 3000000, 3999999, 4000000 and 5000000 centavos
- **THEN** the points are 87, 70, 70, 45, 45, 15 and 15

#### Scenario: Points for years with the employer
- **GIVEN** a decision date of 1 December 2026
- **WHEN** employment began on 2026-12-01, 2025-12-02, 2025-12-01, 2016-12-01 and 2006-01-01
- **THEN** the points are 0, 0, 10, 100 and 100

### Requirement: Bands and referral triggers
For a scored application the system SHALL approve from a score of 700, refer
from 600 to 699, and decline below 600. It SHALL refer an application that
would be approved when any trigger applies: an identity that is not
verified, a thin bureau file, obligations above 40% of income, or an amount
above the product's automatic approval limit. A decline on score SHALL stand
whatever the triggers, and SHALL carry only the code `D-SCORE`.

#### Scenario: The band boundaries
- **GIVEN** scored applications with no trigger
- **WHEN** the scores are 599, 600, 699 and 700
- **THEN** the outcomes are `DECLINE` with the reason code `D-SCORE`, `REFER` with `R-SCORE-BAND`, `REFER` with `R-SCORE-BAND`, and `APPROVE`

#### Scenario: The automatic approval limit
- **GIVEN** the date is 1 December 2026 and an automatic approval limit of 30000000 centavos
- **WHEN** Maria Santos's application is submitted for 30000000 centavos, and another for 30000001 centavos
- **THEN** the first is `AUTO_APPROVED`
- **AND** the second is `REFERRED` with the single reason code `R-AMOUNT` and recommended terms of 30000000 centavos

#### Scenario: Debt above 40% of income refers
- **GIVEN** an applicant who scores 700 with obligations at exactly 40% of income
- **WHEN** the application is decided, and again with obligations one centavo higher
- **THEN** the first outcome is `APPROVE`
- **AND** the second is `REFER` with the reason code `R-DTI`

#### Scenario: A decline on score is not softened by a trigger
- **GIVEN** an applicant with a thin file who scores below 600
- **WHEN** the application is decided
- **THEN** the outcome is `DECLINE` with the single reason code `D-SCORE`, and no recommended terms

#### Scenario: An unverified identity refers
- **GIVEN** an applicant who scores 742 with no other trigger, whose identity the screening service could not verify
- **WHEN** the application is decided
- **THEN** the outcome is `REFER` with the single reason code `R-IDENTITY-UNVERIFIED`

### Requirement: Reason codes
Every decline and every referral SHALL carry at least one reason code,
stable and with a sentence a person can read. An approval SHALL carry none,
and a decline only the codes that caused it. Codes SHALL be listed in this
order: the knockouts (age, sanctions, default, debt), `D-SCORE`, the
services that did not answer (bureau, screening), the triggers (identity,
thin file, debt, amount), and last `R-SCORE-BAND`.

#### Scenario: The codes and their sentences
- **GIVEN** the policy
- **WHEN** its reason codes are listed
- **THEN** they are `K-AGE` "The applicant's age is outside 21 to 65.", `K-SANCTIONS` "Sanctions or watchlist match.", `K-DEFAULT` "Existing default on the credit bureau file.", `K-DTI` "Debt to income is above 50%.", `D-SCORE` "The score is below 600.", `R-BUREAU-UNAVAILABLE` "The credit bureau did not answer.", `R-SCREENING-UNAVAILABLE` "The screening service did not answer.", `R-IDENTITY-UNVERIFIED` "The applicant's identity is not verified.", `R-THIN-FILE` "Thin credit bureau file.", `R-DTI` "Debt to income is above 40%.", `R-AMOUNT` "The amount is above the automatic approval limit." and `R-SCORE-BAND` "The score is in the referral band, 600 to 699."

#### Scenario: Every seeded decline and referral has a reason
- **GIVEN** the decisions for Joel Reyes, Ramon Cruz, Nico Villareal and Rafael Gomez
- **WHEN** each is read
- **THEN** each has at least one reason code with its sentence

### Requirement: Recommended terms
For an approval the system SHALL recommend the requested amount and tenor.
For a referral made with every service answering it SHALL recommend the
requested terms with the amount reduced to 10000000 centavos for a thin
file and to the automatic approval limit for a large amount, whichever is
lower. For a decline, and for a decision made without a service, it SHALL
recommend nothing.

#### Scenario: The lower of two caps applies
- **GIVEN** an applicant with a thin file asking for 40000000 centavos, above an automatic approval limit of 30000000
- **WHEN** the application is referred
- **THEN** the recommended amount is 10000000 centavos and the tenor is as requested

#### Scenario: A request already below the cap is not raised
- **GIVEN** an applicant with a thin file asking for 5000000 centavos
- **WHEN** the application is referred
- **THEN** the recommended amount is 5000000 centavos

### Requirement: Decision record
The system SHALL store a record of every decision: the inputs exactly as
they were, the policy version, each rule's result, the score and its parts,
the outcome, the reason codes, the recommended terms, the grade and rate,
the time, and that simulated services were used. A record SHALL NOT be
changed or removed, one at a time or all at once, by any means.

#### Scenario: What the record holds
- **GIVEN** Joel Reyes's application decided on 1 December 2026
- **WHEN** its decision record is read
- **THEN** it holds policy version `v1`, the application's amount, tenor, income and obligations, the applicant's date of birth and employment start date, the product's automatic approval limit and rates, the bureau's answer and the screening service's answer
- **AND** it lists each rule with its result: age, sanctions, existing default and debt to income passed; thin file triggered; debt above 40% and amount did not
- **AND** it is marked as made with simulated services

#### Scenario: A record cannot be changed, removed or emptied
- **GIVEN** the decision record for Maria Santos's application
- **WHEN** a change to its outcome, its removal, and the removal of every record at once are each attempted on the stored data directly, bypassing the API
- **THEN** each attempt is refused and the record is unchanged

#### Scenario: Later changes do not alter a record
- **GIVEN** Maria Santos's decision record, and the product's automatic approval limit since lowered to 10000000 centavos
- **WHEN** the record is read
- **THEN** it still holds the limit of 30000000 centavos that applied when it was made

### Requirement: Replaying a decision
A loan officer SHALL be able to replay a decision record. The system SHALL
run the record's own policy version on the record's stored inputs and report
whether the outcome, score, grade, rule results, reason codes and recommended
terms equal the stored ones. A replay SHALL change nothing.

#### Scenario: A replay matches
- **GIVEN** the decision records for Maria Santos, Joel Reyes and Ramon Cruz
- **WHEN** Paolo Tan replays each
- **THEN** each replay reports a match, and no record or history entry is added

#### Scenario: A replay uses the record's policy, not the current one
- **GIVEN** Maria Santos's record made under policy `v1`, and a newer policy since made current under which she would be referred
- **WHEN** the record is replayed
- **THEN** the replay reports policy `v1`, the outcome `APPROVE`, and a match

#### Scenario: A replay uses the stored inputs, not today's
- **GIVEN** Maria Santos's record, and her income on file and the product's limits since changed
- **WHEN** the record is replayed
- **THEN** it reports a match

#### Scenario: A record made without a service replays too
- **GIVEN** the record of Maria Santos's application referred because the credit bureau did not answer
- **WHEN** Paolo Tan replays it
- **THEN** the replay reports a match: the same referral, with no score and the same reason code

#### Scenario: An unknown record cannot be replayed
- **GIVEN** Paolo Tan is signed in
- **WHEN** he replays a record id that does not exist, and the id `not-an-id`
- **THEN** the first is refused with status 404 and the problem type `/problems/not-found`
- **AND** the second with status 400 and the problem type `/problems/validation-failed`

### Requirement: A service that does not answer leads to a referral
When the credit bureau or the screening service does not answer, the system
SHALL NOT approve and SHALL NOT decline for that reason. It SHALL evaluate
the knockouts it can and nothing else, refer the application without a
score, with a code for each service that did not answer and no other, and
mark the record as made without it. A knockout that fails SHALL still
decline, with only its own codes. An unexpected error from a service SHALL
be treated as no answer.

#### Scenario: A bureau outage refers
- **GIVEN** the credit bureau is set to be unavailable for its next call
- **WHEN** Paolo Tan submits Maria Santos's complete draft
- **THEN** its status is `REFERRED`, with the single reason code `R-BUREAU-UNAVAILABLE`, no score and no recommended terms
- **AND** the record marks the existing-default rule as not evaluated, and itself as made without the credit bureau

#### Scenario: A bureau timeout refers the same way
- **GIVEN** the credit bureau is set to time out on its next call
- **WHEN** Paolo Tan submits Maria Santos's complete draft
- **THEN** its status is `REFERRED` with the single reason code `R-BUREAU-UNAVAILABLE`

#### Scenario: A screening outage refers even a strong applicant
- **GIVEN** the screening service is set to be unavailable for its next call
- **WHEN** Paolo Tan submits Maria Santos's complete draft
- **THEN** its status is `REFERRED`, with the single reason code `R-SCREENING-UNAVAILABLE` and no score
- **AND** the record marks the sanctions rule as not evaluated

#### Scenario: A knockout still declines during an outage
- **GIVEN** the credit bureau is set to be unavailable for its next call
- **WHEN** Paolo Tan submits Ramon Cruz's complete draft
- **THEN** its status is `DECLINED` with the single reason code `K-SANCTIONS`, and the record is marked as made without the credit bureau

#### Scenario: Both services down at once
- **GIVEN** the credit bureau and the screening service are each set to be unavailable for their next call
- **WHEN** Paolo Tan submits Maria Santos's complete draft
- **THEN** its status is `REFERRED` with the reason codes `R-BUREAU-UNAVAILABLE` and `R-SCREENING-UNAVAILABLE`, in that order, and no score

#### Scenario: Nothing else is claimed during an outage
- **GIVEN** the credit bureau is set to be unavailable for its next call
- **WHEN** Paolo Tan submits Rafael Gomez's complete draft for 50000000 centavos, above the automatic approval limit
- **THEN** its status is `REFERRED` with the single reason code `R-BUREAU-UNAVAILABLE`
- **AND** the record marks the thin-file, debt and amount triggers as not evaluated

#### Scenario: An unexpected error from a service is treated as no answer
- **GIVEN** a credit bureau that fails with an error it should never raise
- **WHEN** Maria Santos's application is decided
- **THEN** the request does not fail, and the outcome is `REFER` with the single reason code `R-BUREAU-UNAVAILABLE`

### Requirement: Running a decision again
A loan officer SHALL be able to run the decision for an application whose
latest decision was a referral made without a service, or that is still
`SUBMITTED` because its decision did not run. The run SHALL use the date and
the policy current when it is made, and SHALL add a record, keeping every
earlier one. The system SHALL refuse it for any other application, and two
requests at the same moment SHALL add one record.

#### Scenario: The decision is run again once the bureau is back
- **GIVEN** Maria Santos's application, referred on 1 December 2026 because the credit bureau did not answer
- **WHEN** Paolo Tan runs the decision again
- **THEN** its status is `AUTO_APPROVED` with score 742
- **AND** the application has two decision records, numbered 1 and 2, and the first is unchanged
- **AND** it can no longer be run again: a further request is refused with status 409 and the problem type `/problems/wrong-state`

#### Scenario: The decision is run for an application whose decision did not run
- **GIVEN** Maria Santos's application, left `SUBMITTED` on 1 December 2026 because its decision could not be stored, and the fault since removed
- **WHEN** Paolo Tan runs the decision
- **THEN** its status is `AUTO_APPROVED` with score 742, and it has one decision record, numbered 1

#### Scenario: Running again while the service is still down
- **GIVEN** Maria Santos's application, referred because the credit bureau did not answer, and the credit bureau set to be unavailable again
- **WHEN** Paolo Tan runs the decision again
- **THEN** its status is still `REFERRED`, it has two records, both made without the credit bureau, and the decision may be run again

#### Scenario: An unknown application has no decision to run or read
- **GIVEN** Paolo Tan is signed in
- **WHEN** he runs the decision for, and reads the decision records of, an application id that does not exist, and the id `not-an-id`
- **THEN** the first two requests are refused with status 404 and the problem type `/problems/not-found`
- **AND** the other two with status 400 and the problem type `/problems/validation-failed`

#### Scenario: Running again is refused where it is not allowed
- **GIVEN** Maria Santos's approved application, Joel Reyes's referred one, Ramon Cruz's declined one, and a draft
- **WHEN** Paolo Tan runs the decision again for each
- **THEN** each is refused with status 409 and the problem type `/problems/wrong-state`, and no record is added

#### Scenario: Two runs at the same moment add one record
- **GIVEN** Maria Santos's application, referred because the credit bureau did not answer
- **WHEN** two requests to run the decision again arrive at the same time
- **THEN** exactly one succeeds, the other is refused with status 409 and the problem type `/problems/wrong-state`, and the application has two records

### Requirement: Only loan officers see and run decisions
Reading an application's decision records, replaying one and running a
decision again SHALL be allowed to loan officers only in this release. The
system SHALL refuse every other role and any caller without a session, and
a refused request SHALL change nothing. An approver or a loan operations
user who may open an application SHALL be shown its latest decision as part
of it.

#### Scenario: Other roles are refused
- **GIVEN** Joel Reyes's referred application and its decision record
- **WHEN** Rina Aquino (approver), Ben Castro (approver), Marco Bautista (loan operations) and Ella Reyes (loan operations supervisor) each read its records, replay the record, and run the decision again
- **THEN** every request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: An approver sees the latest decision with the application
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan
- **WHEN** Rina Aquino opens the application, and then reads its decision records and replays its record
- **THEN** the application carries its decision: outcome `REFER`, score 612, grade C, the reasons and every rule's result
- **AND** reading the records and the replay are each refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: Loan operations see the latest decision with an approved application
- **GIVEN** Maria Santos's automatically approved application
- **WHEN** Marco Bautista opens the application, and then reads its decision records and replays its record
- **THEN** the application carries its decision: outcome `APPROVE`, score 742 and grade A
- **AND** reading the records and the replay are each refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A caller without a session is refused
- **GIVEN** no session
- **WHEN** an application's decision records are read, a decision record is replayed, and a decision is run again
- **THEN** each request is refused with status 401 and the problem type `/problems/not-signed-in`

### Requirement: Console decision view
The application page SHALL show a decided application's decision: the
outcome in words, the score, its make-up and the grade, each reason code
with its sentence, each rule and its result, the recommended terms, the
policy version, and that the services are simulated. It SHALL offer to
replay the decision and to run it only when that is allowed, and SHALL
explain a replay or a run that is refused.

#### Scenario: An approval in the console
- **GIVEN** Paolo Tan has submitted Maria Santos's application on 1 December 2026
- **WHEN** the application page opens
- **THEN** it shows "Approved automatically", score 742, grade A, policy v1 and the word "Simulated"
- **AND** the make-up of the score: 350, 235, 87 and 70
- **AND** it offers no way to run the decision again

#### Scenario: A referral in the console
- **GIVEN** Paolo Tan has submitted Joel Reyes's application on 1 December 2026
- **WHEN** the application page opens
- **THEN** it shows "Referred for review", score 612, grade C, the reasons "Thin credit bureau file." and "The score is in the referral band, 600 to 699.", and recommended terms of ₱100,000.00 over 36 months

#### Scenario: A decline in the console
- **GIVEN** Paolo Tan has submitted Ramon Cruz's application
- **WHEN** the application page opens
- **THEN** it shows "Declined", the reason "Sanctions or watchlist match.", and that no score was calculated

#### Scenario: Replaying in the console
- **GIVEN** Maria Santos's decided application, open in the console
- **WHEN** Paolo Tan chooses to replay the decision
- **THEN** the page says the replay matches the stored decision

#### Scenario: Running the decision again in the console
- **GIVEN** Maria Santos's application, referred because the credit bureau did not answer, open in the console
- **WHEN** Paolo Tan chooses to run the decision again
- **THEN** the page shows "Approved automatically" and score 742, and lists two decisions

#### Scenario: A decision that did not run is shown with the way to run it
- **GIVEN** Maria Santos's application, left `SUBMITTED` because its decision did not run
- **WHEN** the application page opens
- **THEN** it shows "Submitted, not yet decided", says that the decision did not run, and offers to run it

#### Scenario: A refused run is explained
- **GIVEN** the form to run the decision again for Maria Santos's application, kept open since before the decision was run again elsewhere
- **WHEN** it is sent
- **THEN** the page says the decision cannot be run again for this application, and shows the decision it now has

#### Scenario: A replay that cannot be made is explained
- **GIVEN** a replay requested for a decision record that does not exist
- **WHEN** it is sent
- **THEN** the page says the record was not found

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
