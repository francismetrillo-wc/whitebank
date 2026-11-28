## ADDED Requirements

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
