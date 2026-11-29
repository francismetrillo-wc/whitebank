## ADDED Requirements

### Requirement: Giving bank statements
When lending waits for a customer's bank statements, the page SHALL say
so on the dashboard, with the reference of the application and a way to
give them, and the application's status SHALL read "Bank statements
needed". The screen SHALL say which account's statements are meant,
that this page stands in for the upload, and that no file is uploaded or
kept. Pressing "Upload statements" SHALL send the answer through the loan
microservice. When lending has it, the page SHALL say the statements were
received and SHALL return to showing where the application stands. The
page SHALL notify the customer when statements are asked for and when
they are received. The loan microservice SHALL relay the answer to
lending with the customer's reference and relay lending's reply, and
SHALL decide nothing.

#### Scenario: Joel Reyes gives his statements
- **GIVEN** Joel Reyes signed in, and lending waiting for the statements of his application
- **WHEN** his dashboard is shown, and he opens the request and presses "Upload statements"
- **THEN** the dashboard says bank statements are needed for that application; the screen names the savings account ending 7356 and says no file is uploaded or kept; and after the press the page says the statements were received
- **AND** the bell shows that statements were asked for, and then that they were received

#### Scenario: The microservice relays and decides nothing
- **GIVEN** the loan microservice
- **WHEN** the page sends Joel Reyes's statements for an application, and lending answers 200; and again when lending answers 409
- **THEN** each time it has sent lending the customer reference `CUS-0002` and nothing else, and answers the page with lending's status and body

#### Scenario: The loan service gives no answer
- **GIVEN** Joel Reyes's statements screen, and the loan microservice set to a timeout
- **WHEN** he presses "Upload statements" once, and the microservice tells lending and gives the page no answer
- **THEN** the page, which reads his dashboard again every few seconds, says the statements were received without a second press and shows no failure; and lending has received them once and analysed them once
- **AND** when a page that gave up first sends the same statements again, the microservice tells lending again and relays its answer, which is that of statements already received
