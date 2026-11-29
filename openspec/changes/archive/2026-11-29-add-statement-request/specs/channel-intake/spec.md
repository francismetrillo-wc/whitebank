## MODIFIED Requirements

### Requirement: What the app is told about a customer's applications
The channel identity SHALL be able to list a customer's applications from
every channel, newest first, drafts left out. Each SHALL carry its
reference, channel, requested amount and tenor, a borrower status
(`RECEIVED`, `STATEMENTS_NEEDED`, `OFFER_READY`, `SIGNED`, `RELEASED` or
`NOT_APPROVED`) and the time it was submitted. It SHALL carry, when bank
statements were asked for, how many months, when they were asked for and
when they were received, and nothing of their analysis. It SHALL carry no
decision, score, reason code, rule, recommendation or staff member's
name.

#### Scenario: The borrower status follows the application
- **GIVEN** applications for `CUS-0001` that are `SUBMITTED`, `REFERRED`, `RECOMMENDED`, `ESCALATED`, `AUTO_APPROVED` with no offer, and `APPROVED` with no offer; `STATEMENTS_REQUESTED`; `AUTO_APPROVED` with an offer awaiting her; `READY_FOR_BOOKING`, `BOOKING_PENDING_CHECK` and `BOOKING_FAILED`; `BOOKED`; and `DECLINED`
- **WHEN** the channel identity lists the applications of `CUS-0001`
- **THEN** the first six carry `RECEIVED`, the one whose statements are asked for `STATEMENTS_NEEDED`, the one with an offer awaiting her `OFFER_READY`, the next three `SIGNED`, `BOOKED` carries `RELEASED` and `DECLINED` carries `NOT_APPROVED`

#### Scenario: Nothing of the decision is told
- **GIVEN** Joel Reyes's application, sent by the app and referred with the codes `R-THIN-FILE` and `R-SCORE-BAND`, then recommended on by Paolo Tan
- **WHEN** the channel identity lists the applications of `CUS-0002`
- **THEN** the answer holds no score, no grade, no reason code, no rule, no recommendation, and neither "Paolo" nor "Tan"

#### Scenario: A staff member's application is listed, a draft is not
- **GIVEN** an application for Maria Santos submitted by Paolo Tan, and a draft of his for her
- **WHEN** the channel identity lists the applications of `CUS-0001`
- **THEN** the submitted one is listed with the channel `STAFF_ASSISTED`, and the draft is not

#### Scenario: Another customer's applications are not listed
- **GIVEN** an application for Maria Santos and one for Joel Reyes
- **WHEN** the channel identity lists the applications of `CUS-0002`
- **THEN** only Joel Reyes's is returned

#### Scenario: An unknown customer has no list
- **GIVEN** an edition `2.0` system
- **WHEN** the channel identity lists the applications of `CUS-9999`
- **THEN** the request is refused with status 404 and the problem type `/problems/not-found`
