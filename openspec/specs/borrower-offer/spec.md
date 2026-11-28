# borrower-offer Specification

## Purpose

What stands between an approval and a booking in edition 2.0: the offer
made to the borrower, with its cost as the simulated core quotes it and
the account that will receive the funds; the agreement prepared at the
simulated e-signature service; the borrower's acceptance, which lending
records only on that service's word; the documents of the case; and the
pre-booking checklist that lending works out from its own records.

## Requirements

### Requirement: An approved application is offered to the borrower
In edition `2.0`, as part of the request that approves an application (a
decision at submission, a decision run again, or an approver), the system
SHALL prepare an offer: the approved terms, the cost of the loan as the
core quotes it, the customer's receiving account as the customer profile
service gives it, and an agreement prepared by the e-signature service.
The application SHALL keep its approved status, and the offer SHALL await
the borrower. An application has at most one offer.

#### Scenario: Maria Santos is offered her loan
- **GIVEN** an edition `2.0` system, the date 1 December 2026, and every simulated service answering
- **WHEN** the channel identity sends Maria Santos's application for 15000000 centavos over 24 months
- **THEN** its status is `AUTO_APPROVED`, and its offer, awaiting the borrower, carries 15000000 centavos, 24 months, 120 basis points, interest of 4320000 centavos, 19320000 centavos to repay, 24 instalments, a regular and a last instalment of 805000 centavos, the receiving account `SAV-10004821`, and an envelope reference of the form `ENV-` and six digits
- **AND** each part names its provider with the mode `simulated`

#### Scenario: Joel Reyes is offered what the approver approved
- **GIVEN** an edition `2.0` system and Joel Reyes's application, recommended by Paolo Tan at 12000000 centavos over 36 months
- **WHEN** Rina Aquino approves it
- **THEN** its status is `APPROVED`, and its offer, awaiting the borrower, carries 12000000 centavos, 36 months, 160 basis points, 18912000 centavos to repay, a regular instalment of 525333 centavos, a last instalment of 525345 centavos and the receiving account `SAV-10007356`

#### Scenario: A staff member's application is offered too
- **GIVEN** an edition `2.0` system and Paolo Tan's complete draft for Maria Santos
- **WHEN** he submits it and it is approved automatically
- **THEN** its status is `AUTO_APPROVED`, with an offer awaiting the borrower

#### Scenario: An approval by a decision run again is offered too
- **GIVEN** an edition `2.0` system and Maria Santos's application, referred because the fraud check did not answer
- **WHEN** Paolo Tan runs the decision again and it approves
- **THEN** its status is `AUTO_APPROVED`, with an offer awaiting the borrower

#### Scenario: An application that is not approved has no offer
- **GIVEN** an edition `2.0` system
- **WHEN** Joel Reyes's application is referred and Ramon Cruz's is declined
- **THEN** neither has an offer, and the e-signature service holds no envelope for either

#### Scenario: The database refuses a second offer
- **GIVEN** Maria Santos's application with its offer
- **WHEN** a second offer for it is written directly into the stored data
- **THEN** the database refuses it

### Requirement: The cost of an offer is the core's
Lending SHALL calculate nothing of an offer's cost. It SHALL store the
quote the core returned, and only one that adds up: a total that is the
principal plus the interest, as many instalments as months, and regular
instalments and a last one that sum to the total. A quote that does not
add up, or is not well formed, SHALL be treated as no answer.

#### Scenario: The stored cost is the core's quote
- **GIVEN** Joel Reyes's offer for 12000000 centavos over 36 months at 160 basis points
- **WHEN** the simulated core is asked for a quote on the same terms
- **THEN** the offer's interest, total, number of instalments, regular instalment and last instalment equal the quote's

#### Scenario: A quote that does not add up makes no offer
- **GIVEN** an edition `2.0` system whose core answers a quote for Maria Santos's loan with 19320000 centavos to repay and interest of 4000000 centavos
- **WHEN** her application is approved automatically
- **THEN** it stays `AUTO_APPROVED` with no offer, the e-signature service is not asked, and the history says the core banking service gave no usable answer

### Requirement: An offer that cannot be prepared leaves the application approved
When the core, the customer profile service or the e-signature service does
not answer, or the customer has no account on file, the system SHALL
prepare no offer, SHALL leave the application approved, SHALL record which
it was, and SHALL still complete the request that approved it. The
e-signature service SHALL NOT be asked unless the quote and the account
are in hand. The application SHALL then state that its offer can be
prepared.

#### Scenario: The e-signature service is unavailable
- **GIVEN** an edition `2.0` system, and the e-signature service set to answer its next call with an outage
- **WHEN** the channel identity sends Maria Santos's application
- **THEN** the request is answered with status 201, the application is `AUTO_APPROVED` with no offer, and Marco Bautista, opening it, is told its offer can be prepared

#### Scenario: The core is unavailable
- **GIVEN** an edition `2.0` system, with core banking set to answer its next call with an outage
- **WHEN** Maria Santos's application is approved automatically
- **THEN** it stays `AUTO_APPROVED` with no offer, and the e-signature service holds no envelope for it

#### Scenario: The customer profile service is silent
- **GIVEN** Joel Reyes's application recommended by Paolo Tan, and the customer profile service set to answer its next call with a timeout
- **WHEN** Rina Aquino approves it
- **THEN** after the waiting time the approval is answered with status 200, the application is `APPROVED` with no offer, and the e-signature service holds no envelope for it

#### Scenario: A customer with no account on file
- **GIVEN** an edition `2.0` system whose customer profile service was started with data in which Nico Villareal has no account, and his application referred
- **WHEN** Paolo Tan recommends it and Rina Aquino approves it
- **THEN** her approval is answered with status 200, the application is `APPROVED` with no offer, and the history says the customer has no account on file

#### Scenario: An approver's approval survives a failed preparation
- **GIVEN** Joel Reyes's application recommended by Paolo Tan, and the e-signature service set to answer its next call with an outage
- **WHEN** Rina Aquino approves it
- **THEN** the approval is recorded, the application is `APPROVED` at 12000000 centavos over 36 months, and it has no offer

### Requirement: Preparing an offer again
In edition `2.0` a loan operations user or supervisor SHALL be able to ask
for the offer of an approved application that has none to be prepared.
The request carries nothing. It SHALL be answered with status 200 and the
application, prepared or not. The agreement SHALL be prepared under one
key for the application, so that asking again never makes a second
envelope.

#### Scenario: Marco Bautista has the offer prepared
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer, and every service answering
- **WHEN** Marco Bautista asks for its offer to be prepared
- **THEN** it is answered with status 200, and the application, still `AUTO_APPROVED`, has its offer awaiting the borrower

#### Scenario: Ella Reyes may ask too
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer
- **WHEN** Ella Reyes asks for its offer to be prepared
- **THEN** the application has its offer

#### Scenario: A preparation that fails again
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer, and the e-signature service set to answer its next call with an outage
- **WHEN** Marco Bautista asks for its offer to be prepared
- **THEN** it is answered with status 200, the application is still `AUTO_APPROVED` with no offer, and it still states that its offer can be prepared

#### Scenario: An envelope prepared whose answer was lost is used again
- **GIVEN** Maria Santos's application, whose offer was not prepared because the e-signature service prepared the envelope and did not answer
- **WHEN** Marco Bautista asks for its offer to be prepared
- **THEN** the application has its offer, and the e-signature service holds one envelope for it, the one the offer names

#### Scenario: Two requests at the same moment
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer
- **WHEN** Marco Bautista and Ella Reyes ask for its offer to be prepared at the same moment
- **THEN** it has one offer and the e-signature service holds one envelope for it, and the request that came second is refused with status 409

### Requirement: Preparing an offer needs an approved application without one
A request to prepare an offer SHALL be refused, in this order: a role that
may not, with status 403; a request not well formed or carrying any field,
400; an application that does not exist or is not yet approved, 404; one
that already has an offer or has moved on, 409. A caller without a session
SHALL be refused with 401. A refused request SHALL change nothing and ask
no service.

#### Scenario: A loan officer or an approver cannot prepare an offer
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer
- **WHEN** Paolo Tan asks for its offer to be prepared, and then Rina Aquino
- **THEN** each is refused with status 403 and the problem type `/problems/not-permitted`, and the e-signature service is not asked

#### Scenario: The channel identity cannot prepare an offer
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer
- **WHEN** the request is sent with the channel credential
- **THEN** it is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A caller without a session cannot prepare an offer
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer
- **WHEN** the request is sent without a session
- **THEN** it is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: A request that carries anything, or a malformed id
- **GIVEN** Marco Bautista is signed in
- **WHEN** he asks for an offer with a body that holds a field, and for the application id `not-an-id`
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`

#### Scenario: An application not yet approved
- **GIVEN** Joel Reyes's application, `REFERRED`, and an id no application has
- **WHEN** Marco Bautista asks for an offer for each
- **THEN** each is refused with status 404 and the problem type `/problems/not-found`

#### Scenario: An application that already has an offer
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and Joel Reyes's, `READY_FOR_BOOKING`
- **WHEN** Marco Bautista asks for an offer for each
- **THEN** each is refused with status 409 and the problem type `/problems/wrong-state`, and the e-signature service holds one envelope for each

### Requirement: The borrower accepts and signs
In edition `2.0` the channel identity SHALL be able to accept an offer
awaiting the borrower. The request carries nothing. The system SHALL ask
the e-signature service whether the agreement is signed, and only when it
says so, by the application's customer, SHALL record the acceptance, the
time of signing and the signature reference, and make the application
`READY_FOR_BOOKING`. It SHALL answer with status 200 and the borrower's
view.

#### Scenario: Maria Santos accepts and signs
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and her signature recorded at the e-signature service for its envelope as SIG-000001
- **WHEN** the channel identity accepts the offer
- **THEN** it is answered with status 200 and the borrower status `SIGNED`
- **AND** the application is `READY_FOR_BOOKING`, and its offer carries an acceptance time, the signing time the e-signature service gave, and the signature reference `SIG-000001`

#### Scenario: Joel Reyes accepts his counter-offer
- **GIVEN** Joel Reyes's application, approved by Rina Aquino at 12000000 centavos over 36 months with its offer awaiting him, and his signature recorded at the e-signature service
- **WHEN** the channel identity accepts the offer
- **THEN** the application is `READY_FOR_BOOKING`

### Requirement: An acceptance rests on the e-signature service's word
Lending SHALL NOT record an acceptance on the caller's word. An agreement
the e-signature service says is not signed, or is signed by someone other
than the application's customer, SHALL be refused with status 422 and
`/problems/agreement-not-signed`. When the service gives no answer, or one
not well formed, the request SHALL be refused with status 503 and
`/problems/service-unavailable`. Either way nothing SHALL be stored, and
the request SHALL be safe to repeat.

#### Scenario: An agreement that is not signed
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and no signature at the e-signature service
- **WHEN** the channel identity accepts the offer
- **THEN** the request is refused with status 422 and the problem type `/problems/agreement-not-signed`, and the application is still `AUTO_APPROVED`, its offer with no acceptance

#### Scenario: An agreement signed by someone else
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and an e-signature service that answers that its envelope was signed by `CUS-0002`
- **WHEN** the channel identity accepts the offer
- **THEN** the request is refused with status 422 and the problem type `/problems/agreement-not-signed`, and the application is still `AUTO_APPROVED`, its offer not accepted

#### Scenario: The e-signature service is unavailable
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, her signature recorded, and the e-signature service set to answer its next call with an outage
- **WHEN** the channel identity accepts the offer
- **THEN** the request is refused with status 503 and the problem type `/problems/service-unavailable`, and the application is still `AUTO_APPROVED`, its offer not accepted

#### Scenario: The e-signature service stays silent
- **GIVEN** the same application, and the e-signature service set to answer its next call with a timeout
- **WHEN** the channel identity accepts the offer
- **THEN** after the waiting time the request is refused with status 503 and the problem type `/problems/service-unavailable`

#### Scenario: A repeat after the service is back succeeds
- **GIVEN** that refused acceptance, and the e-signature service answering again
- **WHEN** the channel identity accepts the offer again
- **THEN** it is answered with status 200 and the application is `READY_FOR_BOOKING`

#### Scenario: A signature without a time is not an answer
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and an e-signature service that answers signed with a signing time of "yesterday", and again with a signature reference of 101 characters
- **WHEN** the channel identity accepts the offer each time
- **THEN** each is refused with status 503 and the problem type `/problems/service-unavailable`, and nothing is stored

### Requirement: Accepting is safe to repeat
An acceptance of an offer already accepted SHALL be answered with status
200 and the borrower's view, SHALL change nothing, SHALL add no history
entry and SHALL ask no service. Two acceptances that arrive together SHALL
record one.

#### Scenario: A second acceptance changes nothing
- **GIVEN** Maria Santos's application, `READY_FOR_BOOKING` after her acceptance
- **WHEN** the channel identity accepts the offer again
- **THEN** it is answered with status 200 and the borrower status `SIGNED`, the acceptance time is unchanged, and the history has no new entry

#### Scenario: An acceptance repeated after the loan is booked
- **GIVEN** Maria Santos's application, `BOOKED`
- **WHEN** the channel identity accepts the offer again
- **THEN** it is answered with status 200 and the borrower status `RELEASED`, and nothing changes

#### Scenario: Four acceptances at the same moment
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and her signature recorded
- **WHEN** four acceptances arrive together
- **THEN** each is answered with status 200, the offer has one acceptance, and the history has one `OFFER_ACCEPTED` entry and one `CHECKLIST_PASSED` entry

### Requirement: Accepting needs an offer awaiting the borrower
An acceptance SHALL be refused, in this order: a caller that is not the
channel identity, with status 403, or 401 without a credential; a request
not well formed or carrying any field, 400; an application that does not
exist or is a draft, 404; one with no offer, or declined, 409. A refused
request SHALL change nothing and ask no service.

#### Scenario: Staff cannot accept for the borrower
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and her signature recorded
- **WHEN** Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes each send the acceptance
- **THEN** each is refused with status 403 and the problem type `/problems/not-permitted`, and the application is still `AUTO_APPROVED`, its offer not accepted

#### Scenario: An acceptance without a credential
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her
- **WHEN** the acceptance is sent with no bearer token
- **THEN** it is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: An acceptance that carries anything, or a malformed id
- **GIVEN** the channel identity
- **WHEN** it sends an acceptance with a body that holds a field, and one for the application id `not-an-id`
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`

#### Scenario: An unknown application, or a draft
- **GIVEN** Paolo Tan's draft for Maria Santos, and an id no application has
- **WHEN** the channel identity sends an acceptance for each
- **THEN** each is refused with status 404 and the problem type `/problems/not-found`

#### Scenario: An application with no offer
- **GIVEN** Joel Reyes's application, `REFERRED`; Maria Santos's, `AUTO_APPROVED` with no offer; and Ramon Cruz's, `DECLINED`
- **WHEN** the channel identity sends an acceptance for each
- **THEN** each is refused with status 409 and the problem type `/problems/wrong-state`, and the e-signature service is not asked

### Requirement: The pre-booking checklist
In edition `2.0` every application returned to staff from its approval
onwards SHALL carry a pre-booking checklist of four lines, each met or not
with a sentence saying why: approval complete, offer accepted by the
borrower, loan agreement signed, receiving account on file. The system
SHALL work each line out from its own stored records. Nobody SHALL be able
to set a line.

#### Scenario: The checklist while the offer awaits the borrower
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her
- **WHEN** Marco Bautista opens it
- **THEN** its checklist has `APPROVAL` met, naming the policy's automatic approval; `OFFER_ACCEPTED` not met, "Waiting for the borrower to accept."; `AGREEMENT_SIGNED` not met, "Waiting for the borrower to sign."; and `RECEIVING_ACCOUNT` met, naming the account ending 4821

#### Scenario: The checklist once signed
- **GIVEN** Maria Santos's application, `READY_FOR_BOOKING`
- **WHEN** Marco Bautista opens it
- **THEN** all four lines are met, `AGREEMENT_SIGNED` naming the signature reference and the time of signing

#### Scenario: The checklist names the approver
- **GIVEN** Joel Reyes's application, approved by Rina Aquino, with its offer awaiting him
- **WHEN** Marco Bautista opens it
- **THEN** the line `APPROVAL` is met and names Rina Aquino

#### Scenario: The checklist with no offer
- **GIVEN** Maria Santos's application, `AUTO_APPROVED`, whose offer could not be prepared
- **WHEN** Marco Bautista opens it
- **THEN** `APPROVAL` is met and the other three lines are not, each saying that no offer has been prepared

#### Scenario: No checklist before approval, and none in edition 1.0
- **GIVEN** Joel Reyes's application, `REFERRED`, in an edition `2.0` system, and Maria Santos's, `AUTO_APPROVED`, in an edition `1.0` system
- **WHEN** Paolo Tan opens each
- **THEN** neither carries a checklist

#### Scenario: No route sets a line
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and Marco Bautista signed in
- **WHEN** he sends the checklist, with every line met, by PUT and by POST to the application's address, and by PUT, PATCH and POST to that address followed by `/checklist`
- **THEN** each is refused with status 404 and the problem type `about:blank`, as any address that no route answers is, and the checklist is unchanged

### Requirement: The checklist is run when the borrower signs
When an acceptance is recorded the system SHALL work out the checklist in
the same transaction, store it on the offer as it stood, and make the
application `READY_FOR_BOOKING` only when every line is met.

#### Scenario: The checklist as it stood is kept
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and her signature recorded
- **WHEN** the channel identity accepts the offer
- **THEN** the offer stores the four lines, each met, with the time they were worked out

### Requirement: Documents
In edition `2.0` an application with an offer SHALL list its documents:
one, the loan agreement and disclosure statement, with its envelope
reference, whether it is sent for signature or signed, and once signed the
signature reference and the time. The entry SHALL say that it is simulated
and that no file is kept.

#### Scenario: The agreement while it awaits the signature
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her
- **WHEN** Marco Bautista opens it
- **THEN** its documents hold one entry, the loan agreement and disclosure statement, sent for signature, with the envelope reference, marked simulated, with no file

#### Scenario: The agreement once signed
- **GIVEN** Maria Santos's application, `READY_FOR_BOOKING`
- **WHEN** Marco Bautista opens it
- **THEN** the entry is signed, with the signature reference `SIG-000001` and the time of signing

#### Scenario: No documents without an offer
- **GIVEN** Joel Reyes's application, `REFERRED`
- **WHEN** Paolo Tan opens it
- **THEN** its documents are empty

### Requirement: An offer is permanent
An offer's key, terms, cost, receiving account and envelope SHALL NOT
change. Its acceptance, signing time, signature reference and checklist
SHALL be written once, together. An offer SHALL NOT be removed, one at a
time or all at once.

#### Scenario: An offer's terms cannot be changed
- **GIVEN** Maria Santos's offer
- **WHEN** its amount, its total to repay, its receiving account and its envelope reference are each changed directly in the stored data
- **THEN** the database refuses each change

#### Scenario: An acceptance is written once
- **GIVEN** Maria Santos's offer, accepted
- **WHEN** its acceptance time or its signature reference is changed, or cleared, directly in the stored data
- **THEN** the database refuses each change

#### Scenario: An offer cannot be removed
- **GIVEN** Maria Santos's offer
- **WHEN** it is deleted, and the offers are emptied, directly in the stored data
- **THEN** the database refuses each

### Requirement: Who sees an offer
An application SHALL be returned with its offer, documents and checklist
to every staff member who may open it. Loan operations SHALL be able to
open an application that is `READY_FOR_BOOKING`, as one that is approved.
The application SHALL state that its offer can be prepared only to a user
who may ask for that, and only while it is approved with no offer.

#### Scenario: Loan operations open an application ready for booking
- **GIVEN** Maria Santos's application, `READY_FOR_BOOKING`
- **WHEN** Marco Bautista opens it, and then Ella Reyes
- **THEN** each sees it whole, with its offer, documents and checklist

#### Scenario: A loan officer sees the offer and is not offered to prepare one
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer
- **WHEN** Paolo Tan opens it, and then Marco Bautista
- **THEN** Paolo Tan is not told its offer can be prepared, and Marco Bautista is

#### Scenario: The bookings list includes applications awaiting the borrower
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and Joel Reyes's, `READY_FOR_BOOKING`, in an edition `2.0` system
- **WHEN** Marco Bautista lists the bookings
- **THEN** both are listed, with the statuses `AUTO_APPROVED` and `READY_FOR_BOOKING`

### Requirement: What the app is told about an offer and a loan
The borrower's view of an application SHALL carry its offer once prepared:
the terms, the cost, the receiving account, the envelope reference, the
customer's name as signer, and the times it was prepared, accepted and
signed. Once booked it SHALL carry the loan: the account reference, the
first due date, the regular instalment, the total to repay, and the
amount, receiving account and time of the release. Each part SHALL name
its provider and the mode `simulated`.

#### Scenario: The offer in the borrower's view
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her
- **WHEN** the channel identity lists the applications of `CUS-0001`
- **THEN** it carries the borrower status `OFFER_READY` and an offer of 15000000 centavos over 24 months at 120 basis points, 19320000 centavos to repay in 24 instalments of 805000 centavos, to the account `SAV-10004821`, with its envelope reference and the signer Maria Santos
- **AND** the cost names the provider `simulated-core-banking`, the receiving account `simulated-customer-profile` and the envelope `simulated-e-signature`, each with the mode `simulated`

#### Scenario: The loan in the borrower's view
- **GIVEN** Maria Santos's loan, booked on 1 December 2026
- **WHEN** the channel identity lists the applications of `CUS-0001`
- **THEN** it carries the borrower status `RELEASED` and a loan with an account reference of the form `LN-` and six digits, the first due date 2027-01-01, a regular instalment of 805000 centavos, 19320000 centavos to repay, and a release of 15000000 centavos to `SAV-10004821` with its time
- **AND** the loan names the provider `simulated-core-banking` and the release `simulated-disbursement`, each with the mode `simulated`

#### Scenario: No offer in the view before one is prepared
- **GIVEN** Joel Reyes's application, `REFERRED`
- **WHEN** the channel identity lists the applications of `CUS-0002`
- **THEN** it carries the borrower status `RECEIVED`, no offer and no loan

### Requirement: Console offer, documents and checklist
The application page of an edition `2.0` console SHALL show the offer with
its terms and cost and whether it awaits the borrower or is signed, the
documents, and the pre-booking checklist with each line's state and
sentence, each marked simulated where it rests on a simulated service. It
SHALL offer "Prepare the offer" only when the API says the user may, and
SHALL show the status `READY_FOR_BOOKING` as "Ready for booking".

#### Scenario: An offer awaiting the borrower in the console
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and Marco Bautista signed in to the console of an edition `2.0` system
- **WHEN** he opens the application
- **THEN** the offer reads "Sent to the borrower, awaiting acceptance" and shows ₱150,000.00 over 24 months at 1.20% a month, ₱193,200.00 to repay in 24 instalments of ₱8,050.00, and the account ending 4821; Documents lists the agreement as sent for signature; and the checklist shows two lines met and two waiting for the borrower
- **AND** "Submit for booking" is not offered

#### Scenario: The supervisor is told what an approved application is waiting for
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and Ella Reyes signed in to the console of an edition `2.0` system
- **WHEN** she opens the application
- **THEN** the page says it is waiting for the borrower to accept and sign, and offers no booking action

#### Scenario: A signed offer in the console
- **GIVEN** Maria Santos's application, `READY_FOR_BOOKING`, and Marco Bautista signed in
- **WHEN** he opens the application
- **THEN** the status reads "Ready for booking", Documents lists the agreement as signed with its signature reference, the checklist shows four lines met, and "Submit for booking" is offered

#### Scenario: An offer whose last instalment differs
- **GIVEN** Joel Reyes's application, approved at ₱120,000.00 over 36 months, with its offer awaiting him
- **WHEN** Marco Bautista opens it
- **THEN** the offer shows ₱189,120.00 to repay in 35 instalments of ₱5,253.33 and a last one of ₱5,253.45

#### Scenario: Preparing an offer in the console
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with no offer because the e-signature service did not answer, and Marco Bautista signed in
- **WHEN** he opens the application and presses "Prepare the offer"
- **THEN** the page says why there was no offer, and after the press shows the offer as sent to the borrower

#### Scenario: A refused preparation is explained
- **GIVEN** Maria Santos's application open on Marco Bautista's screen with "Prepare the offer" offered, and its offer then prepared by Ella Reyes
- **WHEN** he presses "Prepare the offer"
- **THEN** the page says the application already has an offer, and shows it

#### Scenario: Nothing of this in edition 1.0
- **GIVEN** Maria Santos's application, `AUTO_APPROVED`, and Marco Bautista signed in to the console of an edition `1.0` system
- **WHEN** he opens the application
- **THEN** the page shows no offer, no Documents and no checklist, and offers "Submit for booking"

### Requirement: Offer records carry the tenant identifier
Every offer SHALL be stored with the identifier of the bank it belongs to,
as every other lending record is.

#### Scenario: A stored offer names its tenant
- **GIVEN** Maria Santos's offer
- **WHEN** the stored offer is inspected
- **THEN** it carries the tenant identifier `whitebank`
