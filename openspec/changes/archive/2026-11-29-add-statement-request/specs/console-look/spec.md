## MODIFIED Requirements

### Requirement: A status has a tone and keeps its words
In edition `2.0` a status SHALL be shown in the words it has in edition
`1.0`, with a tone: good for approved and booked, waiting for one that
waits on a person, moving for one on its way to a booked loan, bad for
declined and failed, and plain for a draft, for one not yet decided and
for a status the console does not know.

#### Scenario: The tone of each status
- **GIVEN** every status an application can have
- **WHEN** its tone is worked out
- **THEN** `AUTO_APPROVED`, `APPROVED` and `BOOKED` are good; `REFERRED`, `STATEMENTS_REQUESTED`, `RECOMMENDED` and `ESCALATED` are waiting; `READY_FOR_BOOKING` and `BOOKING_PENDING_CHECK` are moving; `DECLINED` and `BOOKING_FAILED` are bad; `DRAFT` and `SUBMITTED` are plain

#### Scenario: A status the console does not know
- **GIVEN** an application whose status is `ON_HOLD`
- **WHEN** it is shown
- **THEN** it reads `ON_HOLD` in the plain tone

### Requirement: An application's page shows how far it has come
In edition `2.0` the page of an application that is no longer a draft
SHALL show seven stages in order (Application, Decision, Review, Approval,
Offer, Booking, Released), the stages before the present one marked as
passed and the present one as current. A declined application SHALL mark
as stopped the Decision stage when its latest decision declined it, and
the Approval stage otherwise; a failed booking SHALL mark Booking as
stopped. Where each stage stands SHALL be said in words as well as shown
in colour. A status the console does not know SHALL show no stages. On a
screen at least 1100 pixels wide the page SHALL be in two columns, what
was asked and decided at the left and what happens next and the history
at the right; narrower, in one. The stages are read from the status the
API returned and decide nothing.

#### Scenario: The stage of each status
- **GIVEN** each status an application can have after it is submitted
- **WHEN** its stages are worked out
- **THEN** `SUBMITTED` is at Decision; `REFERRED` and `STATEMENTS_REQUESTED` at Review; `RECOMMENDED` and `ESCALATED` at Approval; `AUTO_APPROVED` and `APPROVED` at Offer; `READY_FOR_BOOKING` and `BOOKING_PENDING_CHECK` at Booking; `BOOKED` at Released
- **AND** every stage before the present one is passed, and every one after it is still to come

#### Scenario: Where a declined application stopped
- **GIVEN** Ramon Cruz's application, declined by the policy, and Nico Villareal's, declined by an approver
- **WHEN** the stages of each are worked out
- **THEN** Ramon Cruz's stopped at Decision and Nico Villareal's at Approval, and no later stage is passed

#### Scenario: A failed booking
- **GIVEN** an application whose booking failed
- **WHEN** its stages are worked out
- **THEN** Booking is marked as stopped

#### Scenario: A status the console does not know has no stages
- **GIVEN** an application whose status is `ON_HOLD`
- **WHEN** its stages are worked out
- **THEN** there are none

#### Scenario: Maria Santos's loan moves along the stages
- **GIVEN** an edition `2.0` system
- **WHEN** Maria Santos applies in the app, signs, and her loan is booked
- **THEN** Marco Bautista's page for it shows Offer as the current stage after she applies, Booking after she signs, and Released once it is booked

#### Scenario: Two columns on a wide screen, one on a phone
- **GIVEN** an approved application in an edition `2.0` system
- **WHEN** its page is opened on a wide screen, and on a phone
- **THEN** on the wide screen the case history is to the right of the decision, and on the phone it is below it and the page does not scroll sideways
