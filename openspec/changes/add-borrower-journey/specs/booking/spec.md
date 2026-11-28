## ADDED Requirements

### Requirement: In edition 2.0 a booking needs a passed checklist
In edition `2.0`, in place of the statuses named in "Submitting a
booking", only an application that is `READY_FOR_BOOKING` with every line
of its checklist met, checked again as the booking is stored, SHALL be
submitted for booking. One that is `AUTO_APPROVED` or `APPROVED` SHALL be
refused with status 422 and `/problems/checklist-not-passed`, listing each
line not met, and SHALL change nothing. All else in "Submitting a booking"
applies.

#### Scenario: A signed application is submitted for booking
- **GIVEN** an edition `2.0` system and Maria Santos's application, `READY_FOR_BOOKING` at ₱150,000.00 over 24 months
- **WHEN** Marco Bautista submits it for booking
- **THEN** its status is `BOOKING_PENDING_CHECK`, and the booking carries 15000000 centavos, 24 months, 120 basis points and the receiving account `SAV-10004821`

#### Scenario: An offer the borrower has not signed cannot be booked
- **GIVEN** an edition `2.0` system and Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her
- **WHEN** Marco Bautista submits it for booking
- **THEN** the request is refused with status 422 and the problem type `/problems/checklist-not-passed`, listing the lines `OFFER_ACCEPTED` and `AGREEMENT_SIGNED`, and the application has no booking

#### Scenario: An approved application with no offer cannot be booked
- **GIVEN** an edition `2.0` system and Maria Santos's application, `AUTO_APPROVED`, whose offer could not be prepared
- **WHEN** Marco Bautista submits it for booking
- **THEN** the request is refused with status 422 and the problem type `/problems/checklist-not-passed`, listing the lines `OFFER_ACCEPTED`, `AGREEMENT_SIGNED` and `RECEIVING_ACCOUNT`, and the application has no booking

#### Scenario: An approver's approval awaiting the borrower cannot be booked
- **GIVEN** an edition `2.0` system and Joel Reyes's application, approved by Rina Aquino at ₱120,000.00 over 36 months, with its offer awaiting him
- **WHEN** Marco Bautista submits it for booking
- **THEN** the request is refused with status 422 and the problem type `/problems/checklist-not-passed`

#### Scenario: The checklist is checked as the booking is stored
- **GIVEN** an edition `2.0` system and Maria Santos's application, `READY_FOR_BOOKING`, whose offer's acceptance, signing time and signature reference have been cleared together directly in the stored data, the offer's guard switched off for that one statement
- **WHEN** Marco Bautista submits it for booking
- **THEN** the request is refused with status 422 and the problem type `/problems/checklist-not-passed`, listing the lines `OFFER_ACCEPTED` and `AGREEMENT_SIGNED`, and the application has no booking

### Requirement: The order of a submission's refusals in edition 2.0
In edition `2.0`, in place of the order "A booking act needs an
application that can be booked" gives for submitting, a submission SHALL
be refused in this order: a role that may not, 403; a request not well
formed or carrying any field, 400; an application that does not exist or
is not yet approved, 404; one awaiting its check, failed or booked, 409;
one approved whose checklist is not passed, 422. Checking and retrying
SHALL keep the order that requirement gives.

#### Scenario: The role is refused before the checklist is looked at
- **GIVEN** an edition `2.0` system and Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her
- **WHEN** Paolo Tan submits it for booking, and then Ella Reyes
- **THEN** each is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A submission that carries anything is refused before the checklist
- **GIVEN** an edition `2.0` system and Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her
- **WHEN** Marco Bautista submits it for booking with a body that holds a field
- **THEN** the request is refused with status 400 and the problem type `/problems/validation-failed`

#### Scenario: An application not yet approved is not found
- **GIVEN** an edition `2.0` system and Joel Reyes's application, `REFERRED`
- **WHEN** Marco Bautista submits it for booking
- **THEN** the request is refused with status 404 and the problem type `/problems/not-found`

#### Scenario: A status past the submission is a wrong state
- **GIVEN** an edition `2.0` system and Maria Santos's application, awaiting its booking check, then booked
- **WHEN** at each step Marco Bautista submits it for booking
- **THEN** each is refused with status 409 and the problem type `/problems/wrong-state`

#### Scenario: Checking and retrying an application not submitted for booking
- **GIVEN** an edition `2.0` system and Maria Santos's application, `READY_FOR_BOOKING`
- **WHEN** Ella Reyes checks it, and Marco Bautista retries it
- **THEN** each is refused with status 409 and the problem type `/problems/wrong-state`

### Requirement: What may be done about booking in edition 2.0
In edition `2.0`, in place of the approved step in "The application states
what the caller may do about booking", an application SHALL offer a loan
operations user the submission only when it is `READY_FOR_BOOKING`, and
SHALL offer nobody a booking action while it is `AUTO_APPROVED` or
`APPROVED`. The steps from the booking check onwards are unchanged.

#### Scenario: What a loan operations user is offered follows the checklist
- **GIVEN** an edition `2.0` system, Maria Santos's application `AUTO_APPROVED` with its offer awaiting her, and Joel Reyes's `READY_FOR_BOOKING`
- **WHEN** Marco Bautista opens each, and then Ella Reyes
- **THEN** Marco Bautista is offered to submit Joel Reyes's for booking and nothing for Maria Santos's, and Ella Reyes is offered nothing for either

### Requirement: An earlier scenario's approved application is a ready one in edition 2.0
In edition `2.0`, wherever a requirement or a scenario written before this
change, in any capability, has an approved application submitted for
booking, or offers that submission, it SHALL apply to an application that
is `READY_FOR_BOOKING` in its place. The status before a submission SHALL
be `READY_FOR_BOOKING`, in the booking, in its history entry and in the
console.

#### Scenario: A booking submitted is recorded in edition 2.0
- **GIVEN** an edition `2.0` system and Maria Santos's application, `READY_FOR_BOOKING` at ₱150,000.00 over 24 months
- **WHEN** Marco Bautista submits it for booking
- **THEN** the history gains an entry by Marco Bautista, loan operations, action `BOOKING_SUBMITTED`, status `READY_FOR_BOOKING` before and `BOOKING_PENDING_CHECK` after, with the summary "Submitted for booking: ₱150,000.00 over 24 months at 1.20% a month."

#### Scenario: Booking in the console of edition 2.0
- **GIVEN** Maria Santos's application, `READY_FOR_BOOKING`, and Marco Bautista signed in to the console of an edition `2.0` system
- **WHEN** he opens it, chooses "Submit for booking" and confirms, and Ella Reyes then chooses "Check and book" and confirms
- **THEN** the application reads "Awaiting booking check" after his act and is booked after hers, with its loan account, schedule and disbursement shown

#### Scenario: The Bookings list of edition 2.0 offers the submission for a ready application
- **GIVEN** Maria Santos's application, `AUTO_APPROVED` with its offer awaiting her, and Joel Reyes's, `READY_FOR_BOOKING`, and Marco Bautista signed in to the console of an edition `2.0` system
- **WHEN** he opens each from the Bookings list
- **THEN** "Submit for booking" is offered for Joel Reyes's and not for Maria Santos's

### Requirement: A booking keeps its receiving account
In edition `2.0` a booking's receiving account SHALL NOT change once the
booking is submitted. The database SHALL refuse a change to it, as it
refuses a change to the booking's terms.

#### Scenario: A booking's receiving account cannot be changed
- **GIVEN** Maria Santos's booking with the receiving account `SAV-10004821`
- **WHEN** its receiving account is changed to `SAV-10007356`, and cleared, directly in the stored data
- **THEN** the database refuses each change

### Requirement: The funds are released to the account the offer names
In edition `2.0` a booking SHALL carry the receiving account of the offer,
the release SHALL be requested for that account, and the stored
disbursement SHALL name it. A disbursement answer that names another
receiving account, or none, SHALL NOT be stored: the booking fails, saying
that the answer did not agree. In edition `1.0` a booking, a release and a
disbursement SHALL carry no receiving account.

#### Scenario: Maria Santos's funds reach her account
- **GIVEN** an edition `2.0` system, and Maria Santos's application submitted for booking with the receiving account `SAV-10004821`, whose balance at the customer profile service is 4235075 centavos
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKED`, its disbursement names the receiving account `SAV-10004821` and 15000000 centavos
- **AND** the balance of `SAV-10004821` at the customer profile service is 19235075 centavos

#### Scenario: A release to another receiving account is not stored
- **GIVEN** an edition `2.0` system, Maria Santos's application submitted for booking, and a disbursement service that answers with the loan account it was asked for and the receiving account `SAV-10007356`
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED`, the failure says the disbursement service's answer did not agree, and no loan account, schedule or disbursement is stored

#### Scenario: No receiving account in edition 1.0
- **GIVEN** an edition `1.0` system and Maria Santos's loan, booked
- **WHEN** Marco Bautista opens the application
- **THEN** its booking and its disbursement carry no receiving account

### Requirement: The loan booked costs what the borrower signed
In edition `2.0`, before the funds are requested, the system SHALL check
that the account the core opened has the total to repay the offer quoted.
An account with another total SHALL NOT be stored and no funds SHALL be
requested for it: the booking fails, saying that the core's answer did not
agree.

#### Scenario: The booked total is the quoted total
- **GIVEN** Maria Santos's offer, quoted at 19320000 centavos to repay, signed, and her application submitted for booking
- **WHEN** Ella Reyes checks the booking
- **THEN** the loan account's total to repay is 19320000 centavos, equal to the offer's

#### Scenario: An account that costs more is not stored
- **GIVEN** Maria Santos's application submitted for booking with an offer quoted at 19320000 centavos, and a core that opens an account which adds up by itself to 19320100 centavos
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED`, the failure says the core's answer did not agree, the disbursement service was not asked, and the balance of `SAV-10004821` is unchanged

### Requirement: A retried release credits the account once
In edition `2.0` a booking that failed at the disbursement service SHALL
be retried with the same key, and the receiving account SHALL be credited
once in all, whether the failure was before the credit, after it, or an
answer that was lost.

#### Scenario: The customer profile service is unavailable at the credit
- **GIVEN** Maria Santos's application submitted for booking, her balance 4235075 centavos, and the customer profile service set to answer its next call with an outage
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED` at the disbursement service, and her balance is 4235075 centavos

#### Scenario: A retry after that outage credits once
- **GIVEN** that failed booking, and the customer profile service answering again
- **WHEN** Marco Bautista retries the booking
- **THEN** the application is `BOOKED`, her balance is 19235075 centavos, and her account has one "Loan proceeds" transaction

#### Scenario: The credit was made and its answer lost
- **GIVEN** Maria Santos's application submitted for booking, her balance 4235075 centavos, and the customer profile service set to answer its next call with a timeout
- **WHEN** Ella Reyes checks the booking, and Marco Bautista then retries it
- **THEN** after the check the application is `BOOKING_FAILED` and her balance is 19235075 centavos
- **AND** after the retry the application is `BOOKED`, her balance is still 19235075 centavos, and her account has one "Loan proceeds" transaction

#### Scenario: The disbursement service timed out after releasing
- **GIVEN** Maria Santos's application submitted for booking, and the disbursement service set to answer its next call with a timeout
- **WHEN** Ella Reyes checks the booking, and Marco Bautista then retries it
- **THEN** the application ends `BOOKED` with one disbursement, and her balance rose by 15000000 centavos once

### Requirement: Console release to the account
On a booked application the console of an edition `2.0` system SHALL show
the account the funds were released to, by its last four characters,
marked simulated.

#### Scenario: The receiving account on a booked loan
- **GIVEN** Maria Santos's loan, booked in an edition `2.0` system, and Marco Bautista signed in to its console
- **WHEN** he opens the application
- **THEN** the disbursement reads "Released to the savings account ending 4821", marked simulated
