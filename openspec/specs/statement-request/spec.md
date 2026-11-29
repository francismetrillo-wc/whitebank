# statement-request Specification

## Purpose

Steps 03 to 05 of the PRD's flow F2, in edition 2.0: a loan officer asks
a referred applicant for the last three months of bank statements; the
borrower gives them in the app; and the customer profile service's
analysis of them, compared by lending with the income declared, is shown
to the officer where the recommendation is made. The analysis is evidence
for a person's recommendation. It is not a decision, it is simulated, and
it does not run the automated decision again. Nothing is uploaded or
kept: the figures are invented for the seeded customers.

## Requirements

### Requirement: A loan officer asks a referred applicant for bank statements
In edition `2.0` a loan officer SHALL be able to ask for the last three
months of bank statements on an application that is `REFERRED` with a
complete decision and has never had such a request, whatever channel it
came through: the request is shown to its applicant in the app, which
lists a customer's applications from every channel. The application SHALL
become `STATEMENTS_REQUESTED`, the request SHALL be recorded with who
asked and when, and the case history SHALL say so, in one transaction.
While an application is `STATEMENTS_REQUESTED` no recommendation SHALL be
accepted. A request and what came of it SHALL stay with the application
when it later returns to review, and SHALL be shown then as before. The
application SHALL state, for the signed-in user, whether
statements may be asked for and whether an analysis may be run again; the
console SHALL offer only what it states.

#### Scenario: Paolo Tan asks Joel Reyes for statements
- **GIVEN** Joel Reyes's application for ₱200,000.00 over 36 months, referred with a thin credit file
- **WHEN** Paolo Tan asks for bank statements
- **THEN** the answer is 201, the application is `STATEMENTS_REQUESTED`, and it carries a request for 3 months made by Paolo Tan, with nothing received and no analysis
- **AND** its case history ends with an entry of the action `STATEMENTS_REQUESTED` by Paolo Tan, from `REFERRED` to `STATEMENTS_REQUESTED`, that says three months of bank statements were asked for through the app

#### Scenario: Only a loan officer may ask
- **GIVEN** the same referred application
- **WHEN** Rina Aquino, Marco Bautista, Ella Reyes and the borrower's app each ask for bank statements
- **THEN** each is refused with status 403, and the application is still `REFERRED` with no request

#### Scenario: Only a referred application with a complete decision
- **GIVEN** a draft, an automatically approved application, a declined one, a recommended one, and one referred while the credit bureau did not answer
- **WHEN** Paolo Tan asks each for bank statements
- **THEN** each is refused with status 409 and `/problems/wrong-state`, and none has a request

#### Scenario: An application a staff member captured
- **GIVEN** an application for Joel Reyes captured and submitted by Paolo Tan, referred
- **WHEN** Paolo Tan asks for bank statements, and the borrower's app reads Joel Reyes's applications
- **THEN** the request is made, and the app is told `STATEMENTS_NEEDED` for that application, whose channel is `STAFF_ASSISTED`

#### Scenario: Returned by an approver afterwards
- **GIVEN** Joel Reyes's application, its statements analysed, recommended by Paolo Tan and returned to him by Rina Aquino
- **WHEN** Paolo Tan opens it
- **THEN** it is `REFERRED`, it still carries the request and the analysis, and it states that statements may not be asked for again

#### Scenario: One request for an application
- **GIVEN** Joel Reyes's application, its statements received and analysed
- **WHEN** Paolo Tan asks for bank statements again
- **THEN** he is refused with status 409 and `/problems/wrong-state`

#### Scenario: No recommendation while statements are awaited
- **GIVEN** Joel Reyes's application, `STATEMENTS_REQUESTED`
- **WHEN** Paolo Tan sends a recommendation
- **THEN** he is refused with status 409, and the application states that he may neither recommend nor ask again

### Requirement: The borrower's app hands the statements over, and the analysis is made
In edition `2.0` the channel identity SHALL be able to report, for an
application that is `STATEMENTS_REQUESTED` and for the customer who is its
applicant, that the statements are given. Lending SHALL then ask the
customer profile service for the analysis of that applicant's own
account, SHALL record the statements as received and the analysis with
what the service answered, SHALL return the application to `REFERRED`,
and SHALL write a history entry for the receipt, by the app, and one for
the analysis, by the system and marked simulated, in one transaction.
The analysis SHALL be `CONFIRMED` when the months covered are the months
asked for and the declared income is at most 10% above the service's
average monthly income, and `NOT_CONFIRMED` otherwise. The 10% is the
tolerance of policy `v2`, and the analysis SHALL record that policy
version and that tolerance beside its result. Lending SHALL store the
service's figures as given and calculate none of them. The
automated decision SHALL NOT be made again. A repeat after the statements
were received SHALL be answered as the application stands and record
nothing. The borrower SHALL be told `STATEMENTS_NEEDED` while lending
waits, and never the analysis or its result.

#### Scenario: Joel Reyes's statements confirm his income
- **GIVEN** Joel Reyes's application, `STATEMENTS_REQUESTED`, with a declared income of ₱56,000.00, and the customer profile service holding ₱54,600.00, ₱54,800.00 and ₱55,000.00 for his last three months
- **WHEN** the borrower's app reports the statements for `CUS-0002`
- **THEN** the answer is 200, the application is `REFERRED`, and its analysis is `CONFIRMED`: 3 months covered, an average of ₱54,800.00 against ₱56,000.00 declared, within the 10% of policy `v2`, from `simulated-customer-profile` in mode `simulated`, for the account `SAV-10007356`
- **AND** its history gains an entry of the action `STATEMENTS_RECEIVED` by the WhiteBank app (simulated) that the statements were received and no file is kept, and one of the action `STATEMENT_ANALYSIS_RECORDED` by the system, marked simulated, with those figures and "Income confirmed"
- **AND** it still has one decision record, unchanged

#### Scenario: A declared income the statements do not bear out
- **GIVEN** an application with a declared income of ₱95,000.00 for a customer whose statements average ₱78,000.00
- **WHEN** its statements are reported
- **THEN** its analysis is `NOT_CONFIRMED`, and the history says the income was not confirmed

#### Scenario: Confirmed at exactly ten per cent, not above it
- **GIVEN** an average monthly income of ₱50,000.00 over the three months asked for
- **WHEN** the declared income is ₱55,000.00, and when it is ₱55,000.01
- **THEN** the first is confirmed and the second is not

#### Scenario: Fewer months than were asked for
- **GIVEN** a service that answers with 2 months covered of 3 asked
- **WHEN** the analysis is read
- **THEN** it is `NOT_CONFIRMED`, whatever the average

#### Scenario: What the borrower is told
- **GIVEN** Joel Reyes's application as it is asked for statements, and again once they are received
- **WHEN** the borrower's app reads his applications
- **THEN** it reads `STATEMENTS_NEEDED` with a request for 3 months not yet received, and then `RECEIVED` with the time they were received
- **AND** neither answer carries the analysis, its result, a score or a reason

#### Scenario: Another customer's application
- **GIVEN** Joel Reyes's application, `STATEMENTS_REQUESTED`
- **WHEN** the borrower's app reports statements for it naming `CUS-0001`
- **THEN** it is refused with status 404 and `/problems/not-found`, and the application still waits

#### Scenario: Statements nobody asked for
- **GIVEN** Joel Reyes's application, `REFERRED`, with no request
- **WHEN** the borrower's app reports statements for it
- **THEN** it is refused with status 409 and `/problems/wrong-state`

#### Scenario: Reported twice
- **GIVEN** Joel Reyes's statements received and analysed
- **WHEN** the borrower's app reports them again
- **THEN** the answer is 200 with the application as it stands, the customer profile service is not asked again, and the history has no new entry

#### Scenario: Reported twice at the same moment
- **GIVEN** Joel Reyes's application, `STATEMENTS_REQUESTED`
- **WHEN** the borrower's app reports the statements twice at once
- **THEN** both are answered 200, and the history has one receipt and one analysis

#### Scenario: Staff may not report statements
- **GIVEN** Joel Reyes's application, `STATEMENTS_REQUESTED`
- **WHEN** Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes each call the route of the borrower's app
- **THEN** each is refused with status 403

### Requirement: An analysis that could not be made is run again
When the customer profile service gives no answer that can be used, the
statements SHALL still be recorded as received, the analysis SHALL be
recorded as `UNAVAILABLE`, and the application SHALL return to `REFERRED`.
A loan officer SHALL then be able to run the analysis again, while the
application is `REFERRED`: an answer SHALL replace `UNAVAILABLE` with the
result and add a history entry; no answer SHALL be refused with status 503
and `/problems/service-unavailable`, record nothing, and be safe to
repeat. An analysis that was made SHALL NOT be run again. An analysis
SHALL NOT be run again on an application that has left review, so that
what a recommendation or a decision rested on stays as it was; if an
approver returns the application to review, it may be run again then. An
answer the service gives that cannot be used SHALL be treated as no
answer: one that names no account, one that covers more months than were
asked for or fewer than none, one with a figure that is not a whole
number of centavos, and one whose average is not zero exactly when it
covers no month.

#### Scenario: The service is down when the statements arrive
- **GIVEN** Joel Reyes's application, `STATEMENTS_REQUESTED`, and the customer profile service set to an outage
- **WHEN** the borrower's app reports the statements
- **THEN** the answer is 200, the application is `REFERRED`, the statements are received, the analysis is `UNAVAILABLE`, and the history has an entry of the action `STATEMENT_ANALYSIS_UNAVAILABLE` that says the service gave no answer that could be used and the analysis can be run again

#### Scenario: An answer that cannot be used
- **GIVEN** a customer profile service that answers 200 with no account, with more months covered than asked for, with an average for no months, and with a figure that is not a whole number
- **WHEN** lending reads each answer
- **THEN** each is refused as no answer, and none is stored as an analysis
- **AND** statements reported while the service answers with no account are received, their analysis is recorded as `UNAVAILABLE` with no figure, and running it again against the same answer is refused with 503

#### Scenario: Paolo Tan runs it again
- **GIVEN** that application, and the service answering
- **WHEN** Paolo Tan runs the analysis again
- **THEN** the answer is 200 and the analysis is `CONFIRMED` with the service's figures, and the history gains the system's entry

#### Scenario: Still no answer
- **GIVEN** that application, and the service set to a timeout
- **WHEN** Paolo Tan runs the analysis again
- **THEN** he is refused with status 503 and `/problems/service-unavailable`, the analysis is still `UNAVAILABLE`, and the history has no new entry

#### Scenario: Only a loan officer may run it again
- **GIVEN** an application whose analysis is `UNAVAILABLE`
- **WHEN** Rina Aquino, Marco Bautista, Ella Reyes and the borrower's app each run the analysis again, and it is asked for with no session
- **THEN** each of the four is refused with status 403, the request with no session with status 401, and the analysis is still `UNAVAILABLE`

#### Scenario: An application that has left review
- **GIVEN** an application whose analysis is `UNAVAILABLE`, recommended by Paolo Tan, and then approved by Rina Aquino
- **WHEN** Paolo Tan runs the analysis again, after the recommendation and again after the approval
- **THEN** each time he is refused with status 409 and `/problems/wrong-state`, the application states that the analysis may not be run again, the analysis is still `UNAVAILABLE`, and the history has no new entry

#### Scenario: Returned to review with no analysis
- **GIVEN** an application whose analysis is `UNAVAILABLE`, recommended by Paolo Tan and returned to him by Rina Aquino
- **WHEN** Paolo Tan runs the analysis again
- **THEN** the answer is 200 and the analysis is `CONFIRMED`

#### Scenario: Nothing to run again
- **GIVEN** an application whose analysis is `CONFIRMED`, one whose statements are not yet received, and one never asked
- **WHEN** Paolo Tan runs the analysis again on each
- **THEN** each is refused with status 409 and `/problems/wrong-state`

### Requirement: The database keeps a request as it was recorded
The database SHALL hold at most one statement request for an
application. It SHALL refuse to delete a request or to empty the table,
to change the months asked for, who asked or when, to change or remove a
receipt once recorded, and to change an analysis that was made. An
analysis recorded as `UNAVAILABLE` MAY be replaced by one that was made;
the database guards an analysis from the moment it is made, and lending
writes no other change. It SHALL refuse an analysis `CONFIRMED` on fewer
months than were asked for, and an application `STATEMENTS_REQUESTED`
that holds approved terms. The migration SHALL be undone cleanly, leaving
the schema as it was before it.

#### Scenario: One request, kept as recorded
- **GIVEN** an application whose statements were received and analysed
- **WHEN** a second request for it is inserted; and the request is deleted, its months changed, its receipt moved, its receipt removed, its result changed, its average changed, and the table truncated
- **THEN** the database refuses each

#### Scenario: What cannot be recorded at all
- **GIVEN** an edition `2.0` database
- **WHEN** an application waiting for statements is given approved terms; and an analysis is recorded as confirmed on 2 of 3 months
- **THEN** the database refuses each

#### Scenario: The migration is undone
- **GIVEN** a database with every migration run
- **WHEN** this migration is undone, and run again
- **THEN** the table is gone, and the check of known statuses and the check that approved terms follow the status no longer name `STATEMENTS_REQUESTED`; and after running again both are as this change made them

### Requirement: None of this in edition 1.0
In edition `1.0` the three routes SHALL be answered with status 404 and
`/problems/not-found`, whoever calls them, and no application SHALL carry
a statements part.

#### Scenario: The routes are not found in edition 1.0
- **GIVEN** an edition `1.0` system
- **WHEN** `POST /api/applications/:id/statement-request`, `POST /api/applications/:id/statement-analysis` and `POST /api/channel/applications/:id/statements` are each called by Paolo Tan and without a session
- **THEN** every call is answered with status 404 and `/problems/not-found`
- **AND** a referred application read there has no `statements` and no `statementActions`

### Requirement: The console shows the request, the wait and the analysis
In edition `2.0` the console SHALL show a referred application's loan
officer a link to ask for bank statements, leading to a page where it is
confirmed. It SHALL show the status "Bank statements requested" in the
waiting tone, at the Review stage, outside the loan officer's work queue,
and counted under none of the headings above the Applications list, as a
draft and a declined application are counted under none.
It SHALL show the request, when the statements were received, and the
analysis as the API returned it: the months, the average, the declared
income, the result in words, the provider, and that it is simulated. It
SHALL show the same analysis on the page where a recommendation is made.
When the analysis is not available it SHALL say so, and SHALL say that
it can be run again and offer the act only to a user the API says may. When an act is not taken, the console
SHALL return to the application's page and say why in words: that the
request was refused because the application has changed, that the
customer profile service still gave no answer and nothing was recorded,
that lending failed, or that lending could not be reached. It SHALL
decide none of these itself: each follows the API's answer.

#### Scenario: F2 with its statements, in a browser
- **GIVEN** an edition `2.0` system, and Joel Reyes's application for ₱200,000 over 36 months, referred
- **WHEN** Paolo Tan asks for bank statements and confirms; Joel Reyes uploads them in the app; and Paolo Tan opens Recommend
- **THEN** the application reads "Bank statements requested" and leaves Paolo Tan's work queue; Joel Reyes's page asks for his statements and then says they were received; the application returns to "Referred for review" without being reloaded
- **AND** the application's page and the recommendation page both show 3 months, an average of ₱54,800.00 against ₱56,000.00 declared, "Income confirmed", and that the analysis is simulated
- **AND** Paolo Tan's recommendation of ₱120,000 over 36 months with the reason `RV-INCOME-VERIFIED` is accepted

#### Scenario: An act that was not taken
- **GIVEN** the console's two acts, asking for statements and running the analysis again
- **WHEN** the API answers 409, 503, 500, and does not answer
- **THEN** the application's page is shown again saying, in turn, that the request was not taken, that the customer profile service still gave no answer and nothing was recorded, that the lending service failed, and that it could not be reached; and after an act that was taken it says none of these

#### Scenario: The words for an analysis
- **GIVEN** an analysis that is confirmed, one that is not, and one that is not available
- **WHEN** the console words each
- **THEN** it says "Income confirmed", "Income not confirmed", and that the analysis is not available
- **AND** it says the analysis can be run again to a user the API says may run it, and not to one it says may not, as on an application that has left review
