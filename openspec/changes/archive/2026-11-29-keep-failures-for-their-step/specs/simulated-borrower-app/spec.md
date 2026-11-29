## ADDED Requirements

### Requirement: The page's own reads use no failure up
The loan microservice's reads for the page, the list of customers and a
customer's dashboard, SHALL NOT use up a failure set at the loan
microservice or at the customer profile service, whichever page asks and
however often, so that a failure is met by the step it was set for.
Applying and accepting SHALL use a set failure up as before.

#### Scenario: A dashboard read leaves the customer profile service's failure set
- **GIVEN** the customer profile service set to an outage
- **WHEN** the dashboard of `CUS-0001` is read from the loan microservice three times
- **THEN** each answers with status 200 and her account, and the customer profile service's control still reports an outage

#### Scenario: A dashboard read leaves the loan microservice's own failure set
- **GIVEN** the loan microservice set to an outage
- **WHEN** the list of customers and the dashboard of `CUS-0001` are read
- **THEN** both answer with status 200, and the loan microservice's control still reports an outage

#### Scenario: Applying still meets the failure
- **GIVEN** the customer profile service set to an outage, and the dashboard of `CUS-0001` read once
- **WHEN** an application is sent for `CUS-0001`
- **THEN** the answer is status 503 naming the customer profile service, nothing is sent to lending, and the control reports normal

#### Scenario: Another borrower's open page does not take a failure set for a booking
- **GIVEN** Maria Santos's application submitted for booking, and the customer profile service set to lose the answer to its next call
- **WHEN** Joel Reyes's dashboard is read from the loan microservice three times, as his open page reads it, and Ella Reyes then checks the booking
- **THEN** the booking fails at the disbursement service, and Maria Santos's account has been credited once
