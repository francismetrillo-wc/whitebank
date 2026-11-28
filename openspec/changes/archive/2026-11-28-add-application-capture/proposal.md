## Why

The system can now tell who is acting, but there is nothing to act on. The
brief's second required capability is application capture: a loan officer
creates an application for a seeded applicant on the seeded personal loan
product, amounts and tenors outside the product's limits are rejected,
incomplete applications are rejected, and the data survives a refresh or a
return visit. Every later slice (decision, review, booking) starts from a
submitted application, and every one of them must add to the same case
history, so that history starts here too.

## What Changes

- One seeded product, Personal Loan: ₱20,000.00 to ₱500,000.00, 6 to 36
  months.
- Five seeded applicants, all synthetic: Maria Santos, Joel Reyes, Ramon
  Cruz, Nico Villareal and Rafael Gomez, each with a date of birth, an
  employer, and a monthly income and monthly obligations on file.
- A loan officer can create an application for one of them. A new
  application is a draft and may be partial.
- A loan officer can change a draft, and submit it. Submitting needs the
  amount, the tenor, the declared income, the obligations and three
  consents (credit bureau check, data processing, terms and conditions).
  A submitted application can no longer be changed.
- An amount or tenor outside the product's limits is refused whenever it is
  saved or submitted, naming the field and the limit. An incomplete
  application is refused at submission, listing every missing item.
- A loan officer can list applications and open one. What is shown is what
  is stored: nothing lives only in the browser.
- Every change to an application (created, edited, submitted) adds an entry
  to its case history: who, what, when, the status before and after, and for
  an edit the old and new values. The entry is saved in the same database
  transaction as the change, and can never be altered or removed.
- Only loan officers can use any of this. Every other role, and a caller
  with no session, is refused by the API.
- The staff console gets an applications list, a new-application form, and
  an application page with the draft form, a submit button that asks for
  confirmation, and the case history. Refusals are shown next to the field
  they concern.
- New refusal types: not found (404), wrong state (409), outside product
  limits (422), application incomplete (422), unknown applicant or product
  (422).

Out of scope: the automated decision (the next change; until then a
submitted application simply waits), any role other than the loan officer
seeing an application (added by the slices that give them something to do),
creating or editing applicants and products, documents, OCR and payslip
verification, the borrower's own channels, withdrawal and expiry of
applications.

PRD requirements covered in part: LND-INT-005 (staff-assisted intake),
LND-INT-003 (save and resume; no expiry), LND-INT-006 (the three consents
are required; submission records when they were given and the version of the
terms, fixed at 3.2, the version named on the prototype's consent form; the
channel is not stored, because there is only one), LND-PC-002 (amount and
tenor ranges are enforced from stored product data; there is no
configuration screen),
LND-WF-011 (activity history with before and after values), LND-NFR-007
(tenant identifier on every record), LND-NFR-009 (role-based access).

Deferred: LND-INT-007 (duplicate application detection) is deliberately not
built, see the assumptions. LND-INT-001, 002, 004, 010 and 011 (borrower and
bulk intake), LND-PC-003 (configurable form fields), LND-DOC-001 to 007.

Assumptions where the brief is silent:
- "Incomplete" is judged at submission, not when a draft is saved. A draft
  needs only an applicant and a product.
- Limits are enforced on a draft as well as at submission, so a stored
  application never holds an amount or tenor the product does not allow.
- Amounts are accepted to the centavo. ₱19,999.99 is refused for being below
  the minimum, not for having centavos.
- Declared income must be more than zero. A zero is refused as soon as it is
  entered, as a malformed value (400), not left to be caught at submission.
  Obligations may be zero, but must be stated: "none" and "not yet entered"
  are different answers.
- A value that is not well formed (not a whole number, negative, absurdly
  large, an unknown field) is a 400. A well-formed value that breaks a
  lending rule is a 422. An amount or tenor of zero is well formed and
  outside the product's limits, so it is a 422.
- An applicant may have any number of applications. The prototype refuses a
  second open application for the same person and product; this build does
  not, because reviewers and the demo must be able to run the same flows
  again without resetting the database.
- Any loan officer may edit or submit any draft, not only the one who
  created it. There is one loan officer in the seeded data.
- Two people saving the same draft at the same moment: the later save wins.
  Two submissions at the same moment: exactly one succeeds.
- Income and obligations on the applicant's record are only a starting
  point for the form. The application stores what the officer declared, and
  the decision will use the application's own figures.
- Nico Villareal's obligations on file are ₱30,100.00, which is 43% of his
  ₱70,000.00 income. The prototype describes him as referred for a debt to
  income of 43%, but its own income and obligation figures for him give 26%.

## Capabilities

### New Capabilities
- `loan-applications`: the seeded product and applicants, creating, editing
  and submitting a personal loan application, the product limits and
  completeness rules, who may see and change an application, and the
  console pages for it.
- `case-history`: the permanent record of everything that happens to an
  application: what is recorded, that it is saved with the change it
  describes, and that it cannot be altered.

### Modified Capabilities

None. `staff-access` is unchanged: the new routes declare their roles under
its existing rules.

## Impact

- `apps/api`: new `applications` module (applicants, product, applications,
  the limit and completeness rules) and new `case-history` module; one
  migration creating `products`, `applicants`, `applications` and
  `case_history`; seeded product and applicants in `demo-data`; the problem
  format in `common/` gains field-level details on business refusals and the
  new problem types.
- `apps/backoffice`: applications list, new-application page, application
  page, their server actions, peso input parsing, navigation for the loan
  officer, and a page shown when the API says a role may not see something.
  New dependencies, as the reference stack names them for forms: `zod`
  `^4.6.7`, `react-hook-form` `^7.92.0` and `@hookform/resolvers` `^7.0.9`,
  which connects the two. For one component test in a simulated browser,
  development only: `jsdom` `^31.0.1`, `@testing-library/react` `^16.3.3`,
  `@testing-library/dom` `^10.4.2` and `@testing-library/user-event`
  `^14.6.13`.
- `README.md`: what is built, the seeded applicants, the new routes.
- `docs/ai-evidence-log.md`: an entry for this change.
- No change to the ADRs. This change applies ADR-001 R1 and ADR-002 R1, R2,
  R4, R5 and R6.
