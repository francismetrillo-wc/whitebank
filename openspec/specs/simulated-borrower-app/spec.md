# simulated-borrower-app Specification

## Purpose

The borrower's side of edition 2.0, as a simulation and nothing more: a
web page that stands for the WhiteBank app, with a dashboard, an Apply
flow, an offer to accept and sign, the loan and notifications; and the
loan microservice behind it, which holds the app's credential for lending,
holds no lending rule, and relays lending's answers as they are. The brief
is web only, so there is no mobile app.

## Requirements

### Requirement: A simulated borrower's app
The solution SHALL provide a web page that stands for the WhiteBank app as
a borrower sees it. Every screen SHALL say that it is a simulation. It
SHALL be served at its own address, SHALL be usable at phone width without
scrolling sideways, and SHALL call only the loan microservice: never
lending, and never another service.

#### Scenario: The page says what it is
- **GIVEN** both systems started
- **WHEN** the page at 4002 is opened
- **THEN** it shows the WhiteBank app with Maria Santos signed in and a notice that it is a simulation, not a real banking app

#### Scenario: The page fits a phone
- **GIVEN** the page at 4002 on a screen 412 pixels wide
- **WHEN** the dashboard, the Apply screens, the offer screen, the notifications and the simulation page are each opened
- **THEN** none scrolls sideways

#### Scenario: The page calls only the loan microservice
- **GIVEN** the page at 4002, opened in a browser that records its requests
- **WHEN** Maria Santos applies, signs her offer and opens every screen
- **THEN** every request the page makes goes to 4002 or 4003

### Requirement: The borrower's sign-in is simulated
The page SHALL open with Maria Santos signed in, with no password asked,
and SHALL let the person using it switch to any of the other seeded
customers. The page SHALL remember the customer chosen. Nothing the page
holds or sends SHALL be a credential for lending.

#### Scenario: Maria Santos is signed in
- **GIVEN** the page opened for the first time
- **WHEN** the dashboard is shown
- **THEN** it greets Maria Santos and shows her savings account ending 4821

#### Scenario: Switching to Joel Reyes
- **GIVEN** the dashboard of Maria Santos
- **WHEN** "Signed in as" is changed to Joel Reyes
- **THEN** the dashboard greets Joel Reyes, shows his savings account ending 7356 with ₱8,120.40, and none of Maria Santos's applications
- **AND** opening the page again shows Joel Reyes

#### Scenario: No credential in the browser
- **GIVEN** the page and every file it loads
- **WHEN** they are searched for the channel credential, and the page's requests and stored values are read
- **THEN** the credential is in none of them

### Requirement: The loan microservice relays and decides nothing
The loan microservice SHALL be the page's only backend, at its own
address. It SHALL hold the channel credential and send it to lending, and
SHALL hold no lending rule: it SHALL send to lending what the borrower
chose, and relay lending's refusal with its status and its sentence. It
SHALL accept the page's origin and no other.

#### Scenario: An amount lending refuses is sent, and the refusal relayed
- **GIVEN** the loan microservice, and lending's product limit of ₱500,000.00
- **WHEN** the page sends Maria Santos's application for 60000000 centavos over 24 months
- **THEN** the loan microservice sends it to lending, and answers the page with status 422 and lending's sentence about the product's limits

#### Scenario: A missing consent is lending's to refuse
- **GIVEN** the loan microservice
- **WHEN** an application for `CUS-0001` is sent to it with one consent false
- **THEN** it sends it to lending, and answers with status 422 and lending's sentence

#### Scenario: Another origin is not allowed
- **GIVEN** the loan microservice
- **WHEN** a browser page served from another origin than the app's calls it
- **THEN** the answer carries no permission for that origin

#### Scenario: A customer the profile service does not know
- **GIVEN** the loan microservice
- **WHEN** the dashboard of `CUS-9999` is requested
- **THEN** it answers with status 404

### Requirement: The dashboard
The page SHALL show the signed-in customer a dashboard: the savings
account with its balance and latest transactions, from the customer
profile service; the latest loan application with where it stands; the
loan once booked; and a button to apply. It SHALL refresh by itself, so
that a change made in lending appears without reloading. Amounts SHALL be
shown exactly, from whole centavos.

#### Scenario: Maria Santos's dashboard before she applies
- **GIVEN** both systems as first started
- **WHEN** Maria Santos's dashboard is shown
- **THEN** it shows the savings account ending 4821 with ₱42,350.75, no loan application, no loan, and "Apply for a personal loan"

#### Scenario: The dashboard follows the application
- **GIVEN** Maria Santos's application from the app, with its offer awaiting her, on her dashboard
- **WHEN** nothing is pressed, and the application passes in lending from offer to signed to booked
- **THEN** the loan application card reads "Offer ready", then "Signed", then "Released", each without reloading the page

#### Scenario: A booked loan on the dashboard
- **GIVEN** Maria Santos's loan, booked on 1 December 2026
- **WHEN** her dashboard is shown
- **THEN** the balance is ₱192,350.75, the latest transaction is "Loan proceeds +₱150,000.00", and My loan shows the loan account reference, ₱150,000.00, 24 instalments of ₱8,050.00 and the first due date 1 January 2027

#### Scenario: An application that was not approved
- **GIVEN** Ramon Cruz signed in, and his application declined in lending
- **WHEN** his dashboard is shown
- **THEN** the loan application card reads "Not approved", and shows no reason, score or code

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

### Requirement: Applying again after no answer makes no second application
The page SHALL make one safe-retry key each time the Apply screen is
opened and send it with every attempt from that screen until lending has
answered. Pressing Apply again after a failure SHALL therefore never make
a second application.

#### Scenario: The loan microservice did the work and did not answer
- **GIVEN** Maria Santos's Apply screen filled in, and the loan microservice set to a timeout
- **WHEN** she presses Apply, sees that the service did not answer, and presses Apply again
- **THEN** the page shows "Application received", and the console at 4000 has one application for her

#### Scenario: A new visit to the Apply screen makes a new key
- **GIVEN** Maria Santos's application received
- **WHEN** she opens the Apply screen again and applies for ₱50,000 over 12 months
- **THEN** the console at 4000 has two applications for her

### Requirement: The offer screen
For an application whose offer is ready the page SHALL show an offer
screen already filled in: the customer's name, the amount, tenor and
monthly rate, the monthly instalment and total to repay, the account that
receives the funds, and the customer's name as signature. Pressing "Accept
and sign" SHALL have the e-signature service record the signature and then
tell lending, and the page SHALL then show the offer as signed.

#### Scenario: Maria Santos's offer screen
- **GIVEN** Maria Santos's application with its offer ready
- **WHEN** she opens the offer from her dashboard
- **THEN** the screen shows Maria Santos, ₱150,000.00 over 24 months at 1.20% a month, 24 instalments of ₱8,050.00, ₱193,200.00 to repay, the savings account ending 4821, and her name as signature, with nothing for her to fill in

#### Scenario: Maria Santos accepts and signs
- **GIVEN** that offer screen
- **WHEN** she presses "Accept and sign"
- **THEN** the page shows the offer as signed, and in the console at 4000 Marco Bautista sees the application as "Ready for booking" with the agreement signed

#### Scenario: Joel Reyes signs his counter-offer
- **GIVEN** Joel Reyes signed in, and his application approved by Rina Aquino at ₱120,000.00 over 36 months
- **WHEN** he opens the offer
- **THEN** the screen shows ₱120,000.00 over 36 months at 1.60% a month, 35 instalments of ₱5,253.33 and a last one of ₱5,253.45, and ₱189,120.00 to repay

#### Scenario: Signing again after no answer signs once
- **GIVEN** Maria Santos's offer screen, and the e-signature service set to an outage
- **WHEN** she presses "Accept and sign", sees that the e-signature service is unavailable, and presses it again
- **THEN** the page shows the offer as signed, and the e-signature service holds one signature for the envelope

#### Scenario: No offer screen without an offer
- **GIVEN** Joel Reyes signed in, and his application referred
- **WHEN** his dashboard is shown
- **THEN** the loan application card reads "Received" and offers no offer to open

### Requirement: Notifications
The page SHALL show the customer a notification when an application is
received, when an offer is ready, when the agreement is signed and when
the funds are released, each as it happens and in a list opened from the
header, newest first, with a count of those not yet seen.

#### Scenario: A notification when the application is received
- **GIVEN** Joel Reyes's Apply screen filled in for ₱200,000 over 36 months, an application that lending refers
- **WHEN** he presses Apply and lending has the application
- **THEN** a notification appears, "Application received", with the reference, and the header's count rises by one

#### Scenario: Two notifications when the offer is ready at once
- **GIVEN** Maria Santos's Apply screen filled in for ₱150,000 over 24 months, an application that lending approves and offers at once
- **WHEN** she presses Apply and lending has the application
- **THEN** two notifications appear, "Application received" and "Your offer is ready", and the header's count rises by two

#### Scenario: A notification for a change made in lending
- **GIVEN** Joel Reyes's dashboard, with his application received
- **WHEN** Rina Aquino approves it in the console at 4000 and its offer is prepared
- **THEN** within ten seconds, without reloading, a notification appears, "Your offer is ready"

#### Scenario: A notification when the funds are released
- **GIVEN** Maria Santos's dashboard, with her application signed
- **WHEN** Marco Bautista submits it for booking and Ella Reyes checks it
- **THEN** within ten seconds a notification appears, "₱150,000.00 was released to your account ending 4821"

#### Scenario: The list of notifications
- **GIVEN** Maria Santos's loan, booked
- **WHEN** she opens the notifications
- **THEN** four are listed, newest first: released, signed, offer ready, received, and the count of unseen returns to none

### Requirement: A service that fails is reported as it failed
When a service the loan microservice calls answers with an outage, the
loan microservice SHALL answer the page with status 503 and the service's
name; when it gives no answer in time (three seconds, and fifteen for
lending, which waits for services of its own), with status 504 and its
name. The page SHALL show which service it was and that trying again is
safe, and SHALL stay on the screen it was on.

#### Scenario: The customer profile service is unavailable when applying
- **GIVEN** Maria Santos's Apply screen filled in, and the customer profile service set to an outage
- **WHEN** she presses Apply
- **THEN** the loan microservice answers with status 503, the page says the customer profile service is unavailable and that she can try again, and the console at 4000 has no application for her
- **AND** when she presses Apply again the page shows "Application received"

#### Scenario: The customer profile service stays silent
- **GIVEN** Maria Santos's Apply screen filled in, and the customer profile service set to a timeout
- **WHEN** she presses Apply
- **THEN** after three seconds the loan microservice answers with status 504, and the page says the customer profile service did not answer

#### Scenario: Lending is not reachable
- **GIVEN** the loan microservice with lending's address pointing nowhere
- **WHEN** an application is sent to it
- **THEN** it answers with status 503 and names lending

#### Scenario: Lending does not answer in time
- **GIVEN** the loan microservice with lending's address pointing at a server that accepts a request and never answers, and its wait for lending shortened to one second
- **WHEN** an application is sent to it
- **THEN** after one second it answers with status 504 and names lending

#### Scenario: The loan microservice itself is unavailable
- **GIVEN** Maria Santos's Apply screen filled in, and the loan microservice set to an outage
- **WHEN** she presses Apply
- **THEN** the page says the loan service is unavailable (503) and that she can try again, and the console at 4000 has no application for her

### Requirement: The borrower's simulation page
The page SHALL have a simulation screen that shows the loan microservice,
the customer profile service and the e-signature service with how each
will answer its next call, and lets the person set an outage or a timeout
or set it back. It SHALL NOT show the fraud check. While a failure is set
at any of the three the page SHALL say so on every screen and SHALL pause
refreshing the dashboard, so that the refresh does not use the failure up.

#### Scenario: Setting a failure
- **GIVEN** the simulation screen, with the three services answering normally
- **WHEN** "Fail the next call: outage" is pressed for the customer profile service
- **THEN** the screen shows that its next call will be an outage, and every screen of the page carries a notice that a failure is set

#### Scenario: The refresh does not use the failure up
- **GIVEN** the customer profile service set to an outage from the simulation screen
- **WHEN** Maria Santos's dashboard is left open for ten seconds
- **THEN** the simulation screen still shows the outage set

#### Scenario: The notice goes when the failure is used
- **GIVEN** the customer profile service set to an outage, and Maria Santos's Apply screen filled in
- **WHEN** she presses Apply and is told the service is unavailable
- **THEN** the notice is gone, and the simulation screen shows the service answering normally

#### Scenario: A failure is set back
- **GIVEN** the e-signature service set to a timeout from the simulation screen
- **WHEN** "Answer normally" is pressed for it
- **THEN** the screen shows it answering normally

#### Scenario: The fraud check is not on the screen
- **GIVEN** the simulation screen
- **WHEN** its services are read
- **THEN** there are three, and none is the fraud check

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
