# ADR-004: A booking is idempotent end to end

Status: Accepted (2026-11-28)

## Context
Booking a loan changes two things outside lending that cannot be taken
back: an account is opened in core banking, and money is released. The
brief requires that a repeated booking or disbursement request creates no
duplicate account and no duplicate disbursement, that this be explained and
demonstrated, and that at least one failure and retry be shown.

A request can be repeated in three ways: a person presses twice, two people
act at the same moment, or a service fails part of the way and someone
tries again. The third is the dangerous one: a service can do the work and
lose the answer, and the caller cannot tell that from the service having
done nothing.

The prototype guards against repetition with a check of the case's stage
and a key generated at random for each call. Neither stops a second account
when the first call's answer was lost.

## Decision
- R1: A booking has one idempotency key for its whole life. It is created
  when the booking is submitted, stored with it, and never changed; the
  database refuses a change to it.
- R2: Every call to core banking and to the disbursement service carries
  that key, on the first attempt and on every retry. The ports in
  `packages/contracts` require it.
  (Amended 2026-11-28 by change `add-borrower-journey`: this is about a
  call that opens or changes something. A quote carries no key, ADR-005
  R10.)
- R3: A provider is idempotent on the key: a repeated key returns what the
  first call made and makes nothing new, also when two calls with the key
  arrive together. The simulated providers keep what they did under the
  key, one row for each, with a unique constraint; they insert with "on
  conflict on the key, do nothing" and then read the row for the key, so a
  second call makes nothing and returns the first one's work.
  (Amended 2026-11-28 by change `add-borrower-journey`: a simulated
  service that runs on its own, with no database, keeps its keys in a file
  written in one step with the look-up, ADR-005 R8.)
- R4: The providers are called outside any database transaction, one after
  the other: core banking first, and the disbursement service only when the
  core has answered and its answer agrees with the booking (R10). Their
  results are then stored in one transaction that locks the application
  row and first checks, again, everything that was checked before the
  calls: that the application still has the status the act needs, and, for
  a check, that the caller is not the booking's maker.
- R5: Lending stores a loan account, its instalments and a disbursement
  only together, and only when both providers have answered and both
  answers agree with the booking. After any failure it stores none of them.
- R6: In lending, one application has at most one booking, one loan account
  and one disbursement, and a disbursement's key is unique. Each is a
  unique constraint in the database (ADR-002 R7), not only a check in code.
- R7: A failed booking is retried with the same key. A provider that does
  not answer, or whose answer does not agree, is an outcome of the request,
  stored with the application as `BOOKING_FAILED` and answered with the
  application; it is not an error of the request. A fault in lending's own
  storage after the providers answered is an error of the request (500):
  nothing is stored, and the same act can be made again.
- R8: A simulated timeout of a provider that changes something means the
  work was done and the answer was lost. An outage means nothing was done.
- R9: An account's dates are those of the day the core opened it. Every
  call to core banking carries the calendar date of that call; a repeated
  key returns the account as first opened, dates included. The disbursement
  service stamps its own time on a release and returns it for the key ever
  after.
  (Amended 2026-11-28 by change `add-borrower-journey`: a quote opens no
  account and carries no date, ADR-005 R10.)
- R10: Lending checks a provider's answer against the booking as soon as it
  arrives, before anything else is done with it. The core's answer is
  checked before the disbursement service is asked (the same terms, a
  schedule that adds up), so that no funds are requested for an account
  lending would refuse. The disbursement service's answer is checked before
  the loan is stored (the booking's principal, the core's account). An
  answer that does not agree is not stored, and the booking fails saying
  so. An answer that is not well formed is one that does not agree: not an
  account or a release at all, or holding a reference or a name that
  lending does not accept (1 to 100 printable ASCII characters), or a time
  that is not an instant written in UTC. It fails the booking, not the
  request (R7).

## Consequences
Easier: the answer to "what if it is sent twice" is the same in every case,
and it is a property that can be tested: after two concurrent checks, a
repeated submission, an outage, or a timeout after the work was done, there
is never more than one account and one disbursement, and exactly one of
each once the booking is complete.

Harder: the booking service has to treat "the provider did not answer" as a
normal result and store it. A retry repeats both calls even when the first
of them had succeeded, relying on R3.

## Limitations
- The calls to the providers and the write to lending are not one atomic
  step. If the providers succeed and the transaction then fails, an account
  exists in core banking and money has been released while lending shows
  the booking as not made. The next check or retry, with the same key,
  completes it; nothing does so by itself. A production system would add a
  reconciliation job or an outbox.
- Idempotency rests on the provider honouring the key. A real core banking
  system that does not would need a lookup by reference before each retry.
- There is one PostgreSQL instance and no distributed lock. The row lock
  and the unique constraints are sufficient for that, and only for that.
- A key reused with different terms returns the account first opened under
  it. Lending never does this, since a booking's terms are fixed when it is
  submitted and the database refuses a change to them; if it happened, the
  answer would not agree with the booking and would not be stored (R10).
- Nothing marks a booking as in progress. While one check waits for a
  provider, a second one is accepted and calls the providers too. That is
  safe by R3 and R6, and one of the two is told 409; it is also a wasted
  call, and a request that loses the race has still called the providers.
- A result is stored only if the application still has the status the act
  needs. A check whose calls succeeded can therefore lose to a check that
  failed, and its result is dropped: the application shows a failed booking
  while the account exists and the funds are released. The same is true
  after any timeout. A retry completes it; until then the failure says that
  no loan has been recorded, and does not say that nothing happened.
- Lending's check of the core's answer establishes that the answer is
  consistent with itself and carries the booking's terms. It does not
  establish that the provider applied the rules of ADR-001: a provider that
  returned too little interest, consistently, would be stored, and so would
  one whose due dates rise but are not a month apart, whose parts are split
  between instalments in another way, or whose opening date is not the day
  of the call. Checking those would put the formula and the calendar rule
  in lending, against ADR-001 R5. The guard is the simulated core's own
  tests.
- A provider whose answer never agrees leaves a booking that fails on every
  retry, since it returns the same answer for the same key. A booking
  cannot be cancelled in this release, so such a case has no way out but
  correcting the provider, and the account it opened stays at the core.
- A provider's refusal of a request it will not accept is not told apart
  from no answer. Lending never sends terms the simulated core refuses.
- A provider's answer that is well formed and agrees with the booking can
  still be one lending's own constraints refuse: an account reference
  already stored for another loan, for one. That is a fault in storing
  (R7): the request fails, nothing is stored, and the provider has to be
  corrected.
- An armed simulated failure is used up by the next call to that service,
  whichever request makes it. With two requests together, one of them takes
  it, so a demonstration of a failure sends one request.
- A loan booked by a retry on a later day, after core banking timed out,
  carries the dates of the day its account was opened, while its funds were
  released on the day of the retry. The two differ by the length of the
  failure. (After the disbursement service timed out, the account and the
  release both keep the first day, and only lending's own record of the
  booking carries the day of the retry.)
