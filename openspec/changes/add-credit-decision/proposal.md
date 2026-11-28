## Why

A submitted application currently waits, because nothing decides it. The
brief's third required capability is the automated decision: deterministic
knockout rules run before any score, a scorecard on simulated bureau data
sorts each application into approve, refer or decline, every decline and
referral carries readable reason codes, and the decision is stored with its
inputs and its rule version so that it can be reproduced later. The brief
also asks for a meaningful failure case and for every external service to be
a simulation behind its own interface. This change delivers all of that, and
with it the first complete flow, F1: application, decision.

## What Changes

- **Submitting an application now decides it.** The status goes from draft
  to `AUTO_APPROVED`, `REFERRED` or `DECLINED` in the same request.
  `SUBMITTED` remains only as the brief state in between, visible if the
  decision could not run.
- **Policy v1**, in this order:
  1. Knockouts, any of which declines without a score: age outside 21 to
     65, a sanctions match, an existing default, debt to income above 50%.
  2. A scorecard: a base, plus points for the bureau file and score, the
     debt to income, and years with the employer, minus points for a recent
     missed payment.
  3. Bands: 700 and above approves, 600 to 699 refers, below 600 declines.
  4. Referral triggers that refer an application the score would approve:
     an identity that is not verified, a thin bureau file, debt to income
     above 40%, an amount above the product's automatic approval limit.
  5. A bureau or screening service that did not answer refers, whatever
     else is known.
- **Reason codes.** Every decline and referral carries at least one stable
  code with a sentence a person can read.
- **A decision record** for every decision: the inputs as they were (the
  application's figures, the applicant's facts, the product's limits and
  rates, and what the bureau and the screening service answered), the policy
  version, every rule's result, the score and how it was made up, the
  outcome, the reason codes, the terms the system recommends, and the grade
  and rate that apply. A record is never changed or removed. Replaying a
  record re-runs its policy version on its stored inputs and must give the
  same result, even after a newer policy has become current.
- **Two simulated services behind ports**: a credit bureau and a screening
  service (KYC and sanctions). Each answers deterministically for each
  seeded applicant and labels what it returns as simulated. The decision
  code depends only on the port interfaces.
- **The failure case.** Either service can be made to fail on its next call,
  as an outage or a timeout. A decision made without a service is a
  referral with its own reason code. A missing service never causes a
  decline and never allows an approval.
  When the service is back, the loan officer runs the decision again: a new
  record is added and the first is kept.
- **The product** gains an automatic approval limit (₱300,000.00) and a
  monthly add-on rate for each grade (A 1.20%, B 1.40%, C 1.60%).
- **Case history** gains entries made by the system, labelled simulated
  when they rest on a simulated service.
- **Console.** The application page shows the decision: outcome, score and
  grade, reason codes, each rule's result, the recommended terms, the policy
  version, and that the services are simulated. It offers "replay" and, when
  allowed, "run the decision again". A simulation page lets any signed-in
  user arm a failure, with a banner while one is armed.

Out of scope: the referral review, the recommendation, the override reason
and the approval (the next change), booking, any role other than the loan
officer seeing an application, a screen to edit the policy, a machine-learned
model, fraud signals, income verification and documents.

PRD requirements covered: LND-AIS-004 (cold-start mode: bureau score plus an
expert scorecard and rules), LND-DEC-007 (standard reason codes on every
decline, here on every referral too), LND-NFR-011 (every decision
reproducible from stored inputs and rule version).

Covered in part: LND-NFR-005 (a provider outage degrades to referral, not
rejection; a submission is stored before its decision is attempted, so a
failed decision does not lose it; other component failures are not
addressed), LND-DEC-002 (knockout, referral trigger and derived variable; no
warnings or pricing adjustments), LND-DEC-005 (score thresholds and a
maximum auto-approval amount, fixed in the policy and the product, not
configurable), LND-DEC-006 (four of the listed triggers: grey-zone score,
amount above the auto-approval limit, an identity flag, thin file; debt to
income is this build's own addition), LND-AIS-001 (score,
grade, recommended terms and reason codes; no probability of default),
LND-AIS-003 (the score's make-up is stored and shown), LND-IH-001 (one
contract per service, so a provider can be swapped), LND-IH-003 (a timeout
and a fallback rule; no retries or circuit breaker), LND-IH-007 (simulated
providers with deterministic personas, outages and timeouts; two services,
no malformed replies), LND-IH-008 (simulated output labelled in the
interface, the decision record and the history), LND-CMP-005 (screening
before a decision; no escalation), LND-CMP-010 (decision records and history
cannot be altered).

Deferred: LND-DEC-001, 003, 004, 008 and 009 (rules editor, published rule
sets, test harness, external engine, champion and challenger), LND-AIS-002
and 005 to 010 and 012 (machine-learned models), LND-IH-002 and 004.

Assumptions where the brief is silent:
- The scorecard's points and the persona data are this build's own. They
  are set so that, on the dates of this challenge, Maria Santos scores 742
  (grade A, approved) and Joel Reyes 612 (grade C, referred), as in the
  PRD's two flows.
- Debt to income is existing monthly obligations over declared monthly
  income. The instalment of the loan applied for is not included.
- Exactly 40% does not trigger a referral and exactly 50% is not a
  knockout: the rules say "above".
- Age and years with the employer are counted in whole years on the date of
  the decision in the Philippines.
- An applicant the bureau has no file for is treated as a thin file.
- The recommended terms are the requested terms, reduced to ₱100,000.00
  for a thin file and to the automatic approval limit for a large amount.
  ₱100,000.00 for Joel Reyes is the PRD's figure.
- When a service fails, the decision is not retried automatically. The loan
  officer runs it again. A failure switch applies to one call and then
  resets, so one demonstration cannot break the next.
- Anyone signed in may arm a simulated failure. It is a demonstration
  control over simulators, not a lending action.
- A knockout from data that is available still declines when another
  service is down: an outage never causes a decline, but it does not prevent
  one either.
- A decision made without a service evaluates the knockouts it can and
  nothing else: no score and no triggers, so it claims nothing the missing
  data might contradict.
- A decline carries only the codes that caused it. A referral lists every
  reason it can support, in a fixed order.
- An identity the screening service could not verify refers an application
  that would otherwise be approved.
- An error a service should never raise is treated as the service not
  answering.
- Grades D and E have no rate. A score below 600 is always declined, so no
  loan is ever priced at them.

## Capabilities

### New Capabilities
- `credit-decision`: the policy, the outcome and its reason codes, the
  decision record and its replay, running a decision again, and the console's
  view of a decision.
- `simulated-services`: the ports for the credit bureau and the screening
  service, their simulators, how simulated output is labelled, and the
  controls that make a simulator fail.

### Modified Capabilities
- `loan-applications`: submitting an application now decides it, so the
  status after submission and three console scenarios change; the product
  gains its automatic approval limit and rates.
- `case-history`: entries made by the system, and the simulated label.

## Impact

- `packages/contracts`: the two port interfaces and the shapes they exchange.
- `apps/api`: new `decisioning` module (the policy as pure functions, the
  decision service, the record, the replay), new `simulators` module (two
  adapters and their failure switches); `applications` gains three statuses
  and hands over to the decision on submit; one migration (decision records
  with their own append-only triggers, simulator switches, two product
  columns, a simulated flag on the history, the wider status list); one new
  setting, for how long a service is waited for; a lint rule that stops
  lending code importing a simulator.
- `apps/backoffice`: the decision on the application page, replay and
  run-again actions, the simulation page and banner.
- `README.md`, `docs/ai-evidence-log.md`. A new ADR, ADR-003, recording how a
  decision is made reproducible, since later changes rely on it.
