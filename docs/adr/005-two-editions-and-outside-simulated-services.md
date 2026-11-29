# ADR-005: Two editions from one codebase, and outside systems simulated as processes of their own

Status: Accepted (2026-11-28)

## Context

The first build ("edition 1.0") carries a personal loan from a staff
member's form to a booked loan. The PRD's flows begin and end in other
systems: the application arrives from the borrower's app, a fraud check and
an income check run, the borrower accepts and signs, and the funds reach
the borrower's account. The engineer decided to show those steps by adding
the systems around lending as simulations that run on their own, and to
keep edition 1.0 running beside the result, unchanged, so that a reviewer
can use either.

The brief sets the limits: "Build every external service as a simulation
within your own solution, and do not call a real provider's API", and
"This challenge is strictly web only: do not build a mobile app".

Three earlier rules were written when there was less to cover, and this
decision has to say how they read now: ADR-002 R6 lists the statuses of a
refusal; ADR-004 R2 and R9 say what every call to core banking carries;
ADR-004 R3 says how a simulated provider keeps what it did.

## Decision

- R1: The lending API runs as one of two editions, `1.0` or `2.0`, read
  once at start-up from `EDITION`. It is `1.0` when the variable is unset,
  so that a forgotten variable gives the proven behaviour. Any other value
  stops the start. Both editions are the same code and the same database
  schema; each running system has its own database.
- R2: One provider, `Edition`, reads the variable. Everything else asks it.
  In edition 2.0 and not in 1.0: the current policy is v2; a decision also
  asks the fraud check and the customer profile service; the channel routes
  and the offer route exist; the channel identity is seeded and its
  credential accepted; an approval is followed by an offer; an application
  carries its offer, documents and checklist; a booking starts from
  `READY_FOR_BOOKING` and carries a receiving account; a committed change
  is announced on a database notification channel, and the stream of
  changes for staff exists; the staff console is framed and dressed after
  the project's prototype, with views of each role's own list, counts of
  the rows listed and the stages of an application; a loan officer may
  ask a referred applicant for bank statements, which the borrower gives
  in the app and the customer profile service analyses, the application
  waiting meanwhile in a status of its own (`STATEMENTS_REQUESTED`). That
  is the whole list. Adding to it is a change to this rule.
  (Amended 2026-11-29 by change `add-live-console-updates`: the
  announcement of a committed change and the stream of changes.)
  (Amended 2026-11-29 by change `match-prototype-look`: the console's
  frame and look. The console has no setting of its own for this: it
  reads the edition from the API's health answer, as it does for the
  edition mark, and an API that states no edition gets the console of
  edition 1.0. The look decides nothing: a view, a count and a stage are
  read from what the API returned, ADR-002 R4.)
  (Amended 2026-11-29 by change `add-statement-request`: the request for
  bank statements, its status and its analysis. Whether the statements
  bear out a declared income is decided in lending, by policy v2's
  tolerance; the service's figures are stored as given, ADR-001 R5.)
- R3: A route that exists only in edition 2.0 is answered in edition 1.0
  with status 404 and `/problems/not-found`, before the caller's role is
  looked at, so that 1.0 does not reveal what it lacks.
- R4: Edition 1.0's behaviour does not change. Every test written before
  this decision runs at edition 1.0 and still passes with what it expects
  unchanged. Such a test is edited only to take in something new (a route
  added to a table it reads, an argument a helper gained), never to expect
  something else of edition 1.0. What edition 2.0 adds to an answer about
  an application or an applicant is returned in edition 2.0 only. The one
  thing added to edition 1.0 is that its health answer states its edition,
  which is how the two systems are told apart. A requirement written
  before this decision describes both editions unless a later requirement
  says that it applies in its place in edition 2.0. A fault found in what
  edition 1.0 does is corrected, in the code both editions share, and the
  correction is recorded in the evidence log with the test that holds it:
  what this rule forbids is edition 2.0 altering edition 1.0, not edition
  1.0 being put right.
  (Amended 2026-11-29 by change `fix-what-qa-found`: the last sentence.)
- R5: The borrower's app reaches lending as one seeded identity,
  `whitebank.app`, with the role `CHANNEL_APP`, by a service credential
  sent as a bearer token and compared in constant time. It is not a staff
  role: a route open to "any staff member" does not admit it, and it has no
  password and cannot sign in. It may call the channel routes and nothing
  else, and no staff role may call those (ADR-002 R1 holds: every route is
  authenticated and declares who may call it).
- R6: A system outside lending is simulated as a process of its own in
  this repository: the borrower's app, its loan microservice, a customer
  profile service, a fraud check and an e-signature service. None calls a
  real provider. Lending reaches the three services only through a port in
  `packages/contracts` and an adapter bound in the simulators module
  (ADR-003 R8). The adapter turns what happened into what lending already
  understands: status 503 is an outage, a deadline passed is a timeout,
  and anything else that is not a well-formed answer is an error.
- R7: Each outside service can be set to fail its next call, once. An
  outage answers 503 at once and does nothing. A timeout does the work the
  call asked for and gives no answer (ADR-004 R8). Health and the control
  itself never use the setting up, and nor does a read made only to show
  a screen, which its caller marks as one: a failure is set for a step,
  and a page that refreshes itself is not a step.
  (Amended 2026-11-29 by change `keep-failures-for-their-step`: a read
  made to show a screen.)
- R8: An outside service that keeps state keeps it in one file, read at
  start and written whole, in one synchronous step with the look-up of the
  key. For a service with no database this stands for the unique
  constraint ADR-004 R3 asks of a simulated provider. Its limit is one
  process for each service.
- R9: Lending never records a fact about another system on a caller's
  word. An agreement is signed when the e-signature service says so; an
  income on file is what the customer profile service returns. The loan
  microservice holds the channel credential and no lending rule: it sends
  what the borrower chose and relays lending's answer.
- R10: A call to core banking that opens or changes nothing, a quote,
  belongs to no booking and carries neither a key nor a date. ADR-004 R2
  and R9 apply to calls that open or change something.
- R11: An act that needs an outside service's answer in order to be
  recorded at all, that got none, and that stored nothing, is refused with
  status 503 and `/problems/service-unavailable`, and is safe to repeat.
  This is the one use of 503; where an act can end in a stored outcome
  (a referral, a failed booking), it still does (ADR-003 R6, ADR-004 R7).

## Consequences

Easier: F1 and F2 can be shown whole, from the borrower's screen to the
borrower's balance, with every hand-over between systems visible and every
one of them able to fail. Edition 1.0 is never at risk, because nothing it
runs reads the switch except to stay as it is. A real provider later
replaces an adapter, as before.

Harder: there are two systems to start and to test, and a behaviour now
has to be read as "in which edition". The switch is a place where a
mistake could leak 2.0 into 1.0; R2 keeps it to one provider and R4 to a
test suite that would notice.

## Limitations

- The borrower's sign-in is simulated: the page names the customer it acts
  as, and the loan microservice believes it. There is no authentication
  between the simulated services. Every port is published on 127.0.0.1
  only. None of this is fit for a shared or hosted copy.
- The file store is safe for one process only, and a crash between two
  services' steps (an account credited, a release not yet recorded) is
  repaired by the retry, which repeats both with the same key.
- A failure set at a service is used by whichever call comes next, so a
  demonstration sets it immediately before the step it is for.
- The outside packages are plain JavaScript on Node's standard library,
  outside the reference stack, on purpose: they stand for systems that are
  not lending. Lending itself stays on the reference stack.
