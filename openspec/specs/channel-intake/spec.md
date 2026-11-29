# channel-intake Specification

## Purpose

How an application reaches lending from the borrower's app in edition 2.0:
the one identity the app has, which is not staff and may do nothing else;
an application submitted on a customer's behalf by the rules that check a
staff member's; the safe-retry key that keeps a repeat from making a second
application; the channel recorded on every application; and what the app is
told about a customer's applications, which is never a score, a reason or
a rule.

## Requirements

### Requirement: The channel identity
An edition `2.0` system SHALL provide one seeded identity for the
borrower's app, `whitebank.app`, named "WhiteBank app (simulated)", with
the role `CHANNEL_APP`. A request SHALL act as it only by carrying the
channel credential of the system's configuration as a bearer token. The
identity SHALL have no password: a sign-in in its name SHALL be refused as
an unknown username is. A restart SHALL NOT duplicate it or change its id.

#### Scenario: A request with the channel credential acts as the channel identity
- **GIVEN** an edition `2.0` system
- **WHEN** the applications of customer `CUS-0001` are requested on the channel route with the channel credential as bearer token
- **THEN** the request is answered with status 200

#### Scenario: A wrong credential is refused
- **GIVEN** an edition `2.0` system
- **WHEN** the same request carries a bearer token that differs from the channel credential in its last character
- **THEN** it is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: No credential is refused
- **GIVEN** an edition `2.0` system
- **WHEN** the same request carries no bearer token
- **THEN** it is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: The channel identity cannot sign in
- **GIVEN** an edition `2.0` system
- **WHEN** a sign-in is sent with the username `whitebank.app` and the demo password, and again with the channel credential as the password
- **THEN** each is refused with status 401 and the problem type `/problems/invalid-credentials`, exactly as a sign-in with an unknown username is

#### Scenario: Starting twice does not duplicate the channel identity
- **GIVEN** an edition `2.0` system that has started
- **WHEN** it starts again
- **THEN** there is one user with the role `CHANNEL_APP`, with the id it had before

### Requirement: The channel identity is not staff
The channel identity SHALL be allowed the channel routes and no other:
every route for staff SHALL refuse it with status 403, and every staff
role SHALL be refused on the channel routes with status 403. On the
channel routes this applies in place of "Sessions" (they need the
credential, and no session) and of the loan-officers-only rule of
"Capturing is for loan officers, and opening depends on how far an
application has come". A refused request SHALL change nothing.

#### Scenario: The channel identity is refused on staff routes
- **GIVEN** an edition `2.0` system with one application
- **WHEN** the channel credential is used to list applications, to open that application, to list the applicants, to read the simulation settings, to set a simulated service to fail, to list the approvals and to list the bookings
- **THEN** each is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: Staff are refused on the channel routes
- **GIVEN** Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes, each signed in to an edition `2.0` system
- **WHEN** each sends an application on the channel route, requests the applications of `CUS-0001` there, and accepts an offer there
- **THEN** each request is refused with status 403 and the problem type `/problems/not-permitted`, and no application is created

### Requirement: Applicants are linked to core customers
Each seeded applicant SHALL carry the reference the core knows the
customer by: Maria Santos `CUS-0001`, Joel Reyes `CUS-0002`, Ramon Cruz
`CUS-0003`, Nico Villareal `CUS-0004` and Rafael Gomez `CUS-0005`. No two
applicants SHALL share one.

#### Scenario: Each applicant has its core customer reference
- **GIVEN** Paolo Tan is signed in to an edition `2.0` system
- **WHEN** he lists the applicants
- **THEN** Maria Santos carries `CUS-0001`, Joel Reyes `CUS-0002`, Ramon Cruz `CUS-0003`, Nico Villareal `CUS-0004` and Rafael Gomez `CUS-0005`

#### Scenario: The database refuses a second applicant for one customer
- **GIVEN** the seeded applicants
- **WHEN** Joel Reyes's core customer reference is changed to `CUS-0001` directly in the stored data
- **THEN** the database refuses the change

### Requirement: An application arrives from the app
The channel identity SHALL be able to send a complete application for a
customer named by core customer reference: an amount, a tenor, a declared
income, obligations and the three consents. The system SHALL create it,
record it as submitted by the channel identity with the time and the
version of the terms, decide it at once under the current policy, and
answer with status 201 and the borrower's view of it. It SHALL never be a
draft.

#### Scenario: Maria Santos applies in the app
- **GIVEN** an edition `2.0` system, the date 1 December 2026, and every simulated service answering
- **WHEN** the channel identity sends, with the safe-retry key `key-maria-1`, an application for `CUS-0001`: 15000000 centavos over 24 months, declared income 7800000 centavos, obligations 1200000 centavos and the three consents
- **THEN** it is answered with status 201 and a reference of the form `APP-` and six digits
- **AND** Paolo Tan, opening it, sees Maria Santos as the applicant, the channel `WHITEBANK_APP`, created and submitted by "WhiteBank app (simulated)", the three consents, the terms version `3.2`, a submission time, and a decision under the policy version `v2`

#### Scenario: Joel Reyes applies in the app and is referred
- **GIVEN** an edition `2.0` system, the date 1 December 2026, and every simulated service answering
- **WHEN** the channel identity sends an application for `CUS-0002`: 20000000 centavos over 36 months, declared income 5600000 centavos, obligations 600000 centavos and the three consents
- **THEN** it is answered with status 201, and Paolo Tan sees it with the status `REFERRED` and the reason codes `R-THIN-FILE` and `R-SCORE-BAND`

#### Scenario: A decision that cannot run leaves it submitted
- **GIVEN** an edition `2.0` system, and a fault that stops decision records being stored
- **WHEN** the channel identity sends Maria Santos's application with the key `key-maria-9`
- **THEN** the request fails with status 500, a server failure and not a refusal, as a loan officer's submission does
- **AND** the application is stored as `SUBMITTED` with no decision, Paolo Tan is offered to run the decision, and the same request sent again with the key `key-maria-9` is answered with status 200 and the borrower status `RECEIVED`

### Requirement: An application from the app meets the same rules
An application from the app SHALL be checked by the rules that check a
staff member's: values that are not well formed SHALL be refused with
status 400, an amount or a tenor outside the product's limits with 422 and
`/problems/outside-product-limits`, a missing consent with 422 and
`/problems/application-incomplete`, and a customer reference no applicant
carries with 422 and `/problems/unknown-applicant`. A refused application
SHALL create nothing.

#### Scenario: An amount above the product's limit is refused
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends an application for `CUS-0001` of 60000000 centavos over 24 months, otherwise complete
- **THEN** it is refused with status 422 and the problem type `/problems/outside-product-limits`, naming the amount, and there are no applications

#### Scenario: A tenor outside the limits is refused
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends an application for `CUS-0001` of 15000000 centavos over 48 months, otherwise complete
- **THEN** it is refused with status 422 and the problem type `/problems/outside-product-limits`, naming the tenor, and there are no applications

#### Scenario: A missing consent is refused
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends Maria Santos's application with the consent to the credit bureau check false
- **THEN** it is refused with status 422 and the problem type `/problems/application-incomplete`, naming that consent, and there are no applications

#### Scenario: Values that are not well formed are refused
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends an application with an amount of 150000.5, with a tenor of "24", with no declared income, with obligations of -1, and with a field the route does not know
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`, and there are no applications

#### Scenario: An unknown customer is refused
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends a complete application for `CUS-9999`
- **THEN** it is refused with status 422 and the problem type `/problems/unknown-applicant`, and there are no applications

### Requirement: A repeated safe-retry key creates nothing
An application from the app SHALL carry a safe-retry key in the
`Idempotency-Key` header: 1 to 100 printable ASCII characters, else status
400. A request whose key was already used for the same customer SHALL be
answered with status 200 and the application first made with it, creating
nothing, also when two arrive together. A key already used for another
customer SHALL be refused with status 409 and
`/problems/safe-retry-key-reused`, telling nothing of that application.

#### Scenario: A repeat returns the first application
- **GIVEN** Maria Santos's application, made by the channel identity with the key `key-maria-1`
- **WHEN** the same request is sent again with the key `key-maria-1`
- **THEN** it is answered with status 200 and the same reference
- **AND** there is one application, with one decision, and its case history has no new entry

#### Scenario: Four requests with one key at the same moment
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** four requests for Maria Santos's application arrive together with the key `key-maria-2`
- **THEN** one is answered with status 201 and three with status 200, all with the same reference, and there is one application with one decision

#### Scenario: A key used for another customer is refused
- **GIVEN** Maria Santos's application, made by the channel identity with the key `key-maria-1`
- **WHEN** the channel identity sends an application for `CUS-0002`, Joel Reyes, with the key `key-maria-1`
- **THEN** it is refused with status 409 and the problem type `/problems/safe-retry-key-reused`, and the answer holds neither Maria Santos's reference nor anything else of her application
- **AND** there is one application, and Joel Reyes has none

#### Scenario: A repeat does not write to the history
- **GIVEN** Maria Santos's application, made with the key `key-maria-1`, whose case history has two entries
- **WHEN** the same request is sent again with the key `key-maria-1`
- **THEN** its case history still has two entries

#### Scenario: Another key makes another application
- **GIVEN** Maria Santos's application, made with the key `key-maria-1`
- **WHEN** the same request is sent with the key `key-maria-3`
- **THEN** it is answered with status 201 and another reference, and there are two applications

#### Scenario: A request without a key is refused
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends Maria Santos's application with no `Idempotency-Key` header
- **THEN** it is refused with status 400 and the problem type `/problems/validation-failed`, and there are no applications

#### Scenario: A key that is not well formed is refused
- **GIVEN** an edition `2.0` system with no applications
- **WHEN** the channel identity sends Maria Santos's application with a key of 101 characters, and with a key holding the character "é"
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`, and there are no applications

#### Scenario: The database refuses a second application with one key
- **GIVEN** Maria Santos's application, made with the key `key-maria-1`
- **WHEN** a second application with that key is written directly into the stored data
- **THEN** the database refuses it

### Requirement: Every application records its channel
Every application SHALL record the channel it came through:
`STAFF_ASSISTED` when a loan officer created it, `WHITEBANK_APP` when the
app sent it. The channel SHALL be returned with the application, in the
list and when opened, and SHALL NOT change afterwards.

#### Scenario: A loan officer's application is staff-assisted
- **GIVEN** Paolo Tan is signed in to an edition `2.0` system
- **WHEN** he saves a draft for Maria Santos
- **THEN** the application's channel is `STAFF_ASSISTED`, in the list and when opened

#### Scenario: The list shows both channels
- **GIVEN** Paolo Tan's draft for Maria Santos and an application for Joel Reyes sent by the channel identity
- **WHEN** Paolo Tan lists the applications
- **THEN** Maria Santos's carries `STAFF_ASSISTED` and Joel Reyes's `WHITEBANK_APP`

#### Scenario: The channel cannot be changed
- **GIVEN** an application sent by the channel identity
- **WHEN** its channel is changed to `STAFF_ASSISTED` directly in the stored data
- **THEN** the database refuses the change

#### Scenario: A loan officer cannot set the channel
- **GIVEN** Paolo Tan is signed in
- **WHEN** he creates a draft whose request also carries a channel of `WHITEBANK_APP`
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`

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

### Requirement: Console channel
The staff console of an edition `2.0` system SHALL show each application's
channel in the applications list, as "Staff-assisted" or "WhiteBank app
(simulated)", and on the application's page, where an application from the
app SHALL be described as sent by the WhiteBank app (simulated) on the
customer's behalf. The console of an edition `1.0` system SHALL show no
channel.

#### Scenario: The channel in the list and on the page
- **GIVEN** Paolo Tan is signed in to the console of an edition `2.0` system, with Maria Santos's application sent by the app and a draft of his own for Joel Reyes
- **WHEN** he opens the applications list, then Maria Santos's application
- **THEN** the list shows "WhiteBank app (simulated)" for hers and "Staff-assisted" for Joel Reyes's
- **AND** her page says it was sent by the WhiteBank app (simulated) on Maria Santos's behalf

#### Scenario: No channel in edition 1.0
- **GIVEN** Paolo Tan is signed in to the console of an edition `1.0` system, with a draft for Maria Santos
- **WHEN** he opens the applications list
- **THEN** the list has no channel column
