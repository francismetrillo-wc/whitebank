# ADR-003: A decision is a pure, versioned function of a stored snapshot

Status: Accepted (2026-11-28)

## Context
The brief requires every decision to be stored with its inputs, its rule or
scorecard version and its outcome, and to be reproducible later. It also
requires every external service to be simulated behind its own interface,
and a meaningful failure case. The PRD says a provider outage must degrade
to a referral, not a rejection.

The prototype decides with a function that reads live configuration and
seeded results, and stores only the outcome. Nothing could be replayed, and
its handling of a bureau outage is one flag checked in one place.

Referral review, approval and booking will all read the decision. They need
to trust that what it says is what was decided, and why.

## Decision
- R1: A policy is a pure function. It takes one value holding everything a
  decision may use and returns the whole result. It reads no clock, no
  database and no service, and it has no state.
- R2: Everything time-dependent is an input. The decision date is in the
  snapshot; the policy never asks what today is.
- R3: A policy has a version and is never edited once a decision has been
  made with it. A change of any number or rule is a new version beside the
  old one. A registry maps each version to its function.
- R4: Every decision is stored as a record holding the snapshot, the policy
  version and the full result. Records are only ever inserted: the database
  refuses UPDATE, DELETE and TRUNCATE on them.
- R5: Replaying a record runs the record's own policy version on the
  record's own snapshot and must give the stored result. This is tested for
  every outcome, and with a newer policy current.
- R6: External services are asked before the decision and outside any
  database transaction. A service that does not answer (an outage, a
  timeout, or an error it should never raise) becomes a value in the
  snapshot, "unavailable", not an exception.
- R7: Missing data can refer. It can never approve, and it can never by
  itself decline. The policy has an explicit rule for "unavailable", and the
  database refuses an approval record that is incomplete or unscored.
- R8: Lending code reaches a service only through its port in
  `packages/contracts`. Only the simulators module binds a port to an
  adapter, and a lint rule fails the build if anything else imports one.

## Consequences
Easier: every rule and every boundary is a unit test with no set-up; a
decision can be explained by pointing at its record; an outage is an
ordinary test case; a real provider is one new adapter.

Harder: the snapshot must be assembled completely before the policy runs,
so the service does two phases (gather, then decide) instead of one. A
policy cannot fetch something it forgot to ask for. Old policy versions stay
in the code for as long as their records must be replayable.

A record is reproducible only against the snapshot it stored. If a provider
later corrects its data, the record still shows what was known then, which
is the point.
