# standalone-simulated-services Specification

## Purpose

The systems around lending that edition 2.0 simulates as processes of
their own: a customer profile service that holds incomes, obligations and
savings accounts and credits an account once for each key; a fraud check;
and an e-signature service that prepares an envelope once and records a
signature once. Each can be made to fail its next call, by an outage or a
timeout, and none calls a real provider.

## Requirements

### Requirement: Simulated services that run on their own
The solution SHALL provide three simulated services that each run as a
process of their own, outside the lending API: a customer profile service,
a fraud check and an e-signature service. Each SHALL answer in JSON, name
its provider and the mode `simulated` in every answer, answer a health
request, and call no real provider. An unknown route SHALL be answered
with status 404, a wrong method with 405, and a body that is not JSON or
is over 10 kB with 400.

#### Scenario: Every answer says where it came from
- **GIVEN** the three services running
- **WHEN** a customer is read, a fraud check is made and an envelope is prepared
- **THEN** the answers name the providers `simulated-customer-profile`, `simulated-fraud-check` and `simulated-e-signature`, each with the mode `simulated`

#### Scenario: Health answers
- **GIVEN** each of the three services running
- **WHEN** its health is requested
- **THEN** it answers with status 200 and its name

#### Scenario: Requests a service cannot process are refused
- **GIVEN** the customer profile service
- **WHEN** it is sent a request to a route it does not have, a DELETE to a customer, a credit whose body is not JSON, and a credit whose body is 11 kB
- **THEN** it answers with status 404, 405, 400 and 400

### Requirement: Simulated customer profile service
The customer profile service SHALL hold five synthetic customers,
`CUS-0001` to `CUS-0005`, each with a name, a monthly income and monthly
obligations equal to those lending has on file for the same applicant, and
a savings account with a reference, a balance and its transactions. It
SHALL list the customers and return one with its account, balance and
twenty latest transactions, newest first.

#### Scenario: Maria Santos's profile
- **GIVEN** the customer profile service as first started
- **WHEN** the customer `CUS-0001` is read
- **THEN** it returns Maria Santos, a monthly income of 7800000 centavos, monthly obligations of 1200000 centavos, and the savings account `SAV-10004821` with a balance of 4235075 centavos

#### Scenario: The five customers match lending's applicants
- **GIVEN** the customer profile service as first started, and lending's seeded applicants
- **WHEN** each customer is read
- **THEN** each has the name, income and obligations of the applicant that carries its reference: Joel Reyes 5600000 and 600000 centavos with `SAV-10007356` and a balance of 812040 centavos, Ramon Cruz 6000000 and 0, Nico Villareal 7000000 and 3010000, Rafael Gomez 18000000 and 3500000

#### Scenario: The customers are listed
- **GIVEN** the customer profile service
- **WHEN** the customers are listed
- **THEN** five are returned, each with its reference and name, in the order of their references

#### Scenario: An unknown customer is not found
- **GIVEN** the customer profile service
- **WHEN** the customer `CUS-9999` is read
- **THEN** it answers with status 404

### Requirement: An account is credited once for each key
The customer profile service SHALL credit an account with an amount under
a key and a description, and answer with status 201 and the transaction.
A key already used SHALL be answered with status 200 and the first
transaction and SHALL credit nothing, also when two arrive together. It
SHALL refuse an unknown account with 404, and with 400 an amount that is
not a whole number of centavos above zero or a key that is not 1 to 100
printable ASCII characters.

#### Scenario: A credit raises the balance
- **GIVEN** the account `SAV-10004821` with a balance of 4235075 centavos
- **WHEN** it is credited 15000000 centavos with the key `k1` and the description "Loan proceeds"
- **THEN** the answer has status 201, the balance is 19235075 centavos, and the account's latest transaction is "Loan proceeds", 15000000 centavos

#### Scenario: The same key credits once
- **GIVEN** that credit
- **WHEN** the same request is sent again with the key `k1`, and then with the key `k1` and an amount of 1 centavo
- **THEN** each is answered with status 200 and the first transaction, and the balance is 19235075 centavos

#### Scenario: Four credits with one key at the same moment
- **GIVEN** the account `SAV-10007356` with a balance of 812040 centavos
- **WHEN** four credits of 12000000 centavos arrive together with the key `k2`
- **THEN** one is answered with status 201 and three with 200, and the balance is 12812040 centavos

#### Scenario: A credit to an unknown account is refused
- **GIVEN** the customer profile service
- **WHEN** the account `SAV-99999999` is credited
- **THEN** it answers with status 404, and no balance changes

#### Scenario: A credit that is not well formed is refused
- **GIVEN** the account `SAV-10004821` with a balance of 4235075 centavos
- **WHEN** it is credited 0 centavos, -100 centavos, 100.5 centavos and "100" centavos, and 100 centavos with no key and with a key of 101 characters
- **THEN** each is answered with status 400, and the balance is 4235075 centavos

### Requirement: Simulated fraud check
The fraud check SHALL answer a check of a subject (a reference, a name and
a date of birth) with not flagged, for every subject. It SHALL refuse a
check without a reference with status 400.

#### Scenario: Every seeded applicant is clear
- **GIVEN** the fraud check
- **WHEN** it is asked about each of the five seeded applicants
- **THEN** each answer is not flagged

#### Scenario: A check without a subject is refused
- **GIVEN** the fraud check
- **WHEN** it is sent a check with no reference
- **THEN** it answers with status 400

### Requirement: Simulated e-signature service
The e-signature service SHALL prepare an envelope for an agreement, under
a key, for one signer named by reference, and return a reference of the
form `ENV-` and six digits; a key already used SHALL return the envelope
first prepared. It SHALL return an envelope with whether it is signed. It
SHALL record the signer's signature once, with a time and a reference of
the form `SIG-` and six digits, and return the same signature to a repeat.

#### Scenario: An envelope is prepared and read
- **GIVEN** the e-signature service
- **WHEN** an envelope is prepared with the key `offer-1` for the signer `CUS-0001`, named Maria Santos, and the application `APP-000001`, and then read
- **THEN** it has a reference of the form `ENV-` and six digits, the signer `CUS-0001`, and is not signed

#### Scenario: The same key returns the same envelope
- **GIVEN** that envelope
- **WHEN** an envelope is prepared again with the key `offer-1`, and twice more together
- **THEN** each returns the first envelope's reference, and the service holds one envelope for the key

#### Scenario: The signer signs
- **GIVEN** that envelope
- **WHEN** a signature is recorded for it by the signer `CUS-0001`
- **THEN** the answer carries a signature reference of the form `SIG-` and six digits and a signing time as a UTC instant, and the envelope then reads as signed by `CUS-0001`

#### Scenario: Signing twice signs once
- **GIVEN** that signed envelope
- **WHEN** a signature is recorded for it again by `CUS-0001`
- **THEN** the answer carries the first signature's reference and time

#### Scenario: Another signer is refused
- **GIVEN** an envelope prepared for the signer `CUS-0001`, not signed
- **WHEN** a signature is recorded for it by `CUS-0002`
- **THEN** it answers with status 422, and the envelope is not signed

#### Scenario: An unknown envelope is not found
- **GIVEN** the e-signature service
- **WHEN** the envelope `ENV-999999` is read, and a signature is recorded for it
- **THEN** each answers with status 404

#### Scenario: An envelope that is not well formed is refused
- **GIVEN** the e-signature service
- **WHEN** an envelope is prepared with no key, with no signer, with no signer's name, and with no application
- **THEN** each answers with status 400, and no envelope is made

### Requirement: Each outside service can be made to fail once
Each of the three services, and the loan microservice, SHALL have a
control that sets its next call to an outage or a timeout, or back to
normal, and reports the setting. The setting SHALL be used up by exactly
one call; health and the control itself SHALL NOT use it. An outage SHALL
answer with status 503 at once and do nothing. A timeout SHALL do what the
call asked and give no answer. A setting that is not one of the three
SHALL be refused with status 400.

#### Scenario: A service answers normally to begin with
- **GIVEN** each of the four services as first started
- **WHEN** its control is read
- **THEN** it reports that its next call is answered normally

#### Scenario: An outage is used up by one call
- **GIVEN** the customer profile service set to an outage
- **WHEN** the customer `CUS-0001` is read twice
- **THEN** the first answers with status 503, the second with status 200, and the control reports normal

#### Scenario: An outage does nothing
- **GIVEN** the customer profile service set to an outage, and the account `SAV-10004821` with a balance of 4235075 centavos
- **WHEN** the account is credited 15000000 centavos with the key `k3`
- **THEN** it answers with status 503, the balance is 4235075 centavos, and a later credit with the key `k3` answers with status 201

#### Scenario: A timeout does the work and does not answer
- **GIVEN** the customer profile service set to a timeout, and the account `SAV-10004821` with a balance of 4235075 centavos
- **WHEN** the account is credited 15000000 centavos with the key `k4` by a caller that waits one second
- **THEN** the caller gets no answer, the balance is 19235075 centavos, and a later credit with the key `k4` answers with status 200

#### Scenario: A timeout at the e-signature service prepares the envelope
- **GIVEN** the e-signature service set to a timeout
- **WHEN** an envelope is prepared with the key `offer-2` by a caller that waits one second, and then again
- **THEN** the first gets no answer, and the second returns an envelope, the only one for the key

#### Scenario: Health and the control do not use the setting
- **GIVEN** the fraud check set to an outage
- **WHEN** its health is requested, its control is read, and then a check is made
- **THEN** the health and the control answer with status 200, and the check with status 503

#### Scenario: A failure can be set back
- **GIVEN** the fraud check set to an outage
- **WHEN** its control is set back to normal, and a check is made
- **THEN** the check answers with status 200

#### Scenario: An unknown setting is refused
- **GIVEN** the fraud check
- **WHEN** its control is set to `SLOW`
- **THEN** it answers with status 400, and the setting is unchanged

#### Scenario: The fraud check is set from the command line
- **GIVEN** both systems started with `docker compose up --build`
- **WHEN** the command the README gives for a fraud check outage is run, and Paolo Tan then submits Maria Santos's application in the console at 4000
- **THEN** the application is `REFERRED` with the code `R-FRAUD-UNAVAILABLE`

### Requirement: An outside service keeps its state across a restart
The customer profile service and the e-signature service SHALL keep their
state, so that a balance, a transaction, an envelope and a signature are
the same after the service starts again. Removing the solution's volumes
SHALL put each back to its first state.

#### Scenario: A balance survives a restart
- **GIVEN** the account `SAV-10004821` credited 15000000 centavos with the key `k1`
- **WHEN** the customer profile service is stopped and started again with the same data directory
- **THEN** the balance is 19235075 centavos, and a credit with the key `k1` answers with status 200 and credits nothing

#### Scenario: A signature survives a restart
- **GIVEN** an envelope signed by `CUS-0001`
- **WHEN** the e-signature service is stopped and started again with the same data directory
- **THEN** the envelope reads as signed, with the same signature reference and time

#### Scenario: An empty data directory gives the first state
- **GIVEN** the customer profile service started with an empty data directory
- **WHEN** the customer `CUS-0001` is read
- **THEN** the balance is 4235075 centavos and the account has no "Loan proceeds" transaction

### Requirement: The staff console's simulation page stays lending's own
In edition `2.0`, in place of "each simulated service" in "Console
simulation controls", the staff console's simulation page SHALL show the
four simulated services inside lending and SHALL NOT show the customer
profile service, the fraud check or the e-signature service.

#### Scenario: The simulation page in edition 2.0
- **GIVEN** Paolo Tan is signed in to the console of an edition `2.0` system
- **WHEN** he opens the simulation page
- **THEN** it shows four services: the credit bureau, the screening service, core banking and disbursement

### Requirement: A read made to show a screen does not use a failure up
A `GET` request that carries the header `X-Read-For-Display: 1` SHALL be
answered normally by each of the three services and by the loan
microservice, and SHALL leave the failure setting as it was. This applies
in place of "The setting SHALL be used up by exactly one call" of "Each
outside service can be made to fail once" for such a read. A request that
is not a `GET` SHALL use the setting up whatever it carries.

#### Scenario: A read for a screen leaves an outage set
- **GIVEN** the customer profile service set to an outage
- **WHEN** the customer `CUS-0001` is read with the header `X-Read-For-Display: 1`, twice
- **THEN** both answer with status 200, and the control still reports an outage

#### Scenario: The next read that is a step meets the outage
- **GIVEN** the customer profile service set to an outage, and the customer `CUS-0001` read with the header
- **WHEN** the customer is read without the header
- **THEN** the answer is status 503, and the control reports normal

#### Scenario: A read for a screen leaves a timeout set
- **GIVEN** the customer profile service set to a timeout
- **WHEN** the customer `CUS-0001` is read with the header
- **THEN** the answer is status 200 at once, and the control still reports a timeout

#### Scenario: A request that changes something is never taken out of a failure's way
- **GIVEN** the customer profile service set to an outage, and the account `SAV-10004821` with a balance of 4235075 centavos
- **WHEN** the account is credited 15000000 centavos with the key `k9` and the header `X-Read-For-Display: 1`
- **THEN** the answer is status 503, the balance is 4235075 centavos, and the control reports normal

#### Scenario: Any other value of the header marks nothing
- **GIVEN** the customer profile service set to an outage
- **WHEN** the customer `CUS-0001` is read with the header `X-Read-For-Display: yes`
- **THEN** the answer is status 503

### Requirement: The customer profile service analyses a customer's statements
The customer profile service SHALL hold three months of income for each
seeded customer and SHALL answer
`GET /customers/:reference/statement-analysis?months=N` with the
customer's account, the months asked for, the months it covers, each
month's income, and their average in whole centavos, rounded down, naming
itself as the provider in mode `simulated`. `months` SHALL be a whole
number from 1 to 12. A customer it knows and holds fewer months for, or
none, SHALL be answered 200 with the months it covers, down to no months
and an average of 0; a state file written before income was held SHALL be
read with the seeded figures. The route SHALL be subject to the service's
one-call failure control. The income SHALL NOT be transactions of the account and
SHALL NOT change a balance.

#### Scenario: Joel Reyes's last three months
- **GIVEN** the customer profile service as it first starts
- **WHEN** `GET /customers/CUS-0002/statement-analysis?months=3` is called
- **THEN** it answers 200 with the account `SAV-10007356`, 3 months asked and 3 covered, the incomes 5460000, 5480000 and 5500000 centavos, and an average of 5480000 centavos

#### Scenario: Fewer months asked for, and more than are held
- **GIVEN** the same service
- **WHEN** 2 months are asked for, and 6
- **THEN** the first covers the latest 2 with their average, and the second covers 3 of 6 asked

#### Scenario: A customer with fewer months, or none
- **GIVEN** the service holding 2 months for Joel Reyes, and a customer it knows with no income held
- **WHEN** 3 months are asked for each
- **THEN** the first is answered 200 with 2 of 3 months covered and their average, and the second 200 with no months covered, an average of 0 and no month listed

#### Scenario: A request that cannot be answered
- **GIVEN** the same service
- **WHEN** the analysis is asked for an unknown customer, and with `months` of 0, 13, `abc` and none
- **THEN** the unknown customer is answered 404, and each of the others 400

#### Scenario: The failure control applies
- **GIVEN** the service set to an outage for its next call
- **WHEN** a statement analysis is asked for, twice
- **THEN** the first is not answered as a success and the second is

#### Scenario: No balance changes
- **GIVEN** Joel Reyes's balance of 812040 centavos
- **WHEN** his statement analysis has been read
- **THEN** his balance is 812040 centavos and his account has no new transaction
