# booking Specification

## Purpose

Turns an approved application into a loan: a booking prepared by one person
and checked by another, a loan account and an exact repayment schedule from
the core banking service, one disbursement, and no duplicates whatever
fails or is repeated.

## Requirements

### Requirement: Submitting a booking
A loan operations user SHALL be able to submit an application that is
`AUTO_APPROVED` or `APPROVED` for booking: it becomes
`BOOKING_PENDING_CHECK`. The booking request SHALL copy the approved amount,
tenor and monthly rate, record who made it and when, and be given an
idempotency key that never changes. The request carries nothing, and one
that carries any field SHALL be refused with status 400.

#### Scenario: An automatic approval is submitted for booking
- **GIVEN** Maria Santos's application, approved automatically at ₱150,000.00 over 24 months, grade A
- **WHEN** Marco Bautista submits it for booking
- **THEN** the request is answered with status 200 and the application, which is `BOOKING_PENDING_CHECK`
- **AND** its booking carries 15000000 centavos, 24 months, 120 basis points a month, Marco Bautista as its maker, an idempotency key, no checker, no attempt and no failure

#### Scenario: An approver's approval is submitted for booking
- **GIVEN** Joel Reyes's application, approved by Rina Aquino at ₱120,000.00 over 36 months, grade C
- **WHEN** Marco Bautista submits it for booking
- **THEN** its booking carries 12000000 centavos, 36 months and 160 basis points a month

#### Scenario: A booking is submitted once
- **GIVEN** Maria Santos's application, submitted for booking by Marco Bautista
- **WHEN** Marco Bautista submits it for booking again
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`
- **AND** the application has one booking, with the idempotency key it had

#### Scenario: Four submissions at the same moment
- **GIVEN** Maria Santos's automatically approved application
- **WHEN** four requests to submit it for booking arrive together
- **THEN** exactly one succeeds, the others are refused with status 409, and the application has one booking

#### Scenario: A submission that carries anything, or a malformed id
- **GIVEN** Maria Santos's automatically approved application
- **WHEN** Marco Bautista submits it for booking with a request that carries an amount, and submits the id `not-an-id`
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`, and the application is still `AUTO_APPROVED`

### Requirement: Checking a booking books the loan
A loan operations supervisor SHALL be able to check a booking that is
pending. Checking SHALL have the loan account opened at the core banking
service and the principal disbursed and, when both services answer and
agree, store the loan account, its schedule and the disbursement with the
status `BOOKED`, all together or not at all. The booking SHALL record who
checked it and when. A check that is not refused SHALL be answered with
status 200 and the application, booked or failed.

#### Scenario: Maria Santos's loan is booked
- **GIVEN** Maria Santos's application, submitted for booking by Marco Bautista on 1 December 2026
- **WHEN** Ella Reyes checks the booking
- **THEN** the request is answered with status 200 and the application, which is `BOOKED`, and its booking names Ella Reyes as its checker, with the time, and counts one attempt
- **AND** it has a loan account with a core account reference, a principal of 15000000 centavos, 24 months, 120 basis points a month, interest of 4320000 centavos and 19320000 centavos to repay
- **AND** a schedule of 24 instalments, and one disbursement of 15000000 centavos

#### Scenario: Only a pending booking can be checked
- **GIVEN** Maria Santos's application approved and not yet submitted for booking, and Joel Reyes's application already booked
- **WHEN** Ella Reyes checks each
- **THEN** each request is refused with status 409 and the problem type `/problems/wrong-state`, and nothing is opened at the core

### Requirement: The core is asked first, and funds only for an answer that agrees
A check or a retry SHALL ask the core banking service first, with the
booking's terms and key. It SHALL ask the disbursement service only when
the core has answered and its answer agrees with the booking, with the same
key, for the booking's principal and the account the core returned. When
the core does not answer, or its answer does not agree, the disbursement
service SHALL NOT be asked.

#### Scenario: The disbursement service is not asked when the core does not answer
- **GIVEN** Maria Santos's booking awaiting its check, with the simulated core banking service and the simulated disbursement service each set to be unavailable for its next call
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED` and the booking says core banking did not answer
- **AND** the disbursement service is still set to be unavailable for its next call, because it was not asked, and no funds were released

#### Scenario: The funds are requested for the account the core returned
- **GIVEN** Maria Santos's booking awaiting its check
- **WHEN** Ella Reyes checks the booking
- **THEN** the simulated disbursement service holds one release, of 15000000 centavos, under the booking's key, for the account reference the core returned

### Requirement: Nobody checks their own booking
The user who submitted a booking SHALL NOT check it, even with a role that
may check. The system SHALL compare user ids, refuse with status 403 and
the problem type `/problems/maker-checker` before any service is asked, and
change nothing. The database SHALL refuse a booking whose maker and checker
are the same user.

#### Scenario: The maker of a booking cannot check it
- **GIVEN** Maria Santos's application, submitted for booking, where the recorded maker of the booking is Ella Reyes
- **WHEN** Ella Reyes checks it
- **THEN** the request is refused with status 403 and the problem type `/problems/maker-checker`
- **AND** the application is still `BOOKING_PENDING_CHECK`, its history has no new entry, and the core has opened no account

#### Scenario: A booking made by one user is checked by another
- **GIVEN** Maria Santos's application, submitted for booking by Marco Bautista
- **WHEN** Ella Reyes checks it
- **THEN** the application is `BOOKED`, with Marco Bautista as the booking's maker and Ella Reyes as its checker

#### Scenario: The database refuses a booking checked by its maker
- **GIVEN** a booking made by Marco Bautista and awaiting its check
- **WHEN** a change is made directly on the stored data to record Marco Bautista as its checker, with a time, so that nothing else about the row is wrong
- **THEN** the database refuses the change, by its rule that a booking's maker does not check it

### Requirement: Interest and instalments are exact
The loan account's interest SHALL be the principal times the monthly rate in
basis points times the tenor, divided by 10000, rounded half up to the
centavo. Each instalment's principal part and interest part SHALL be the
principal and the interest divided by the tenor, rounded down; the last
instalment SHALL take what remains of each. Every amount SHALL be a whole
number of centavos (ADR-001).

#### Scenario: ₱150,000.00 over 24 months at 1.20% a month
- **GIVEN** a principal of 15000000 centavos, 24 months and 120 basis points a month
- **WHEN** the schedule is calculated
- **THEN** the interest is 4320000 centavos, and every one of the 24 instalments is 805000 centavos: 625000 of principal and 180000 of interest

#### Scenario: ₱120,000.00 over 36 months at 1.60% a month
- **GIVEN** a principal of 12000000 centavos, 36 months and 160 basis points a month
- **WHEN** the schedule is calculated
- **THEN** the interest is 6912000 centavos
- **AND** each of the first 35 instalments is 525333 centavos (333333 of principal, 192000 of interest), and the last is 525345 (333345 of principal, 192000 of interest)

#### Scenario: An amount that divides into neither part evenly
- **GIVEN** a principal of 2000200 centavos, 7 months and 120 basis points a month
- **WHEN** the schedule is calculated
- **THEN** the interest is 168017 centavos, rounded up from 168016.8
- **AND** each of the first 6 instalments is 309744 centavos (285742 of principal, 24002 of interest), and the last is 309753 (285748 of principal, 24005 of interest)

#### Scenario: Exactly half a centavo rounds up
- **GIVEN** a principal of 25 centavos over 5 months at 120 basis points, and a principal of 5 centavos over 10 months at 100 basis points
- **WHEN** the interest of each is calculated
- **THEN** the first is 2 centavos, from 1.5, and the second is 1 centavo, from 0.5

#### Scenario: A rate of zero gives no interest
- **GIVEN** a principal of 1200000 centavos over 12 months at 0 basis points
- **WHEN** the schedule is calculated
- **THEN** the interest is 0, and each of the 12 instalments is 100000 centavos, all of it principal

#### Scenario: Every schedule reconciles
- **GIVEN** every combination of the amounts ₱20,000.00, ₱20,002.00, ₱99,999.99, ₱120,000.00, ₱150,000.00, ₱333,333.33 and ₱500,000.00, the tenors 6, 7, 12, 24, 35 and 36 months, and the rates 120, 140 and 160 basis points
- **WHEN** each schedule is calculated
- **THEN** it has as many instalments as months, the principal parts add up to the principal, the interest parts add up to the interest, and the instalments add up to the principal plus the interest, to the centavo
- **AND** no part is negative, and every amount is a whole number of centavos

### Requirement: Instalments fall due monthly from the day the account was opened
The n-th instalment SHALL fall due n months after the day the core opened
the account, on that day of the month, or on the month's last day when the
month is shorter. That day SHALL be the calendar date in the Philippines of
the call that opened the account. A retry SHALL keep the dates of an
account already opened.

#### Scenario: A loan booked on the first of a month
- **GIVEN** a loan of 24 months booked on 1 December 2026
- **WHEN** the schedule is calculated
- **THEN** the first instalment is due on 2027-01-01 and the last on 2028-12-01

#### Scenario: A loan booked on the 31st
- **GIVEN** a loan of 6 months booked on 31 January 2027
- **WHEN** the schedule is calculated
- **THEN** the instalments are due on 2027-02-28, 2027-03-31, 2027-04-30, 2027-05-31, 2027-06-30 and 2027-07-31

#### Scenario: A schedule that crosses a leap February
- **GIVEN** a loan of 14 months opened on 30 December 2026, and a loan of 12 months opened on 29 February 2028
- **WHEN** each schedule is calculated
- **THEN** the first loan's second instalment is due on 2027-02-28, its third on 2027-03-30 and its fourteenth on 2028-02-29
- **AND** the second loan's first instalment is due on 2028-03-29 and its last on 2029-02-28

#### Scenario: A booking just after midnight in the Philippines
- **GIVEN** a booking checked at 16:30 UTC on 30 November 2026, which is 00:30 on 1 December in the Philippines
- **WHEN** the loan is booked
- **THEN** the account was opened on 2026-12-01 and the first instalment is due on 2027-01-01

#### Scenario: A retry on a later day keeps the dates of the account already opened
- **GIVEN** Maria Santos's booking, checked on 1 December 2026 when core banking timed out after opening the account
- **WHEN** Ella Reyes retries it on 2 December 2026
- **THEN** the loan is booked with the account opened on 2026-12-01, and its first instalment is due on 2027-01-01

#### Scenario: A retry on a later day opens the account that day when none was opened
- **GIVEN** Maria Santos's booking, checked on 1 December 2026 when core banking was unavailable
- **WHEN** Ella Reyes retries it on 2 December 2026
- **THEN** the loan is booked with the account opened on 2026-12-02, and its first instalment is due on 2027-01-02

### Requirement: Lending stores what the core returned
The schedule SHALL be calculated by the core banking service and by nothing
in the lending modules. Lending SHALL store the core's account reference and
a copy of the account and of every instalment exactly as the core returned
them, and the disbursement as the disbursement service returned it. It
SHALL NOT change or remove those records afterwards, and the database SHALL
refuse it.

#### Scenario: The stored loan equals the core's own record
- **GIVEN** Joel Reyes's application, booked at ₱120,000.00 over 36 months
- **WHEN** the stored loan account and schedule are compared with the account the simulated core holds under the same reference
- **THEN** the principal, the tenor, the rate, the interest, the amount to repay, the opening date and every instalment's number, due date, principal part and interest part are equal

#### Scenario: A booked loan's records cannot be changed, removed or emptied
- **GIVEN** Maria Santos's booked application
- **WHEN** a change to the loan account's principal, to an instalment's amount and to the disbursement's amount, the removal of each, and the removal of every loan account, instalment and disbursement at once are each made directly on the stored data
- **THEN** the database refuses each, and the application read afterwards shows the same account, schedule and disbursement

### Requirement: A booking keeps its key, its terms and its maker
A booking's idempotency key, amount, tenor, monthly rate and maker SHALL NOT
change once it is submitted. A booking SHALL NOT be removed, its check SHALL
be recorded once, its count of attempts SHALL NOT go down, and a failure it
records SHALL NOT be cleared. The database SHALL refuse each of these, so
that every attempt carries the same key and the same terms.

#### Scenario: A booking's key, terms and maker cannot be changed
- **GIVEN** Maria Santos's booking, made by Marco Bautista, checked by Ella Reyes and failed
- **WHEN** a change to its idempotency key, to its amount, to its maker (to Rina Aquino), to its checker (to Rina Aquino) and to a lower count of attempts, the clearing of its failure, its removal, and the removal of every booking at once are each made directly on the stored data
- **THEN** the database refuses each, and a retry then books the loan under the key the booking had

### Requirement: A booked loan says where it came from
The loan account and the disbursement SHALL each carry, as stored and as
returned, the name of the provider that produced them and that its mode is
simulated. A booking's latest failure SHALL carry the mode of the service
that failed. The history entry for a loan booked, and for a booking failed,
SHALL be marked simulated.

#### Scenario: The loan account and the disbursement are labelled
- **GIVEN** Maria Santos's booked application
- **WHEN** it is read, and the stored loan account and disbursement are read
- **THEN** the loan account names the provider `simulated-core-banking` and the disbursement names `simulated-disbursement`, each with the mode `simulated`, in the response and in the stored records

#### Scenario: A failure is labelled
- **GIVEN** Maria Santos's booking, failed because core banking was unavailable
- **WHEN** it is read, and the stored booking is read
- **THEN** its latest failure names core banking, says it did not answer, and carries the mode `simulated`, in the response and in the stored record

### Requirement: Lending stores only an answer that agrees with the booking
The system SHALL check the core's answer against the booking: the same
principal, tenor and rate; a total to repay of the principal plus the
interest; as many instalments as months, numbered from 1 in order; each due
on a calendar date after the one before, the first after the opening date;
each the sum of its two parts; parts adding up to the principal and to the
interest; every amount whole centavos, none negative. An answer that does
not agree SHALL NOT be stored: the booking fails.

#### Scenario: An answer that does not add up is not stored
- **GIVEN** Maria Santos's application, submitted for booking, and a core banking service whose schedule has principal parts adding up to one centavo less than the principal
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED`, the booking says core banking's answer did not agree with the booking, and lending holds no loan account, schedule or disbursement
- **AND** no funds were released: the disbursement service was not asked

#### Scenario: An answer for other terms is not stored
- **GIVEN** Maria Santos's application, submitted for booking at 15000000 centavos, and a core banking service that answers with an account of 15000001 centavos
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED`, lending holds no loan account, and no funds were released

#### Scenario: Each way an answer can fail to agree
- **GIVEN** a booking of 15000000 centavos over 24 months at 120 basis points, and the answer the simulated core gives for it
- **WHEN** that answer is checked as it is, and then with each of these changed in turn: the principal, the tenor, the rate, the total to repay, one instalment removed, two instalments' numbers exchanged, one due date made equal to the one before, one due date made 2027-02-30, the first due date made the opening date, one instalment's amount, one principal part, one interest part, one part made negative, one amount made a fraction, one amount made too large to be held exactly
- **THEN** the answer as it is agrees, and every changed answer does not

### Requirement: Lending stores only a disbursement that agrees with the booking
Before storing a loan, the system SHALL check the disbursement service's
answer: the amount released SHALL be the booking's principal, and the
account it names SHALL be the one the core returned. An answer that does
not agree SHALL NOT be stored: the booking fails, saying so.

#### Scenario: A disbursement answer for another amount is not stored
- **GIVEN** Maria Santos's application, submitted for booking at 15000000 centavos, and a disbursement service that answers with a release of 14999999 centavos
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED`, the booking says the disbursement service's answer did not agree with the booking, and lending holds no loan account and no disbursement

#### Scenario: A disbursement answer for another account is not stored
- **GIVEN** Maria Santos's application, submitted for booking, and a disbursement service that answers with a release of the right amount for an account reference the core did not return
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED`, the booking says the disbursement service's answer did not agree with the booking, and lending holds no loan account and no disbursement

### Requirement: An answer that is not well formed does not agree
A provider's answer that is not well formed SHALL count as one that does
not agree with the booking, and SHALL NOT fail the request: not an account
or a release; a schedule holding what is not an instalment; a reference or
a provider's name that is not 1 to 100 printable ASCII characters; a
release time that is not an ISO 8601 instant ending in Z or +00:00; a mode
that does not exist. The failure stored SHALL carry a mode that exists.
Lending SHALL keep a release time to the millisecond.

#### Scenario: A core answer that is not well formed fails the booking, not the request
- **GIVEN** Maria Santos's application, submitted for booking, and a core banking service that answers, in turn, with nothing at all, with text where an account belongs, with a schedule whose first entry is not an instalment, with a mode that does not exist, with an opening date in the year 0000, and with an account reference that holds the character NUL
- **WHEN** Ella Reyes checks the booking, each time
- **THEN** the request is answered with status 200 and the application, which is `BOOKING_FAILED`, and the booking says core banking's answer did not agree with the booking, with the mode `simulated`
- **AND** lending holds no loan account, and no funds were released: the disbursement service was not asked

#### Scenario: A disbursement answer that is not well formed fails the booking, not the request
- **GIVEN** Maria Santos's application, submitted for booking, and a disbursement service that answers, in turn, with nothing at all, with a mode that does not exist, with a reference that holds the character NUL, with a provider's name that holds it, and with the words foo 1 where its time belongs
- **WHEN** Ella Reyes checks the booking, each time
- **THEN** the request is answered with status 200 and the application, which is `BOOKING_FAILED`, and the booking says the disbursement service's answer did not agree with the booking, with the mode `simulated`
- **AND** lending holds no loan account and no disbursement

#### Scenario: Each way an answer can be badly formed
- **GIVEN** a booking of 15000000 centavos over 24 months at 120 basis points, the account the simulated core gives for it, and the release the simulated disbursement service gives
- **WHEN** each is checked with these in turn: nothing, null, text, a number or a list in place of the answer; one instalment replaced by nothing, null, text, a number or a list, or its place in the schedule left empty; a schedule of 4294967295 places, all empty; a reference or a provider's name that is empty, not text, 101 characters long, or holds the character NUL; a reference that holds a line break or a letter outside ASCII; a release time of foo 1, of the number 123, on 30 February, in another zone, with no zone, in the year 0000, or with a fraction of ten digits
- **THEN** every one of them does not agree, and no check throws
- **AND** a reference and a provider's name of exactly 100 characters agree, and so does a release time written with Z or with +00:00

#### Scenario: A release time in UTC's other notation is kept to the millisecond
- **GIVEN** Maria Santos's application, submitted for booking, and a disbursement service that answers with the release time 2026-12-01T02:00:00.123456+00:00
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKED`, and the release time of its disbursement is 2026-12-01T02:00:00.123Z

### Requirement: The records of a booked loan agree
For a booked application, the approved amount and tenor, the loan account's
principal and tenor, the total of the schedule's principal parts and the
amount disbursed SHALL agree, the account's rate SHALL be the approved
rate, and there SHALL be exactly one loan account and one disbursement. An
application that is not booked SHALL have neither.

#### Scenario: Joel Reyes's booked loan agrees with itself
- **GIVEN** Joel Reyes's application, approved at ₱120,000.00 over 36 months and booked
- **WHEN** its records are read
- **THEN** the approved amount, the account's principal, the total of the 36 principal parts and the amount disbursed are all 12000000 centavos, and the approved tenor and the account's tenor are both 36
- **AND** the instalments add up to 18912000 centavos, the principal plus the interest of 6912000
- **AND** the approved rate and the account's rate are both 160 basis points, the rate of grade C, the grade of its decision record
- **AND** there is one loan account and one disbursement for it

#### Scenario: Maria Santos's booked loan agrees with her decision record
- **GIVEN** Maria Santos's application, approved automatically and booked
- **WHEN** its decision record and its loan account are read
- **THEN** the account's principal and tenor are the terms the decision record recommended, 15000000 centavos over 24 months, and its rate is the 120 basis points the record priced grade A at

#### Scenario: Nothing is stored before a loan is booked
- **GIVEN** an application approved and not submitted for booking, one awaiting its booking check, and one whose booking failed
- **WHEN** each is read
- **THEN** none has a loan account, a schedule or a disbursement

### Requirement: A loan is never booked twice
One application SHALL have at most one booking, one loan account and one
disbursement, each kept so by a unique constraint in the database and not
only by a check in code. Requests arriving together, and requests repeated,
SHALL NOT create a second of any of them, in lending or at either service.

#### Scenario: Four checks at the same moment
- **GIVEN** Maria Santos's application, submitted for booking by Marco Bautista
- **WHEN** Ella Reyes sends four requests to check it together
- **THEN** exactly one succeeds and the others are refused with status 409 and the problem type `/problems/wrong-state`
- **AND** lending holds one loan account and one disbursement for it, the simulated core holds one account, and the simulated disbursement service has released the funds once

#### Scenario: The database refuses a duplicate
- **GIVEN** Maria Santos's booked application
- **WHEN** a second booking, a second loan account and a second disbursement for it are each inserted directly into the stored data, and a disbursement with the same idempotency key for another application
- **THEN** the database refuses each

### Requirement: A result is stored only while the application still awaits it
A check or a retry SHALL store its result only if, when it comes to store
it, the application still has the status the act needs. Otherwise it SHALL
be refused with status 409 and the problem type `/problems/wrong-state` and
store nothing, though it may by then have asked the services with the
booking's key. A booking left failed in this way SHALL be completed by a
retry, under the account already opened.

#### Scenario: A check that succeeds after another has failed is refused, and a retry completes the booking
- **GIVEN** Maria Santos's booking awaiting its check, and a core banking service that keeps the first request it receives waiting and fails the second at once
- **WHEN** Ella Reyes sends a check, sends a second while the core keeps the first waiting, and the core then opens the account for the first
- **THEN** the second check is answered with the application, which is `BOOKING_FAILED`
- **AND** the first, which opened the account and had the funds released, is refused with status 409 and the problem type `/problems/wrong-state`: the application is still `BOOKING_FAILED` with one attempt, lending holds no loan account, the simulated core holds one account and the funds were released once
- **AND** a retry then books the loan under that account, with the funds still released once

#### Scenario: A retry that succeeds after another has failed books the loan
- **GIVEN** Maria Santos's booking, failed on its check, and a core banking service that keeps the next request it receives waiting and fails the one after at once
- **WHEN** Ella Reyes sends a retry, sends a second while the core keeps the first waiting, and the core then opens the account for the first
- **THEN** the second retry is answered with the application, still `BOOKING_FAILED`, with two attempts
- **AND** the first is answered with the application, which is `BOOKED`, with three attempts, one loan account and one disbursement

### Requirement: A booking that cannot be completed fails safely
When the core banking service or the disbursement service does not answer,
the system SHALL NOT store a loan account, a schedule or a disbursement: the
application becomes `BOOKING_FAILED`, the booking records the check, the
number of attempts whose result was stored and which service did not
answer, and the failure is answered with the application, not as an error.

#### Scenario: The core is unavailable
- **GIVEN** Maria Santos's application, submitted for booking, and the simulated core banking service set to be unavailable for its next call
- **WHEN** Ella Reyes checks the booking
- **THEN** the request is answered with status 200 and the application, which is `BOOKING_FAILED`; the booking names Ella Reyes as its checker, counts one attempt and says core banking did not answer
- **AND** there is no loan account, schedule or disbursement, the simulated core holds no account, and no funds were released

#### Scenario: The disbursement service is unavailable
- **GIVEN** Maria Santos's application, submitted for booking, and the simulated disbursement service set to be unavailable for its next call
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED` and the booking says the disbursement service did not answer
- **AND** the simulated core holds one account for the booking, lending holds no loan account, and no funds were released

#### Scenario: An unexpected error from a service fails the booking safely
- **GIVEN** Maria Santos's application, submitted for booking, and a core banking service that raises an error it should never raise
- **WHEN** Ella Reyes checks the booking
- **THEN** the application is `BOOKING_FAILED`, the booking says core banking did not answer, and the request is answered with the application

#### Scenario: A service that fails does not undo the check
- **GIVEN** Maria Santos's booking, failed on its check because core banking was unavailable
- **WHEN** the application is read
- **THEN** the booking still names Ella Reyes as its checker, with the time she checked it

### Requirement: A failed booking is retried with the same key
A loan operations user or supervisor SHALL be able to retry a booking that
failed. The retry SHALL use the booking's own idempotency key at both
services, so that an account already opened is returned and not opened
again, and funds already released are not released again. It does not ask
for the check again. Any other booking SHALL be refused with status 409. A
booking SHALL keep its latest failure after a retry succeeds.

#### Scenario: A retry after an outage books the loan
- **GIVEN** Maria Santos's booking, failed because core banking was unavailable
- **WHEN** Ella Reyes retries it
- **THEN** the request is answered with status 200 and the application, which is `BOOKED` with one loan account, 24 instalments and one disbursement, and the booking counts two attempts
- **AND** the booking still carries its latest failure, at core banking, with the time of the failed check

#### Scenario: The core timed out after opening the account
- **GIVEN** Maria Santos's application, submitted for booking, and the simulated core banking service set to time out on its next call, which opens the account and then does not answer
- **WHEN** Ella Reyes checks the booking, and then retries it
- **THEN** after the check the application is `BOOKING_FAILED`, lending holds no loan account, and the simulated core holds one account for the booking
- **AND** after the retry the application is `BOOKED` with that same account reference, the simulated core still holds one account, and the funds were released once

#### Scenario: The disbursement timed out after releasing the funds
- **GIVEN** Maria Santos's application, submitted for booking, and the simulated disbursement service set to time out on its next call, which releases the funds and then does not answer
- **WHEN** Ella Reyes checks the booking, and then retries it
- **THEN** after the check the application is `BOOKING_FAILED` and the funds were released once
- **AND** after the retry the application is `BOOKED`, its disbursement carries the reference and the time of that first release, and the funds were still released once

#### Scenario: A retry that fails again can be retried again
- **GIVEN** Maria Santos's booking, failed because core banking was unavailable, and core banking set to be unavailable again
- **WHEN** Ella Reyes retries it, and then retries it once more
- **THEN** after the first retry the application is still `BOOKING_FAILED` with two attempts, and after the second it is `BOOKED`

#### Scenario: A retry that fails at the other service
- **GIVEN** Maria Santos's booking, failed because core banking was unavailable, and the disbursement service now set to be unavailable for its next call
- **WHEN** Ella Reyes retries it, and then retries it once more
- **THEN** after the first retry the application is still `BOOKING_FAILED`, the booking says the disbursement service did not answer, and the simulated core holds one account
- **AND** after the second it is `BOOKED` under that account, with the funds released once

#### Scenario: The maker may retry, and the check stands
- **GIVEN** Maria Santos's booking, made by Marco Bautista, checked by Ella Reyes, and failed
- **WHEN** Marco Bautista retries it
- **THEN** the application is `BOOKED`, and the booking's checker is still Ella Reyes

#### Scenario: Only a failed booking can be retried
- **GIVEN** a booking awaiting its check, and a booked application
- **WHEN** Ella Reyes retries each
- **THEN** each request is refused with status 409 and the problem type `/problems/wrong-state`

#### Scenario: Four retries at the same moment
- **GIVEN** Maria Santos's booking, failed because core banking was unavailable
- **WHEN** four requests to retry it arrive together
- **THEN** exactly one succeeds, the others are refused with status 409, and there is one loan account and one disbursement, in lending and at each service

### Requirement: A booking act needs an application that can be booked
Before any service is asked, submitting, checking and retrying SHALL be
refused, in this order: a role that may not take the act, with status 403;
a request that is not well formed or carries any field, 400; an application
that does not exist or is not yet approved, 404; a status that does not
allow the act, 409; a check by the booking's maker, 403. An act refused at
this point SHALL change nothing and ask no service. The later refusal, when
a result is to be stored, is a requirement of its own.

#### Scenario: An unknown or malformed application id for a booking act
- **GIVEN** Marco Bautista and Ella Reyes are each signed in
- **WHEN** Marco Bautista submits and retries, and Ella Reyes checks, an application id that does not exist, and then the id `not-an-id`
- **THEN** each request with the unknown id is refused with status 404 and the problem type `/problems/not-found`
- **AND** each with `not-an-id` is refused with status 400 and the problem type `/problems/validation-failed`

#### Scenario: A check or a retry that carries anything
- **GIVEN** Maria Santos's booking awaiting its check
- **WHEN** Ella Reyes checks it with a request that carries an amount, and retries it with a request that carries a note
- **THEN** each is refused with status 400 and the problem type `/problems/validation-failed`, and the application is still `BOOKING_PENDING_CHECK`

#### Scenario: An application not yet approved cannot be booked
- **GIVEN** Joel Reyes's referred application, and the same application once recommended
- **WHEN** Marco Bautista submits each for booking and retries each, and Ella Reyes checks each
- **THEN** every request is refused with status 404 and the problem type `/problems/not-found`, and nothing changes

#### Scenario: The status decides what can be done
- **GIVEN** Maria Santos's application approved, then awaiting its booking check, then failed (core banking having been made unavailable for the check), then booked
- **WHEN** at each step Marco Bautista submits it and retries it, and Ella Reyes checks it, the request the step allows being sent last
- **THEN** approved allows the submission only; awaiting the check allows the check only; failed allows the retry only; booked allows none
- **AND** every other request is refused with status 409 and the problem type `/problems/wrong-state`, and asks no service: the simulated core holds no account until the retry books the loan, and one from then on

#### Scenario: The role is refused before the application is looked at
- **GIVEN** Rina Aquino, Marco Bautista and Ella Reyes are each signed in
- **WHEN** Rina Aquino submits for booking an application id that does not exist and the id `not-an-id`, Ella Reyes submits for booking an id that does not exist, and Marco Bautista checks an id that does not exist
- **THEN** each request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: The status is checked before the maker
- **GIVEN** Maria Santos's booking, made by Marco Bautista and failed on Ella Reyes's check, whose stored maker and checker are then exchanged, so that its recorded maker is Ella Reyes and its recorded checker Marco Bautista
- **WHEN** Ella Reyes checks it
- **THEN** the request is refused with status 409 and the problem type `/problems/wrong-state`, not as her own booking

### Requirement: Booking is by role
Submitting a booking SHALL be allowed to loan operations users only,
checking one to loan operations supervisors only, and retrying one and
reading the bookings list to both. The system SHALL refuse every other role
with status 403 and the problem type `/problems/not-permitted`, and any
caller without a session with status 401, and a refused request SHALL change
nothing.

#### Scenario: An approver cannot book
- **GIVEN** Joel Reyes's application, approved by Rina Aquino
- **WHEN** Rina Aquino submits it for booking, and later checks and retries its booking, and reads the bookings list
- **THEN** each request is refused with status 403 and the problem type `/problems/not-permitted`, and no booking is made

#### Scenario: A loan officer cannot book
- **GIVEN** Maria Santos's automatically approved application
- **WHEN** Paolo Tan submits it for booking, checks it, retries it, and reads the bookings list
- **THEN** each request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A loan operations user cannot check, and a supervisor cannot submit
- **GIVEN** Maria Santos's automatically approved application, and Joel Reyes's booking awaiting its check
- **WHEN** Ella Reyes submits Maria Santos's for booking, and Marco Bautista checks Joel Reyes's
- **THEN** each request is refused with status 403 and the problem type `/problems/not-permitted`

#### Scenario: A caller without a session cannot book
- **GIVEN** no session
- **WHEN** each of the booking routes is called
- **THEN** each request is refused with status 401 and the problem type `/problems/not-signed-in`

### Requirement: Loan operations see applications from approval onwards
A loan operations user or supervisor SHALL be able to open an application
that is approved, or further along towards being booked, whole: its
applicant, decision, recommendation, approved terms, booking, loan account,
schedule, disbursement and history. Any other application SHALL be answered
to them as not found.

#### Scenario: Loan operations open an approved application
- **GIVEN** Maria Santos's automatically approved application
- **WHEN** Marco Bautista opens it
- **THEN** he receives the applicant, the decision with score 742 and grade A, the approved terms of 15000000 centavos over 24 months at 120 basis points, and the history

#### Scenario: Loan operations see the recommendation that was approved
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan at ₱120,000.00 over 36 months and approved by Rina Aquino
- **WHEN** Ella Reyes opens it
- **THEN** she receives the recommendation, made by Paolo Tan and approved by Rina Aquino, and the approved terms of 12000000 centavos over 36 months at 160 basis points

#### Scenario: Loan operations cannot open what is not approved
- **GIVEN** a draft, Joel Reyes's referred application, the same application once recommended, and Ramon Cruz's declined application
- **WHEN** Marco Bautista and Ella Reyes each open each, and Marco Bautista submits each for booking
- **THEN** every request is refused with status 404 and the problem type `/problems/not-found`

### Requirement: The bookings list
The bookings list SHALL show loan operations every application that is
approved or further along towards being booked, with its applicant, status,
approved terms, booking and time of last change. The one changed most
recently SHALL come first, and of two changed at the same moment the one
with the higher reference. Every booking act SHALL count as a change, a
failed check or retry included.

#### Scenario: The bookings list
- **GIVEN** Maria Santos's application approved automatically, Joel Reyes's approved by Rina Aquino and submitted for booking at a later time, and Nico Villareal's still referred
- **WHEN** Marco Bautista and Ella Reyes each read the bookings list
- **THEN** each sees Joel Reyes's and then Maria Santos's, with their statuses and approved terms, and not Nico Villareal's
- **AND** Joel Reyes's entry carries its booking, made by Marco Bautista, and Maria Santos's carries none

#### Scenario: A failed check moves an application to the top of the list
- **GIVEN** Joel Reyes's booking awaiting its check, and Maria Santos's application approved at a later time, so that Maria Santos's is first in the list
- **WHEN** Ella Reyes, later still, checks Joel Reyes's booking while core banking is unavailable, and reads the list
- **THEN** Joel Reyes's, now `BOOKING_FAILED`, comes first

#### Scenario: Two applications changed at the same moment
- **GIVEN** two applications for Maria Santos, approved automatically at the same moment
- **WHEN** Marco Bautista reads the bookings list
- **THEN** the one with the higher reference comes first

#### Scenario: An empty bookings list
- **GIVEN** no application is approved
- **WHEN** Marco Bautista reads the bookings list
- **THEN** he receives an empty list

### Requirement: A booked loan is shown to whoever may open the application
A loan officer, and an approver who may open an application, SHALL be shown
its booking, loan account, schedule and disbursement as loan operations are,
and SHALL be offered no booking action.

#### Scenario: A loan officer and an approver see the loan on an application they may open
- **GIVEN** Joel Reyes's application, recommended by Paolo Tan, approved by Rina Aquino and booked, and Maria Santos's application, approved automatically and booked
- **WHEN** Paolo Tan opens each, and Rina Aquino opens each
- **THEN** Paolo Tan sees each as `BOOKED`, with its loan account, its instalments and its disbursement, and so does Rina Aquino for Joel Reyes's
- **AND** Rina Aquino is refused Maria Santos's with status 404, since it never had a recommendation

### Requirement: The application states what the caller may do about booking
An application returned to a signed-in user SHALL state the booking actions
that user may take on it now, among submit, check and retry. It SHALL say
that checking is blocked as the caller's own booking only to a user whose
role may check, and only while the booking awaits its check. What it states
SHALL be what the system would allow.

#### Scenario: What each loan operations user may do, step by step
- **GIVEN** Maria Santos's application as it goes from approved, to awaiting its booking check, to failed, to booked
- **WHEN** Marco Bautista and Ella Reyes each open it at each step
- **THEN** approved offers Marco Bautista `SUBMIT` and Ella Reyes nothing; awaiting the check offers Ella Reyes `CHECK` and Marco Bautista, its maker, nothing and nothing blocked; failed offers each `RETRY`; booked offers neither anything

#### Scenario: The maker of the booking
- **GIVEN** a booking awaiting its check, where the recorded maker is Ella Reyes, and a failed booking whose stored maker and checker were exchanged, so that its recorded maker is Ella Reyes
- **WHEN** Ella Reyes opens each application
- **THEN** the first offers nothing, blocked as her own booking
- **AND** the second offers her `RETRY`, with nothing blocked

#### Scenario: Other roles are offered nothing
- **GIVEN** Joel Reyes's application, approved by Rina Aquino
- **WHEN** Paolo Tan and Rina Aquino each open it
- **THEN** neither is offered a booking action

### Requirement: Booking records carry the tenant identifier
Every booking, loan account, instalment and disbursement SHALL be stored
with the identifier of the bank it belongs to, as every other lending
record is.

#### Scenario: Stored booking records name their tenant
- **GIVEN** Maria Santos's booked application
- **WHEN** its stored booking, loan account, instalments and disbursement are inspected
- **THEN** each carries the tenant identifier `whitebank`

### Requirement: Console bookings
The console SHALL give loan operations a Bookings list, and on the
application page the approved terms, the booking and only the actions the
API allows them. Each action SHALL lead to a page that names the applicant
and the terms, states what the action does, and has the one button that
does it. A refusal SHALL be explained on the application page, as the API
states it. A role the API refuses SHALL be told so and shown no data.

#### Scenario: Booking in the console
- **GIVEN** Maria Santos's automatically approved application, and Marco Bautista and Ella Reyes each signed in to the console
- **WHEN** Marco Bautista opens Bookings, opens the application, chooses Submit for booking and confirms, and Ella Reyes then opens it, chooses Check and book and confirms
- **THEN** after Marco Bautista confirms, the page shows "Awaiting booking check"
- **AND** after Ella Reyes confirms, it shows "Booked", the core account reference, interest of ₱43,200.00, 24 instalments of ₱8,050.00, a disbursement of ₱150,000.00, and the word "Simulated"

#### Scenario: The Bookings list in the console
- **GIVEN** Maria Santos's automatically approved application, and Marco Bautista signed in to the console
- **WHEN** he opens Bookings
- **THEN** the list shows the application's reference, Maria Santos, ₱150,000.00 over 24 months and "Approved automatically", with a link to the application

#### Scenario: An empty Bookings list in the console
- **GIVEN** no application is approved, and Marco Bautista signed in to the console
- **WHEN** he opens Bookings
- **THEN** the page says there is nothing to book yet, and shows no list

#### Scenario: A confirmation states what it will do
- **GIVEN** Maria Santos's automatically approved application, as Marco Bautista, and her booking awaiting its check, as Ella Reyes
- **WHEN** Marco Bautista chooses Submit for booking, and Ella Reyes chooses Check and book
- **THEN** each page names Maria Santos, ₱150,000.00, 24 months and 1.20% a month, and has one button
- **AND** Ella Reyes's page says that confirming opens the loan account and releases the funds, and that it cannot be undone

#### Scenario: A booking page that is not offered
- **GIVEN** Maria Santos's booking awaiting its check
- **WHEN** Marco Bautista opens the Check and book page by its address, and Ella Reyes the Submit for booking page
- **THEN** each is shown the application page instead, and nothing is done

#### Scenario: The maker is told why checking is not offered
- **GIVEN** a booking awaiting its check, where the recorded maker is Ella Reyes, open in the console as Ella Reyes
- **WHEN** the application page is drawn
- **THEN** it says she submitted this booking and someone else has to check it, and offers no Check

#### Scenario: A loan operations user is told what a booking is waiting for
- **GIVEN** Maria Santos's approved application open as Ella Reyes, and Joel Reyes's booking awaiting its check open as Marco Bautista
- **WHEN** each application page is drawn
- **THEN** Ella Reyes's says it is waiting for a loan operations user to submit it for booking
- **AND** Marco Bautista's says it is waiting for a loan operations supervisor to check it, and neither offers an action

#### Scenario: A refused booking act is explained
- **GIVEN** the Check and book page for Maria Santos's booking, kept open by Ella Reyes since before the loan was booked
- **WHEN** she confirms
- **THEN** she is shown the application as it now is, and told the action could not be taken because the application has changed

#### Scenario: A booking act refused for too many requests
- **GIVEN** the Check and book page for Maria Santos's booking, open as Ella Reyes, and an API that refuses the act with status 429
- **WHEN** she confirms
- **THEN** she is shown the application page and told that the action was not taken because too many requests were made in a short time, and to wait a minute and try again
- **AND** she is not told that the application has changed

#### Scenario: Each loan operations role is offered Bookings
- **GIVEN** Marco Bautista and Ella Reyes are each signed in to the console
- **WHEN** each opens the start page, and Paolo Tan opens Bookings by its address
- **THEN** Marco Bautista and Ella Reyes are each offered Bookings, and neither Applications nor Approvals
- **AND** Paolo Tan is told his role cannot see bookings, and no application is shown

### Requirement: Console booked loan and failed booking
A booked application SHALL show the loan account, every instalment and the
disbursement, each marked as simulated, and SHALL say when the last
instalment differs and why. A failed booking SHALL say which service failed
and how, marked as simulated: when it did not answer, that retrying is
safe; when its answer did not agree, that retrying is safe but cannot
succeed until the service's answer is corrected. A booked loan that needed
a retry SHALL show that failure as an earlier attempt.

#### Scenario: A failed booking in the console
- **GIVEN** Maria Santos's booking awaiting its check, and a core banking timeout armed on the simulation page
- **WHEN** Ella Reyes checks the booking, and then chooses Retry and confirms
- **THEN** the page first shows "Booking failed", says core banking did not answer and that retrying is safe because the same request is sent again, and carries the word "Simulated"
- **AND** after the retry it shows "Booked", with one loan account and two attempts, and says that an earlier attempt failed because core banking did not answer

#### Scenario: A schedule whose last instalment differs
- **GIVEN** Joel Reyes's application, booked at ₱120,000.00 over 36 months
- **WHEN** Marco Bautista opens it in the console
- **THEN** the page shows all 36 instalments, the first 35 of ₱5,253.33 and the last of ₱5,253.45, interest of ₱69,120.00 and ₱189,120.00 to repay
- **AND** it says the last instalment takes what is left after rounding

#### Scenario: An answer that did not agree in the console
- **GIVEN** a booking failed because core banking's answer did not agree with it, and another failed because the disbursement service's answer did not
- **WHEN** each failure is put into words for the page
- **THEN** the first says core banking's answer did not agree with the booking, that no funds were requested, and that a retry cannot succeed until core banking's answer is corrected
- **AND** the second says the same of the disbursement service, without saying that no funds were requested
- **AND** neither says that the service did not answer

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
