# simulated-services Specification

## Purpose

Stands in for the external services the lending workflow depends on, so the
whole system runs with no real provider: each simulated service answers the
same way every time for each seeded applicant, says that it is simulated,
and can be made to fail on demand.

## Requirements

### Requirement: Simulated credit bureau
The system SHALL provide a simulated credit bureau that returns, for each
seeded applicant, a fixed file: whether it is a full or a thin file, a
bureau score for a full file, the number of trade lines, whether a payment
was missed in the last 12 months, and whether there is an existing default.
For anyone else it SHALL return a thin file with no trade lines.

#### Scenario: The seeded applicants' files
- **GIVEN** the simulated credit bureau
- **WHEN** it is asked about each seeded applicant
- **THEN** Maria Santos has a full file, bureau score 748, 6 trade lines; Joel Reyes a thin file, no bureau score, 1 trade line; Ramon Cruz a full file, 655, 4 trade lines; Nico Villareal a full file, 671, 5 trade lines; Rafael Gomez a full file, 698, 9 trade lines
- **AND** none of them has a missed payment in the last 12 months or an existing default

#### Scenario: The same question gets the same answer
- **GIVEN** the simulated credit bureau
- **WHEN** it is asked about Maria Santos twice
- **THEN** the two answers are identical

#### Scenario: An applicant the bureau does not know
- **GIVEN** an applicant who is not one of the seeded five
- **WHEN** the simulated credit bureau is asked about them
- **THEN** it returns a thin file with no bureau score and no trade lines

### Requirement: Simulated screening service
The system SHALL provide a simulated screening service that returns, for
each seeded applicant, whether their identity is verified and whether there
is a sanctions or watchlist match. Ramon Cruz SHALL have a match. Everyone
else, seeded or not, SHALL have a verified identity and no match.

#### Scenario: The seeded applicants' screening
- **GIVEN** the simulated screening service
- **WHEN** it is asked about each seeded applicant
- **THEN** all five have a verified identity, Ramon Cruz has a sanctions match, and the other four have none

#### Scenario: An applicant the screening service does not know
- **GIVEN** an applicant who is not one of the seeded five
- **WHEN** the simulated screening service is asked about them
- **THEN** it returns a verified identity and no match

### Requirement: Simulated output is labelled
Everything a simulated service returns SHALL name the provider that produced
it and state that its mode is simulated. A decision record made with a
simulated service, the history entry for that decision, and the console's
view of it SHALL each say that it is simulated.

#### Scenario: An answer says where it came from
- **GIVEN** the simulated credit bureau and the simulated screening service
- **WHEN** each answers
- **THEN** the bureau's answer names the provider `simulated-credit-bureau` and the screening service's names `simulated-screening`, each with the mode `simulated`

#### Scenario: A decision carries the label through
- **GIVEN** Maria Santos's application decided on 1 December 2026
- **WHEN** its decision record and its history are read
- **THEN** the record is marked simulated, both stored answers name their simulated provider, and the history entry for the decision is marked simulated

### Requirement: A simulated service can be made to fail once
Any signed-in user SHALL be able to set any of the four simulated services
(credit bureau, screening, core banking, disbursement) to fail on its next
call, as an outage or a timeout, and to set it back. The failure SHALL
apply to exactly one call. A service that does not answer within its
waiting time (3 seconds by default) SHALL be treated as unavailable. For
core banking and disbursement an outage SHALL do nothing, and a timeout
SHALL do the work and then not answer.

#### Scenario: Both services answer normally to begin with
- **GIVEN** a freshly started system, and Marco Bautista (loan operations) is signed in
- **WHEN** he reads the simulation settings
- **THEN** the credit bureau, the screening service, core banking and the disbursement service are each set to answer normally

#### Scenario: Every role can use the settings
- **GIVEN** Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes are each signed in
- **WHEN** each reads the simulation settings, and each sets the credit bureau to be unavailable and back
- **THEN** every request succeeds

#### Scenario: An armed outage is used up by one call
- **GIVEN** Ella Reyes has set the credit bureau to be unavailable for its next call
- **WHEN** Paolo Tan submits Maria Santos's complete draft, and then Joel Reyes's
- **THEN** the first is decided without the credit bureau
- **AND** the second is decided with it, and the settings show the credit bureau answering normally

#### Scenario: A timeout is treated as unavailable
- **GIVEN** the credit bureau is set to time out on its next call
- **WHEN** an application is decided
- **THEN** the decision is made without the credit bureau, within the waiting time and not later

#### Scenario: A failure can be disarmed
- **GIVEN** Rina Aquino has set the screening service to be unavailable for its next call
- **WHEN** she sets it back to answer normally, and Paolo Tan then submits Maria Santos's complete draft
- **THEN** the application is decided with the screening service

#### Scenario: An unknown service or behaviour is refused
- **GIVEN** Paolo Tan is signed in
- **WHEN** he sets a service named `E_SIGNATURE` to fail, and sets the credit bureau to a behaviour named `EXPLODE`
- **THEN** the first is refused with status 404 and the problem type `/problems/not-found`
- **AND** the second with status 400 and the problem type `/problems/validation-failed`

#### Scenario: A caller without a session cannot touch the settings
- **GIVEN** no session
- **WHEN** the simulation settings are read, and the credit bureau is set to fail
- **THEN** each request is refused with status 401 and the problem type `/problems/not-signed-in`

#### Scenario: A core banking outage opens nothing, and a timeout opens the account
- **GIVEN** the simulated core banking service set to be unavailable, and then set to time out
- **WHEN** it is asked to open an account each time, with two different idempotency keys
- **THEN** after the outage it holds no account for the first key
- **AND** after the timeout it holds an account for the second key, although it gave no answer

#### Scenario: A disbursement outage releases nothing, and a timeout releases the funds
- **GIVEN** the simulated disbursement service set to be unavailable, and then set to time out
- **WHEN** it is asked to release funds each time, with two different idempotency keys
- **THEN** after the outage it holds no release for the first key
- **AND** after the timeout it holds a release for the second key, although it gave no answer

#### Scenario: A failure armed at core banking is used up by a call for a key already used
- **GIVEN** an account opened with an idempotency key, and the simulated core banking service then set to be unavailable
- **WHEN** it is asked again with that key, and then once more
- **THEN** the first of the two calls fails as an outage, although the account exists
- **AND** the second returns the account, and the service holds one account for the key

### Requirement: Console simulation controls
The staff console SHALL give every signed-in user a simulation page that
shows each simulated service and how it will answer its next call, and lets
them set an outage or a timeout or set it back. While a failure is armed,
every page of the console shown to a signed-in user SHALL carry a notice
saying so. The page shown in place of one that failed carries none.

#### Scenario: Arming a failure in the console
- **GIVEN** Paolo Tan is signed in to the console
- **WHEN** he opens the simulation page and sets the credit bureau to be unavailable for its next call
- **THEN** the page shows the credit bureau as unavailable for its next call, and every page he opens carries a notice that a simulated failure is armed

#### Scenario: The notice goes when the failure is used
- **GIVEN** a credit bureau outage is armed
- **WHEN** Paolo Tan submits Maria Santos's application and opens the applications list
- **THEN** the notice is no longer shown

#### Scenario: The simulation page shows the four services
- **GIVEN** Ella Reyes is signed in to the console
- **WHEN** she opens the simulation page, and sets core banking to time out on its next call
- **THEN** the page shows the credit bureau, the screening service, core banking and the disbursement service, each with how it will answer its next call
- **AND** it says that a core banking or disbursement timeout does the work and loses the answer, and the notice on every page names core banking

### Requirement: Simulated core banking
The system SHALL provide a simulated core banking service that opens a loan
account for a principal, a tenor, a monthly rate and an opening date, and
returns it with its terms, its opening date, a reference of the form `LN-`
and six digits and its whole repayment schedule, labelled as simulated.

#### Scenario: The core opens an account and returns its schedule
- **GIVEN** the simulated core banking service
- **WHEN** it is asked to open an account of 15000000 centavos over 24 months at 120 basis points, opened on 2026-12-01
- **THEN** it returns an account reference, interest of 4320000 centavos, 19320000 centavos to repay, and 24 instalments of 805000 centavos, the first due on 2027-01-01
- **AND** the answer names the provider `simulated-core-banking` with the mode `simulated`

#### Scenario: Different keys open different accounts
- **GIVEN** the simulated core banking service
- **WHEN** two requests with different idempotency keys are sent
- **THEN** each returns its own account reference, each of the form `LN-` and six digits

### Requirement: The simulated core refuses what it cannot calculate exactly
The simulated core SHALL refuse, with an error and before it stores
anything: a principal or a tenor that is not a whole number above zero; a
rate that is not a whole number of zero or more; a tenor above 600 months;
an opening date that is not a calendar date from 1900 to 2199 written as
year, month and day; and terms whose interest or whose total to repay
would be too large to hold exactly.

#### Scenario: The core refuses terms it cannot open an account for
- **GIVEN** the simulated core banking service
- **WHEN** it is asked to open an account with a tenor of zero, with a principal of zero, with a principal of 1000.5 centavos, with a rate of -1, with a rate of 1.5, with a tenor of 601 months, and with the opening dates 2027-02-30, 1 December 2026 and 2200-01-01
- **AND** with terms too large: 9007199254740991 centavos over 2 months at 120 basis points, whose interest cannot be calculated exactly; 9007199254740991 centavos over 1 month at 1 basis point, whose total to repay cannot be held exactly; and 100000000000000000000 centavos over 12 months at a rate of zero, which is not a number that can be held exactly
- **THEN** each is refused with an error and no account is opened

### Requirement: The simulated core is idempotent
A request to the simulated core with an idempotency key already used SHALL
return the account first opened under that key, with its terms and its
dates, and open no other. This SHALL hold when two requests with the key
arrive together, when a later request carries a later opening date, and
when it carries other terms.

#### Scenario: The same key returns the same account
- **GIVEN** an account opened with an idempotency key
- **WHEN** the same request is sent again with that key
- **THEN** the same account reference and schedule are returned, and the service holds one account for the key

#### Scenario: The same key at the same moment opens one account
- **GIVEN** the simulated core banking service
- **WHEN** four requests with the same idempotency key arrive together
- **THEN** all four return the same account reference, none fails, and the service holds one account for the key

#### Scenario: The same key on a later day returns the account as first opened
- **GIVEN** an account opened on 2026-12-01 with an idempotency key
- **WHEN** the same request is sent again with that key and the opening date 2026-12-02
- **THEN** the account returned was opened on 2026-12-01, with its first instalment due on 2027-01-01

#### Scenario: The same key with other terms returns the account as first opened
- **GIVEN** an account of 15000000 centavos opened with an idempotency key
- **WHEN** a request for 20000000 centavos is sent with that key
- **THEN** the account returned is the one of 15000000 centavos, and the service holds one account for the key

### Requirement: Simulated disbursement
The system SHALL provide a simulated disbursement service that releases an
amount to the borrower of a loan account and returns the amount, the
account, a reference of the form `DSB-` and six digits and the time of the
release, labelled as simulated. It SHALL be idempotent: a request with a
key already used SHALL return the first release and release nothing more,
also when two arrive together.

#### Scenario: The funds are released once per key
- **GIVEN** the simulated disbursement service
- **WHEN** a release of 15000000 centavos for the account LN-000001 is requested twice with the same idempotency key, the second time a day later
- **THEN** both answers carry 15000000 centavos, the account LN-000001, the same disbursement reference, of the form `DSB-` and six digits, and the time of the first release, and the service holds one release for the key
- **AND** the answer names the provider `simulated-disbursement` with the mode `simulated`

#### Scenario: The same key at the same moment releases the funds once
- **GIVEN** the simulated disbursement service
- **WHEN** four requests with the same idempotency key arrive together
- **THEN** all four return the same disbursement reference, none fails, and the service holds one release for the key

### Requirement: The simulated disbursement service refuses a release it cannot make
The simulated disbursement service SHALL refuse, with an error and before
it stores anything, an amount that is not a whole number above zero or is
too large to hold exactly, and a request that names no account.

#### Scenario: The disbursement service refuses a release it cannot make
- **GIVEN** the simulated disbursement service
- **WHEN** it is asked to release an amount of zero, an amount of 1000.5 centavos, an amount of 100000000000000000000 centavos, and an amount for no account
- **THEN** each is refused with an error and nothing is released

### Requirement: The simulated core quotes a loan
The simulated core banking service SHALL quote a loan for a principal, a
tenor and a monthly rate without opening an account: the interest, the
total to repay, the number of instalments, the regular instalment and the
last instalment, by the arithmetic it opens accounts with, labelled as
simulated. It SHALL refuse what it refuses when opening an account. A
quote SHALL use up a failure armed at core banking, as any call does.

#### Scenario: A quote for Maria Santos's loan
- **GIVEN** the simulated core banking service
- **WHEN** it is asked to quote 15000000 centavos over 24 months at 120 basis points
- **THEN** it returns interest of 4320000 centavos, 19320000 centavos to repay, 24 instalments, a regular instalment of 805000 centavos and a last instalment of 805000 centavos
- **AND** the answer names the provider `simulated-core-banking` with the mode `simulated`, and no account is opened

#### Scenario: A quote whose last instalment differs
- **GIVEN** the simulated core banking service
- **WHEN** it is asked to quote 12000000 centavos over 36 months at 160 basis points
- **THEN** it returns interest of 6912000 centavos, 18912000 centavos to repay, 36 instalments, a regular instalment of 525333 centavos and a last instalment of 525345 centavos

#### Scenario: A quote equals the account later opened
- **GIVEN** a quote for 12000000 centavos over 36 months at 160 basis points
- **WHEN** an account is opened on the same terms
- **THEN** the account's interest, total to repay and every instalment's amount are those of the quote

#### Scenario: The core refuses to quote terms it cannot calculate
- **GIVEN** the simulated core banking service
- **WHEN** it is asked to quote a tenor of zero, a principal of 1000.5 centavos, a rate of -1 and a tenor of 601 months
- **THEN** each is refused with an error

#### Scenario: A quote uses up an armed failure
- **GIVEN** core banking set to answer its next call with an outage
- **WHEN** a quote is asked for, and then another
- **THEN** the first gets no answer, and the second is answered

### Requirement: The simulated disbursement service credits the receiving account
When a release names a receiving account, the simulated disbursement
service SHALL credit the amount to that account at the customer profile
service, with the release's key and the description "Loan proceeds",
before it records the release, and SHALL return the account with the
release. It SHALL report itself unavailable when the credit gets no
answer, and SHALL refuse a release to a receiving account that does not exist. A
release that names no receiving account SHALL credit nothing.

#### Scenario: A release credits the account
- **GIVEN** the account `SAV-10004821` with a balance of 4235075 centavos
- **WHEN** the simulated disbursement service is asked to release 15000000 centavos to it with the key `k1`
- **THEN** the balance is 19235075 centavos, the account has a transaction "Loan proceeds" of 15000000 centavos, and the receipt names the loan account it was asked for and the receiving account `SAV-10004821`

#### Scenario: The same key credits once
- **GIVEN** that release
- **WHEN** the same request is sent again with the key `k1`, and twice more together
- **THEN** each returns the first release, and the balance is still 19235075 centavos

#### Scenario: No answer to the credit makes the service unavailable
- **GIVEN** the customer profile service set to answer its next call with an outage
- **WHEN** the simulated disbursement service is asked to release 15000000 centavos to `SAV-10004821` with the key `k2`
- **THEN** it reports itself unavailable, records no release for `k2`, and the balance is unchanged

#### Scenario: A release to an unknown receiving account is refused
- **GIVEN** the customer profile service, which holds no account `SAV-99999999`
- **WHEN** the simulated disbursement service is asked to release 15000000 centavos to `SAV-99999999`
- **THEN** it refuses with an error and records no release

#### Scenario: A release without a receiving account credits nothing
- **GIVEN** an edition `1.0` system
- **WHEN** the simulated disbursement service is asked to release 15000000 centavos with no receiving account
- **THEN** it records the release, returns no receiving account, and calls no other service

#### Scenario: An armed timeout credits and does not answer
- **GIVEN** the disbursement service set to answer its next call with a timeout, and the account `SAV-10004821` with a balance of 4235075 centavos
- **WHEN** it is asked to release 15000000 centavos to that account
- **THEN** it gives no answer, the balance is 19235075 centavos and the release is recorded
