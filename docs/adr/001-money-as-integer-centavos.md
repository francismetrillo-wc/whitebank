# ADR-001: Money is integer centavos, and the last instalment absorbs the remainder

Status: Accepted (2026-11-27)

## Context
The brief requires principal, interest and schedule amounts to be calculated
and stored exactly, the schedule total to reconcile to principal plus
interest, and the rounding rule to be documented.

The prototype computes a monthly figure as `amount * (1/tenor + rate)` in
floating point. That figure cannot be made to reconcile: ₱120,000 over 36
months does not divide into whole centavos, and binary floating point cannot
represent most centavo amounts at all.

The PRD (principle P2) also says lending never calculates repayment schedules
as a system of record; the core does.

## Decision
- R1: Every monetary amount is an integer number of centavos: `bigint` columns
  in PostgreSQL, integers in API JSON (field names end in `Centavos`), safe
  integers in TypeScript. No floating-point arithmetic is ever done on money.
- R2: Interest rates are integer basis points per month (1.2% is 120).
- R3: Add-on interest for a loan is
  `principalCentavos x rateBp x tenorMonths / 10000`, rounded half up to the
  centavo. It is computed with exact arithmetic and an explicit rounding mode,
  never with JavaScript `number` division.
- R4: Each instalment's principal part is `floor(principal / tenor)` and its
  interest part is `floor(interest / tenor)`. The last instalment takes
  whatever remains of each. The principal parts therefore sum to the
  principal, and the interest parts to the interest, exactly.
- R5: The schedule is calculated by the simulated core banking service behind
  `CoreBankingPort`. Lending modules never calculate one. They store the
  core's account reference and a read-only copy of what the core returned.
- R6: The console formats centavos for display with integer arithmetic only
  and never does arithmetic on a displayed amount.

## Consequences
Easier: reconciliation is an equality check, so a test can assert that the
instalments sum to principal plus interest for any amount, tenor and rate.
Every figure can be explained to the centavo.

Harder: TypeORM returns `bigint` columns as strings, so each money column
needs a transformer with a safe-integer check. Anything that displays money
must go through the formatter. The last instalment can differ from the others
by up to `tenor - 1` centavos on each part, which staff must be told.

## Worked examples
| Loan | Interest | Instalments |
|---|---|---|
| ₱150,000 over 24 months at 1.2% (grade A) | ₱43,200.00 | 24 x ₱8,050.00 |
| ₱120,000 over 36 months at 1.6% (grade C) | ₱69,120.00 | 35 x ₱5,253.33, then 1 x ₱5,253.45 |

In the second example the principal part is ₱3,333.33 for 35 instalments and
₱3,333.45 for the last; the interest part is ₱1,920.00 throughout. Totals:
₱120,000.00 principal, ₱69,120.00 interest, ₱189,120.00 repaid.
