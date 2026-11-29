# console-look Specification

## Purpose

How the staff console of edition 2.0 is framed and dressed, after the
design of the project's prototype: a sidebar and a top bar, each role's
links and views of its own list, the Bookings page with the pre-booking
checklist beside its rows, counts of the rows listed, and the stages of an
application. It says what the look must never do: draw anything for a
part of the product this build does not have, decide who may see or do
what, add up money, or ask another site for anything. And it says that
the console of edition 1.0, which is the same program, shows none of it
(ADR-005 R2, R4; ADR-002 R4).

## Requirements

### Requirement: The console of edition 2.0 has the prototype's frame
In edition `2.0` every page shown to a signed-in user SHALL be framed by a
sidebar at the left, holding the product's name and the navigation named
"Main", and a top bar holding where the page is, the marks "Simulated
services" and "Edition 2.0", the signed-in user's name and role, and one
button named "Sign out". The link of the page being shown SHALL be marked
as the current page. On a screen narrower than 860 pixels the sidebar SHALL
be closed, SHALL open from a button named "Open navigation", and SHALL
close when a link in it is followed, when the page behind it is pressed,
when the same button, then named "Close navigation", is pressed, and on
the Escape key, which returns the keyboard to that button; the page SHALL
never scroll sideways. Closed, its links SHALL be neither on the screen
nor reachable with the keyboard. Where the keyboard is SHALL be shown by a
solid outline, not by a shadow alone.
The top bar is the page's header: the "Edition 2.0" mark that
`system-editions` requires in the header, and the name, role and way out
that `staff-access` requires on every page, are in it.

The console SHALL choose the frame from the edition the API states in its
health answer. When the API states edition `1.0`, states none, or does not
answer, the console SHALL show the frame of edition `1.0`: the header with
the links, exactly the elements it had before this change. The console of
edition `1.0` SHALL show nothing of the prototype's look. Markup the two
editions share MAY carry attributes that draw nothing (`data-page`,
`data-status`, `data-tone`); it SHALL NOT otherwise differ in edition
`1.0`.

#### Scenario: A sidebar and a top bar in edition 2.0
- **GIVEN** Paolo Tan is signed in to the console of an edition `2.0` system, on a wide screen
- **WHEN** he opens Applications
- **THEN** the navigation "Main" is in a sidebar at the left edge, and its link "Applications" is marked as the current page
- **AND** the top bar reads "Edition 2.0" and "Simulated services", his name, "Loan officer", and has one button named "Sign out"

#### Scenario: On a phone the navigation opens from a button
- **GIVEN** Marco Bautista is signed in to the console of an edition `2.0` system on a phone
- **WHEN** he opens Bookings
- **THEN** the navigation's links are not on the screen, his name and "Sign out" are, and the page does not scroll sideways
- **WHEN** he presses "Open navigation" and follows "Simulation"
- **THEN** the Simulation page is shown and the navigation's links are off the screen again

#### Scenario: Edition 1.0 is as it was
- **GIVEN** Paolo Tan is signed in to the console of an edition `1.0` system
- **WHEN** he opens Applications, and an application's page
- **THEN** the navigation "Main" is in the header with the links Applications and Simulation, and nothing on either page carries the prototype's look, a sidebar, counts or stages
- **AND** every browser test of edition `1.0` written before this change passes without being edited

#### Scenario: The frame of edition 1.0 is the header it had
- **GIVEN** an API that states edition `1.0`
- **WHEN** the console's frame is drawn for Paolo Tan
- **THEN** it is the header with the product's name, "Simulated services", the navigation "Main" and the signed-in user, and it has no sidebar and no `data-look`

#### Scenario: The API does not say which edition it is
- **GIVEN** an API that does not answer its health request, and one whose answer states no edition
- **WHEN** the console's frame is drawn
- **THEN** in both cases it is the frame of edition `1.0`

### Requirement: The sidebar offers a role its own lists and nothing unbuilt
The sidebar of edition `2.0` SHALL offer each role the links it is offered
in edition `1.0`, under the same names, in named groups, and views of that
role's own list: for a loan officer "Work queue" and "New application";
for loan operations and their supervisor "Work queue", "Documents and
signing", "Disbursements" and "Booking exceptions". A view SHALL show the
rows of the role's list whose status belongs to it, and SHALL ask the API
for nothing the list page does not already ask. The statuses of each view
are these, and no other:

| List | View | Statuses |
|---|---|---|
| Applications | Work queue | `REFERRED`, `SUBMITTED` |
| Bookings | Work queue | `READY_FOR_BOOKING`, `BOOKING_PENDING_CHECK`, `BOOKING_FAILED` |
| Bookings | Documents and signing | `AUTO_APPROVED`, `APPROVED` |
| Bookings | Disbursements | `BOOKED` |
| Bookings | Booking exceptions | `BOOKING_FAILED` |

A view is a filter of rows the API has already given this user, for
display. It gives nobody a row or an act: which rows a user is given, and
what the user may do about each, stay the API's to say (ADR-002 R4). A
view the page does not know SHALL show the whole list.

Every link SHALL lead to a page that exists; the sidebar SHALL offer
nothing for a part of the product this build does not have. A link to a
view SHALL show the number of rows in it when there are any.

#### Scenario: Each role's links
- **GIVEN** the navigation of edition `2.0`
- **WHEN** it is worked out for each staff role
- **THEN** a loan officer is offered Work queue, Applications, New application and Simulation; an approver Approvals and Simulation; loan operations and their supervisor Work queue, Documents and signing, Bookings, Disbursements, Booking exceptions and Simulation
- **AND** no role is offered another role's list

#### Scenario: A link counts the rows of its view
- **GIVEN** Marco Bautista's bookings list holds two rows waiting on loan operations, one awaiting signature, one booked and none failed
- **WHEN** his sidebar is drawn
- **THEN** Work queue shows 2, Documents and signing 1, Disbursements 1, and Booking exceptions and Bookings show no number
- **AND** each number is the link's description and not part of its name

#### Scenario: A list that cannot be read
- **GIVEN** the API refuses the bookings list, or does not answer
- **WHEN** Marco Bautista's sidebar is drawn
- **THEN** the frame and its links are drawn with no number, and a redirect to sign-in is still followed

#### Scenario: Every link leads to a page
- **GIVEN** Paolo Tan, Rina Aquino, Marco Bautista and Ella Reyes are each signed in to the console of an edition `2.0` system
- **WHEN** each follows every link of their sidebar in turn
- **THEN** each link shows a page with a heading, and none says that nothing was found or that the role cannot see it

#### Scenario: The rows of each view
- **GIVEN** a bookings list with one row in each of `AUTO_APPROVED`, `APPROVED`, `READY_FOR_BOOKING`, `BOOKING_PENDING_CHECK`, `BOOKING_FAILED` and `BOOKED`, and an applications list with one row in each status
- **WHEN** the rows of each view are worked out
- **THEN** each view holds the rows of the statuses the table above gives it, and no other row

#### Scenario: A view filters the role's own list
- **GIVEN** Marco Bautista's bookings list holds Maria Santos's application, approved and not yet signed, and no other
- **WHEN** he opens Documents and signing, then Booking exceptions
- **THEN** the first shows her application and the second says there is nothing there

#### Scenario: A view the page does not know
- **GIVEN** the same list
- **WHEN** Bookings is opened with a view named `everything`
- **THEN** the whole list is shown

### Requirement: The Bookings page of edition 2.0 is laid out as the prototype's Booking screen
In edition `2.0` the Bookings page SHALL show, above its rows, how many of
the rows listed are ready to book, waiting for their check, failed and
booked. It SHALL list the rows in groups, each under its own heading:
ready to book, waiting for checker, booking exceptions, awaiting the
borrower's signature, booked; a group with no rows SHALL not be drawn,
except the first two, and in a view only the groups that view's statuses
belong to are drawn. A row whose status belongs to no group SHALL be
listed last, under "Other", so that no row the API returned is hidden.
Each row SHALL have a link named "Checklist", described by the row's
reference, that chooses that application for the panel and keeps the
view. Beside the rows it SHALL show the pre-booking
checklist of one application: the one chosen from a row, or else the first
that is ready to book or waiting for its check. The checklist's lines and
the acts offered on it SHALL be the API's for the signed-in user; an act
SHALL lead to the page where it is confirmed. When no application is
ready or waiting and none is chosen, the panel SHALL say so. A count SHALL
be a count of rows and never a sum of money.

#### Scenario: Marco Bautista's Bookings page
- **GIVEN** an edition `2.0` system in which Maria Santos has signed her offer for ₱150,000.00 over 24 months
- **WHEN** Marco Bautista opens Bookings on a wide screen
- **THEN** "Ready to book" counts 1 and lists her application, and "Waiting for checker" counts 0
- **AND** beside the lists is "Pre-booking checklist" with her name, four lines each marked as met, and the link "Submit for booking"

#### Scenario: The panel offers a user only what the API allows
- **GIVEN** Marco Bautista has submitted that booking
- **WHEN** he opens Bookings, and Ella Reyes opens Bookings
- **THEN** her application is under "Waiting for checker" for both
- **AND** his panel offers no act and says who may check it, and hers offers "Check and book"

#### Scenario: The groups of a view, and a status no group has
- **GIVEN** a bookings list with one row in every status an application can have
- **WHEN** the whole list is shown, and Documents and signing
- **THEN** the whole list draws ready to book, waiting for checker, booking exceptions, awaiting the borrower's signature, booked and, last, "Other" with the rows no group has
- **AND** Documents and signing draws awaiting the borrower's signature and no other group

#### Scenario: Nothing to book
- **GIVEN** an edition `2.0` system with no approved application
- **WHEN** Marco Bautista opens Bookings
- **THEN** the page says there is nothing to book yet, and the panel says no application is ready

### Requirement: A list of edition 2.0 is headed by counts of its rows
In edition `2.0` the Applications, Approvals and Bookings pages SHALL each
show, above the rows, counts of the rows the page was given: for
Applications, those in the work queue (`REFERRED`, `SUBMITTED`), those
awaiting approval (`RECOMMENDED`, `ESCALATED`), those approved and not yet
booked (`AUTO_APPROVED`, `APPROVED`, `READY_FOR_BOOKING`,
`BOOKING_PENDING_CHECK`, `BOOKING_FAILED`), and those booked (`BOOKED`);
for Approvals, those awaiting a decision (every row), those the API says
are within the signed-in approver's authority, and those escalated
(`ESCALATED`); for Bookings, as its own
requirement says. A count SHALL be a count of rows and never a sum of
money, and the page SHALL say that the counts are of the rows listed. In
a view, where only some of the rows are drawn, the counts SHALL still be
of every row the page was given, and SHALL say so. A list page is given
the newest 200 rows at most, and the page SHALL NOT call a count a total.

#### Scenario: The counts above the Applications list
- **GIVEN** an applications list of six rows: two `REFERRED`, one `RECOMMENDED`, one `AUTO_APPROVED`, one `BOOKED` and one `DRAFT`
- **WHEN** its counts are worked out
- **THEN** the work queue counts 2, awaiting approval 1, approved and not yet booked 1, booked 1
- **AND** the counts say they are of the 6 listed

#### Scenario: The counts above the Approvals list
- **GIVEN** an approvals list of three rows, two of which the API says are within the approver's authority, and one of which is `ESCALATED`
- **WHEN** its counts are worked out
- **THEN** awaiting a decision counts 3, within your authority 2, escalated 1

#### Scenario: The counts in a view
- **GIVEN** a bookings list of two rows, one `BOOKED` and one `AUTO_APPROVED`
- **WHEN** Documents and signing is shown
- **THEN** one row is drawn, booked still counts 1, and the counts say they are of all 2 in the list and not only of this view

#### Scenario: A count is never of money
- **GIVEN** any list
- **WHEN** its counts are worked out
- **THEN** every figure is a whole number of rows

### Requirement: The sign-in page of edition 2.0 wears the look
The sign-in page of the console of an edition `2.0` system SHALL be drawn
in the prototype's palette and type, and SHALL say and do what it does in
edition `1.0`: the same heading, fields, demo accounts and error. The
sign-in page of edition `1.0` SHALL be as it was. `staff-access` requires
the signed-in user's name on every page shown to a signed-in user; the
sign-in page is shown to nobody signed in and names nobody, as before.

#### Scenario: The sign-in page in each edition
- **GIVEN** a visitor with no session
- **WHEN** the sign-in page of an edition `2.0` console is opened, and that of an edition `1.0` console
- **THEN** both have the heading "Sign in", the fields Username and Password and the button "Sign in"
- **AND** the first carries the prototype's look and the second does not

### Requirement: A status has a tone and keeps its words
In edition `2.0` a status SHALL be shown in the words it has in edition
`1.0`, with a tone: good for approved and booked, waiting for one that
waits on a person, moving for one on its way to a booked loan, bad for
declined and failed, and plain for a draft, for one not yet decided and
for a status the console does not know.

#### Scenario: The tone of each status
- **GIVEN** every status an application can have
- **WHEN** its tone is worked out
- **THEN** `AUTO_APPROVED`, `APPROVED` and `BOOKED` are good; `REFERRED`, `STATEMENTS_REQUESTED`, `RECOMMENDED` and `ESCALATED` are waiting; `READY_FOR_BOOKING` and `BOOKING_PENDING_CHECK` are moving; `DECLINED` and `BOOKING_FAILED` are bad; `DRAFT` and `SUBMITTED` are plain

#### Scenario: A status the console does not know
- **GIVEN** an application whose status is `ON_HOLD`
- **WHEN** it is shown
- **THEN** it reads `ON_HOLD` in the plain tone

### Requirement: An application's page shows how far it has come
In edition `2.0` the page of an application that is no longer a draft
SHALL show seven stages in order (Application, Decision, Review, Approval,
Offer, Booking, Released), the stages before the present one marked as
passed and the present one as current. A declined application SHALL mark
as stopped the Decision stage when its latest decision declined it, and
the Approval stage otherwise; a failed booking SHALL mark Booking as
stopped. Where each stage stands SHALL be said in words as well as shown
in colour. A status the console does not know SHALL show no stages. On a
screen at least 1100 pixels wide the page SHALL be in two columns, what
was asked and decided at the left and what happens next and the history
at the right; narrower, in one. The stages are read from the status the
API returned and decide nothing.

#### Scenario: The stage of each status
- **GIVEN** each status an application can have after it is submitted
- **WHEN** its stages are worked out
- **THEN** `SUBMITTED` is at Decision; `REFERRED` and `STATEMENTS_REQUESTED` at Review; `RECOMMENDED` and `ESCALATED` at Approval; `AUTO_APPROVED` and `APPROVED` at Offer; `READY_FOR_BOOKING` and `BOOKING_PENDING_CHECK` at Booking; `BOOKED` at Released
- **AND** every stage before the present one is passed, and every one after it is still to come

#### Scenario: Where a declined application stopped
- **GIVEN** Ramon Cruz's application, declined by the policy, and Nico Villareal's, declined by an approver
- **WHEN** the stages of each are worked out
- **THEN** Ramon Cruz's stopped at Decision and Nico Villareal's at Approval, and no later stage is passed

#### Scenario: A failed booking
- **GIVEN** an application whose booking failed
- **WHEN** its stages are worked out
- **THEN** Booking is marked as stopped

#### Scenario: A status the console does not know has no stages
- **GIVEN** an application whose status is `ON_HOLD`
- **WHEN** its stages are worked out
- **THEN** there are none

#### Scenario: Maria Santos's loan moves along the stages
- **GIVEN** an edition `2.0` system
- **WHEN** Maria Santos applies in the app, signs, and her loan is booked
- **THEN** Marco Bautista's page for it shows Offer as the current stage after she applies, Booking after she signs, and Released once it is booked

#### Scenario: Two columns on a wide screen, one on a phone
- **GIVEN** an approved application in an edition `2.0` system
- **WHEN** its page is opened on a wide screen, and on a phone
- **THEN** on the wide screen the case history is to the right of the decision, and on the phone it is below it and the page does not scroll sideways

### Requirement: The look is served by the console and draws on no other site
Every stylesheet, font and image a page of the console uses SHALL be
served by the console itself.

#### Scenario: The palette and the type are the prototype's
- **GIVEN** Paolo Tan is signed in to the console of an edition `2.0` system, on a wide screen
- **WHEN** he opens Applications
- **THEN** the sidebar's background is the prototype's ink (`#2D2D3D`), the page's type family is Manrope, and an application's reference is set in JetBrains Mono

#### Scenario: No request leaves the console
- **GIVEN** the console of an edition `2.0` system
- **WHEN** the sign-in page, the Applications list and an application's page are loaded
- **THEN** every request the browser makes is to the console's own address
