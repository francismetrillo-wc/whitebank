## MODIFIED Requirements

### Requirement: Applying for a loan
The page SHALL let the customer choose an amount and a tenor, accept three
consents, and send the application. The page SHALL offer Apply only when
an amount, a tenor and the three consents are chosen: until then the
button SHALL be disabled and the screen SHALL say what it is waiting for.
That is a convenience of the page and not a rule: the loan microservice
and lending refuse a consent not given, as their own requirements say.
The loan microservice SHALL read the customer's income and obligations
from the customer profile service when the application is sent, never
from the page, and send the application to lending for that customer.
When lending has it, the page SHALL show "Application received" with its
reference, and SHALL NOT show its outcome there.

#### Scenario: Maria Santos applies
- **GIVEN** Maria Santos's dashboard, and every service answering
- **WHEN** she presses "Apply for a personal loan", chooses ₱150,000 and 24 months, accepts the three consents and presses Apply
- **THEN** the page shows "Application received" with a reference of the form `APP-` and six digits, and no word about approval
- **AND** in the console at 4000 Paolo Tan sees that application for Maria Santos, ₱150,000.00 over 24 months, with a declared income of ₱78,000.00 and obligations of ₱12,000.00, from the WhiteBank app (simulated)

#### Scenario: Apply waits for the three consents
- **GIVEN** Maria Santos's Apply screen with ₱150,000 and 24 months chosen and no consent ticked
- **WHEN** she looks at the screen, ticks two consents, and then the third
- **THEN** Apply cannot be pressed and the screen says "To apply, tick the three consents."; with two ticked it says "To apply, tick the remaining consent."; with three it says nothing and Apply can be pressed
- **AND** no application has been made, and the box she ticked last still has the keyboard

#### Scenario: What Apply waits for
- **GIVEN** the Apply screen
- **WHEN** nothing is chosen; then an amount; then a tenor too; then one consent
- **THEN** it says "To apply, choose an amount, choose how long and tick the three consents."; then "To apply, choose how long and tick the three consents."; then "To apply, tick the three consents."; then "To apply, tick the remaining 2 consents."

#### Scenario: The figures come from the profile service, not the page
- **GIVEN** the loan microservice
- **WHEN** an application for `CUS-0001` is sent to it whose body also carries a declared income of 99900000 centavos
- **THEN** the application lending receives carries a declared income of 7800000 centavos

#### Scenario: An amount outside the limits is refused and explained
- **GIVEN** Maria Santos's Apply screen
- **WHEN** she chooses ₱600,000 and 24 months, accepts the consents and presses Apply
- **THEN** the page shows lending's sentence about the product's limits, stays on the Apply screen, and the console at 4000 has no application for her
