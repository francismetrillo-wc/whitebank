## ADDED Requirements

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
