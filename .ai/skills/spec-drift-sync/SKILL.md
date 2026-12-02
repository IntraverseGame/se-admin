---
name: spec-drift-sync
description: Use before merging any non-trivial change. Reconciles code with specs, and code and specs with memories, runbooks, and security docs (Spec Drift Synchronization).
---

# spec-drift-sync

## Prerequisites

- The branch diff (`git diff main...HEAD`).

## Workflow

1. List what changed in behavior or contracts: routes, navigation, a module and
   its ports, the layer rules (`.oxlintrc.json`, `tools/lint/` and
   `tools/lint/import-boundaries.test.ts` against ADR-011), data layer,
   a component, a token, headers, the session handling, the admin API contract
   copy, build or release tooling, workflows, scanner rules.
2. For each, find its canonical doc (see the table in
   [AGENTS.md#knowledge-maintenance](../../../AGENTS.md#knowledge-maintenance))
   and compare:
   - code changed behavior → update the spec;
   - spec changed → the code must implement it (or the spec change is reverted);
   - contract changed → generated types and tests updated.
3. Design: tokens in `tokens.css` match
   [`specs/design-system/tokens.md`](../../../specs/design-system/tokens.md) in
   both themes; every component in `src/shared/ui` has its entry in
   [`components.md`](../../../specs/design-system/components.md).
4. Security: the headers in `headers.ts` match
   [`specs/security.md`](../../../specs/security.md); nothing in the diff logs,
   stores, or exposes a secret or personal data; workflows keep their
   permissions and SHA pins.
5. Dependencies: `package.json` and the allow-list in
   `tools/check-dependency-allowlist.ts` agree with
   [ADR-001](../../../decisions/ADR-001-toolchain-and-dependency-allow-list.md).
6. Memories: update `last-verified` on memories you re-checked; fix stale ones.
7. Resolve working memories linked to the branch.
8. Added or resolved a `TODO` marker → check it is still accurate
   (`git grep -n "TODO"`).
9. A document that grew past 200 lines is split into a hub and chunks
   ([docs runbook](../../../runbook/development/docs.md)); links still resolve.
10. Report what was synchronized, or state "no drift" with the evidence.

## Constraints

- Follow the precedence order; if code and spec disagree and the intended
  behavior is unclear, ask the human with
  [ask-the-human](../ask-the-human/SKILL.md) (options: fix the code, fix the
  spec, or write an ADR) — do not guess.

## Useful commands

```sh
git diff --stat main...HEAD
git grep -n "TODO"
pnpm check
```

## Expected output

A drift report plus the doc and code changes in the same PR.

## References

- [ADR-003](../../../decisions/ADR-003-agent-workflow-and-approvals.md),
  [reviewer agent](../../agents/reviewer.md)
