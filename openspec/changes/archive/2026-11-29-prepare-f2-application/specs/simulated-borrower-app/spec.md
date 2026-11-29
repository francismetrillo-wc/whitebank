## ADDED Requirements

### Requirement: One application is prepared when the stack starts
When it is started as a program with `PREPARE_LOAN_SERVICE_URL` set, the
server of the borrower's page SHALL send one application to the loan
microservice at that address: for Joel Reyes (`CUS-0002`), ₱200,000 over
36 months, with the three consents given, built as the Apply screen
builds what it sends, and carrying the safe-retry key
`prepared-f2-joel-reyes`, so that lending makes it once for a database
however often the server starts. It SHALL wait at most 20 seconds for
each answer. While the microservice cannot be reached, gives no answer in
that time, or answers 5xx, it SHALL try again, up to 10 tries in all, 3
seconds apart, and then give up. Any other answer below 500 is a refusal
and SHALL NOT be tried again. The page SHALL be served before the
preparation is done and whether or not it succeeds. It SHALL log one
line saying whether the application was made, was there already, or was
not made, with the status the microservice answered or that it could not
be reached, and nothing about the person. The server's `/health` answer
SHALL say what became of the preparation in one word or two: `not
asked`, `pending`, `made`, `already there` or `not made`, and SHALL
answer 200 whichever it is. Without the setting it SHALL send nothing. The page SHALL NOT be served the
preparation's code or its address. The Docker Compose stack SHALL set it.

#### Scenario: What is sent
- **GIVEN** a loan microservice that answers 201
- **WHEN** the preparation runs
- **THEN** it has received one `POST /customers/CUS-0002/applications` with the key `prepared-f2-joel-reyes` and a body equal to what the Apply screen sends for ₱200,000, 36 months and three consents ticked; and the outcome is that the application was made

#### Scenario: Already there
- **GIVEN** a loan microservice that answers 200, as lending does for a key used before
- **WHEN** the preparation runs
- **THEN** it sends once, and the outcome is that the application was there already

#### Scenario: Not ready yet
- **GIVEN** a loan microservice that cannot be reached, then answers 503, then 201
- **WHEN** the preparation runs
- **THEN** it sends three times with the same key and body, and the outcome is that the application was made

#### Scenario: No answer, then already there
- **GIVEN** a loan microservice that takes the first call and never answers it, as one set to a timeout does after doing the work, and answers the next with 200
- **WHEN** the preparation runs with a short wait for each answer
- **THEN** it stops waiting, sends again with the same key, and the outcome is that the application was there already

#### Scenario: It gives up
- **GIVEN** a loan microservice that always answers 503; and one that answers 422
- **WHEN** the preparation runs against each
- **THEN** the first is tried as many times as it was told to and no more (10 unless told otherwise), the second once, and each time the outcome is that the application was not made and nothing is thrown

#### Scenario: What is logged
- **GIVEN** a run that makes the application, one that finds it there, one that is refused and one that gives up
- **WHEN** each has ended
- **THEN** each has logged one line that says which it was, with the status the microservice answered when it refused or kept failing and "could not be reached" when it never answered; and no line names the customer, a reference of theirs, the key or an amount

#### Scenario: The page is served all the same
- **GIVEN** the page's server started as a program, with the setting naming a loan microservice that refuses the application
- **WHEN** it has logged that the application was not made
- **THEN** it still answers `/health` with 200 and serves the page
- **AND** started with the setting naming a microservice that answers 201, that microservice receives the one application

#### Scenario: The health answer says what became of it
- **GIVEN** the page's server started as a program
- **WHEN** it is started without the setting; with a microservice that is not there; with one that answers 201, one that answers 200, and one that refuses
- **THEN** its `/health` answers 200 each time and says, in turn, `not asked`, `pending`, `made`, `already there` and `not made`, and names nothing else of the preparation

#### Scenario: Not asked for
- **GIVEN** a server started without `PREPARE_LOAN_SERVICE_URL`
- **WHEN** it starts
- **THEN** nothing is sent

#### Scenario: Nothing of it reaches the browser
- **GIVEN** the page's server
- **WHEN** a browser asks for `/prepare.js`, and for `/config.js`
- **THEN** the first is answered 404, and the second names the loan microservice's public address and nothing of the preparation

#### Scenario: In the running stack
- **GIVEN** the Docker Compose stack, started, and the page's `/health` no longer saying `pending`
- **WHEN** the same application is sent to the loan microservice again with the key `prepared-f2-joel-reyes`
- **THEN** the health answer says `made` or `already there`; the answer to the repeat is 200 with the application made when the stack started, not a new one; and a loan officer who opens it in the console of edition 2.0 sees Joel Reyes, ₱200,000.00 over 36 months, received from the borrower's app
