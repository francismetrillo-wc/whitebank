## Context

See proposal.md for why. An application can be drafted and submitted, every
change to it follows one pattern (lock the row, check, write, write the
history entry, in one transaction), and the history cannot be altered.
`packages/contracts` exists to hold port interfaces and holds none yet.
Nothing in the system calls an external service.

Binding rules this design applies: money is integer centavos and rates are
integer basis points (ADR-001 R1, R2); checks that need the record run in
the service, in the transaction, before the write (ADR-002 R2); refusals are
problem documents (R6); what must not happen twice is a database constraint
(R7). The agent guide adds: every external service is a simulator behind a
port, lending modules never import a simulator, everything a simulator
produces is labelled simulated, and every state change writes its history
entry in the same transaction.

## Goals / Non-Goals

**Goals**
- A decision that can be explained rule by rule and reproduced exactly.
- A policy that can be tested at every boundary without a database, a clock
  or a network.
- An outage that is safe by construction: missing data can refer, and can
  never approve or decline.
- External services that can be replaced without touching the decision code.

**Non-Goals**
- Anything a person does after a referral. The next change.
- Changing the policy at run time. A policy is code, with a version.
- Retrying a failed service automatically.

## Decisions

**The policy is a pure function of a snapshot.** `decide(inputs)` takes one
value holding everything the decision may use and returns the whole result.
It reads no clock, no database and no service. The decision date is in the
inputs. This is what makes a decision reproducible: store the inputs and the
policy's version, and the same call gives the same answer for ever. It is
also what makes every boundary a one-line unit test. Recorded as ADR-003,
because review and booking will rely on the record. Alternative: rules that
read what they need as they go. Easier to write, impossible to replay.

**A policy has a version and is never edited once used.** `v1` is a module
of constants (the scorecard's points, the bands, the limits) and small
functions. A change to any of them is a new module, `v2`. A registry maps
each version to its function and names the current one. A record stores its
version; a replay asks the registry for that version, not for the current
one. Tests replace the registry to prove it.

**The decision is made in three steps, and only the last is a transaction.**
1. Submission, as before: lock, check, set `SUBMITTED`, write the history
   entry, commit.
2. Ask the screening service and the credit bureau, outside any
   transaction, each with a waiting time.
3. In a new transaction: lock the application, check that it may be decided
   now, call the policy, insert the record, set the status, write the
   history entry, commit.
A database transaction is never held open across a call to another service.
If step 2 or 3 fails, the application stays `SUBMITTED` with its submission
recorded, and the decision can be run again. Alternative: one transaction
around everything. Simpler to read, and it would hold a row lock for as long
as a slow service takes.

**A service that does not answer is an input, not an error.** Each port
call ends in one of two values: the answer, or "unavailable" with the reason
(outage or timeout). The policy receives that value and has a rule for it:
no score, refer, name the service. So "an outage refers and never declines"
is a property of a pure function, tested like any other. A record made this
way is marked incomplete, and only an incomplete referral, or an
application whose decision never ran, may be decided again.

**Two requests to decide the same application add one record.** A request
notes the number of the latest record before it asks the services. Inside
the transaction, with the row locked, it checks that number again. If a
record was added in between, the request is refused as a wrong state
(409): the decision it was asked for has just been made. This holds whatever the outcome, including a
second referral while a service is still down.

**Knockouts first, with what is available.** The four knockouts are
evaluated on whatever data arrived. One that fails declines, even when
another service is down. One that cannot be evaluated is recorded as "not
evaluated", never as passed.

**An incomplete decision claims nothing it cannot support.** Without a
service, the policy evaluates the knockouts it can and stops: no score, no
triggers, no recommended terms. The only reasons are the services that did
not answer. The complete picture comes from running the decision again.
Alternative: score what is available and add the triggers that can be
evaluated. It would show a score that the full data might contradict.

**A decline says only why it declined.** A knockout decline lists the
knockouts that failed; a score decline lists `D-SCORE`. Triggers and missing
services are not added to a decline, because they did not cause it.

**An adapter that throws anything is treated as not answering.** A port call
ends as an answer or as "unavailable". An outage, a timeout and an error the
adapter should never raise all become "unavailable", the last one logged.
A fault in a provider can then refer an application; it cannot fail the
request or approve anything.

**The waiting time is three seconds unless configured**
(`PROVIDER_TIMEOUT_MS`, default 3000). The simulators answer at once, so it
is only ever reached when a timeout is being simulated.

**An unverified identity refers.** The screening answer carries whether the
identity was verified. An approval with an unverified identity would be an
approval without knowing the customer, so it is a referral trigger. The
simulated screening service verifies everyone, so this rule is exercised by
tests that put a stand-in service behind the port, not by a seeded
applicant.

**Exact comparisons for debt to income.** "Above 40%" is tested as
`obligations x 100 > 40 x income` on integers, not on a rounded ratio, so
one centavo above the line is above it. The percentage shown to staff is
derived separately, for display only.

**Whole years on the Philippine calendar date.** Age and years with the
employer are counted in completed years on the decision date, which is the
date in `Asia/Manila` at the moment of the decision. The date is part of the
stored inputs.

**The decision record is its own table, append-only like the history.**
One row per decision, numbered per application, with the inputs and the
result as JSON, and the outcome, score, grade and version also as columns
for querying. Triggers refuse `UPDATE`, `DELETE` and `TRUNCATE`. A unique
constraint on application and number stops two records claiming the same
place (ADR-002 R7).

**Ports in `packages/contracts`, adapters in `apps/api/src/simulators`.**
A port is an interface and an injection token. The decision code injects
the tokens and imports nothing from `simulators`. The simulators module is
the only place that binds a token to an adapter, and a lint rule fails the
build if any file outside `simulators` and the application's root module
imports from it. Swapping in a real bureau is a new adapter bound to the
same token.

**Simulators answer from a table in code, keyed by the applicant's
reference.** The same question always gets the same answer. Every answer
carries the provider's name and the mode `simulated`.

**A failure is armed for one call.** A small table holds, for each service,
how its next call will behave. The adapter reads and resets it in one
statement, so exactly one call fails even if two arrive together. A timeout
is simulated by not answering at all; the caller's waiting time is what ends
the wait. Alternative: a switch that stays on until turned off. One
demonstration would then break the next person's.

**Submitting returns the decided application.** The loan officer's request
comes back with the outcome. If the decision could not be stored, the
request fails with a 500 and the application is left `SUBMITTED`: the
submission happened, the decision did not, and the page says so and offers
to run it.

**Statuses and the moves between them live in one table in code.** With
five statuses it is time: `DRAFT` to `SUBMITTED`; `SUBMITTED` to one of the
three outcomes; `REFERRED` to one of the three outcomes when its decision
is run again. Every write of a status checks the table.

**Console: the decision is read, never computed.** The page shows what the
API returned. Running the decision again and setting a simulated service are
forms posting to server actions, so the scripted walk can drive them. Each
action ends by opening a page. When it did not go through, why is in the
address (`?run=refused`, `?set=unreachable`), because a page drawn by the
server is the same with or without a script in the browser. When it did go
through, the address says nothing: an address can be typed or passed on, so
it must never be able to say that something was done. The page shows the new
decision, or the new setting, read from the API, and that is the
confirmation. (The code review found the first version, which had
`?run=done` and `?set=done`.)

**A replay is a read, not an action.** It stores nothing, so "Replay this
decision" is a link to the application page with the record's id, and the
page asks the API for the replay while it is being drawn. Two things follow.
The result cannot be claimed by an address: `?replay=<id>` names a record,
and what is said about it is what the API has just answered. And only a
record of that application is replayed: the id must be one the API has just
listed for it, so a pasted id from another application is "not found".
(First planned as a server action; changed during implementation, because an
action's answer does not reach a page drawn without a script, and putting
"it matches" in the address would let an address say so.)

**The armed-failure notice is part of each page, not of the layout.** A
layout is drawn once and kept while the user moves between pages, so a
notice there would stay after the failure was used, or not appear after it
was armed. Every page under the console is served inside one small wrapper
that draws the notice, and a test fails if a page is added without it.

**A submission forgives a decision made in between.** Submitting stores the
submission, then decides. If another request runs the decision in the moment
between the two, the submission's own decision is refused as "wrong state".
The submission answers 200 all the same: what it asked for, submitted and
decided, is the case. (Found by the code review; before it, that request
answered 409 for a submission that had succeeded.)

**An application is read as of one moment.** The application, its history
and its decisions are separate reads, made in one REPEATABLE READ
transaction, so a response never pairs a status from before a change with
records from after it.

## Risks / Trade-offs

- The scorecard's numbers are invented for this build. → Stated as such
  everywhere they appear; the mechanism, not the calibration, is what is
  being delivered.
- Scores depend on the date, through age and years with the employer. →
  Tests fix the clock. The seeded applicants' results hold from now until
  April 2027, when the first of them completes another year with an
  employer.
- A decision that fails after submission leaves `SUBMITTED` until someone
  runs it again. → Shown on the page with the way to run it; no background
  retry in this release.
- Anyone signed in can arm a failure. → It affects only simulators, for one
  call, and is shown on every page while armed.
- An armed failure is used up by the call that meets it, whatever becomes of
  that request: a request that then loses a race, or fails, has still used
  it. → Accepted; "exactly one call" is about the simulator, not about
  decisions stored.
- A reason's sentence is part of a policy's result, so rewording one changes
  what a replay of an old record returns. → Stated in `reason-codes.ts`: a
  new wording is a new policy version.
- The triggers do not stop the table's owner. → As for the history.

## Migration Plan

One forward migration: `decision_records` with its triggers,
`simulator_settings` with a row for each service, two columns on `products`,
a `simulated` flag on `case_history`, and the wider list of statuses. Its
`down` reverses each. No existing row needs converting: an application
already `SUBMITTED` simply becomes one whose decision can be run.
