---
name: wb-code-review
description: Review the branch diff for conventions, architecture, security and this project's rules. Use after spec review and manual testing are clean. This is the Port Kit's code-review skill, renamed so it cannot be confused with Claude Code's built-in /code-review.
---
# Code review

Diff: `git diff main...HEAD`. Cite the rule behind every finding. Do not edit code.

- Conventions: ESLint and Prettier pass with no new disables; names say what a thing is; comments explain why, not what.
- Placement: code sits where AGENTS.md "Where to edit" says.
- Decisions: nothing breaks an accepted rule in docs/adr/ (cite as ADR-n Rm).
- Security: input validated by a DTO; a role declared on every route; record-level checks (status, authority limit, maker-checker) in the service, inside the transaction; no secrets or personal data in logs.
- Money: integer centavos and basis points only; no number arithmetic on money (ADR-001).
- Errors: RFC 9457 problem responses with a stable type; no internal message reaches the caller.
- Simulators: reached only through a port from packages/contracts; their output is labelled simulated.
- Data: every schema change has a migration; a database constraint backs every "must never happen".
- Tests: real assertions, nothing skipped or weakened; every refusal path has an HTTP-level test.
- Ownership: could the author explain every line without help? Flag anything clever.
- Non-negotiables from AGENTS.md.

Output: findings ranked most severe first, each with file:line, the rule,
and a suggested fix. Or "Clean."
