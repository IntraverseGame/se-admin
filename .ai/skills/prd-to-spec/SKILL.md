---
name: prd-to-spec
description: Use when given a rough PRD, feature request, or raw requirement. Turns it into a spec update, and an ADR for hard-to-reverse or contested decisions.
---

# prd-to-spec

The agent-executable form of
[CONTRIBUTING.md#development-flow](../../../CONTRIBUTING.md#development-flow).
This repository has no RFCs: a spec carries the behavior, an ADR carries a
decision.

## Prerequisites

- The PRD (external; never commit it wholesale, and never copy private material
  into this public repository).
- Existing specs in `specs/` and decisions in `decisions/`.

## Workflow

1. **Frame:** problem, users (which staff role), scope, non-goals, acceptance
   criteria, security and privacy impact (does it touch a session, personal
   data, a destructive action, money?), and what it logs or emits. List open
   questions, then ask the human with [ask-the-human](../ask-the-human/SKILL.md)
   rather than invent. What the human defers and does not block the spec becomes
   a `<!-- TODO -->`; a blocking gap keeps the spec from being handed off as
   ready.
2. **Locate:** which specs and ADRs are affected? Which parts depend on the
   SuperEngine backend's BFF admin API (name it, do not copy private text; see
   [`specs/admin-api-contract.md`](../../../specs/admin-api-contract.md))?
3. **Route:**
   - small, well-understood → update the spec(s) directly;
   - a hard-to-reverse or contested choice (dependency, structure, security
     control, supply chain, session model) → `decisions/ADR-NNN-<slug>.md` from
     [the ADR template](../../templates/adr.md); status `proposed` until a human
     accepts it.
4. **Write the spec** ([template](../../templates/spec.md)): contract,
   invariants, errors, security, and what it emits. A UI change also names the
   [design-system](../design-system/SKILL.md) chunks it touches.
5. **Check readiness** (definition of ready): spec agreed; acceptance criteria
   written.
6. **Hand off** to the implementer with the list of spec sections and the tests
   expected.

## Constraints

- Specs describe current or accepted behavior, not wishes. Mark what is planned
  versus implemented.
- Mark unknowns with `<!-- TODO -->`; never fabricate versions, scopes,
  hostnames, or contract details.
- Never overwrite an ADR; supersede it with a new one.
- Public repository: run [public-repo-hygiene](../public-repo-hygiene/SKILL.md).

## Expected output

Spec diff (and an ADR when routed there) plus a short hand-off note.

## References

- [ADR-003](../../../decisions/ADR-003-agent-workflow-and-approvals.md),
  [documenter agent](../../agents/documenter.md)
