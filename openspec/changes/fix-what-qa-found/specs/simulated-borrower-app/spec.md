## ADDED Requirements

### Requirement: The dashboard shows what is offered, and every offer that waits
Once an application has an offer, the dashboard's loan application card
SHALL show the offer's amount and tenor; when they differ from what was
asked for, it SHALL say what was asked for beside them. An earlier
application whose offer still awaits the borrower SHALL be listed under
the newest application with a link that opens its offer, so that no offer
that can be signed is out of reach.

#### Scenario: A counter-offer that was released
- **GIVEN** Joel Reyes's application for ₱200,000 over 36 months, approved at ₱120,000 over 36 months, signed and booked
- **WHEN** his dashboard is shown
- **THEN** the card reads "Released" with "₱120,000.00 over 36 months", and "You asked for ₱200,000.00 over 36 months."

#### Scenario: An offer for what was asked
- **GIVEN** Maria Santos's application for ₱150,000 over 24 months, with its offer awaiting her
- **WHEN** her dashboard is shown
- **THEN** the card reads "₱150,000.00 over 24 months" and says nothing of what was asked

#### Scenario: Before there is an offer
- **GIVEN** Joel Reyes's application for ₱200,000 over 36 months, referred
- **WHEN** his dashboard is shown
- **THEN** the card reads "₱200,000.00 over 36 months"

#### Scenario: An earlier offer is still within reach
- **GIVEN** Maria Santos's first application with its offer awaiting her, and a second application she then made
- **WHEN** her dashboard is shown
- **THEN** the card shows the second application, and under it "Another offer is waiting for you" with the first application's reference and a link
- **AND** when she follows the link, accepts and signs, the first application is no longer listed

#### Scenario: Nothing is listed when no earlier offer waits
- **GIVEN** Maria Santos's two applications, the first signed and the second with its offer awaiting her
- **WHEN** her dashboard is shown
- **THEN** no other offer is listed
