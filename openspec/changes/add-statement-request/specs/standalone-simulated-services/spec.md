## ADDED Requirements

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
