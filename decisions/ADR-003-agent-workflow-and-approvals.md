# ADR-003 — Agent workflow, approvals, and no AI attribution

- Status: accepted
- Date: 2026-12-02

## Context

People and AI agents both change this repository. Agent-agnostic practices keep
the work reviewable and accountable, and the repository is public, so history
and every post are world-readable. `se-client-kit` uses the same model.

## Decision

1. **Spec-Driven Development.** Specs in `specs/` are the source of truth;
   behavior changes update the spec in the same change. Decisions are ADRs
   (status `proposed` while contested). **There are no RFCs.**
2. **One instruction source.** `AGENTS.md` is canonical. Tool adapters are
   pointers only: `CLAUDE.md` imports `@AGENTS.md`; `.claude`, `.opencode`,
   `.omp`, and `.agents` hold symlinks to `.ai/skills` and `.ai/agents`.
3. **Role agents:** documenter, designer (UI work), implementer, reviewer,
   pr-shepherd, and security-auditor.
4. **Approval gate.** No agent runs `git add`, `git commit`, or `git push` on
   its own. A change is eligible only after a human approves it and then the
   reviewer agent approves it; an approval covers the reviewed diff only. A pull
   request is opened only after a human confirms. The pr-shepherd posts only
   after a human confirms the exact text and never approves.
5. **Asking.** An agent blocked on a decision asks the human through the host's
   structured-question tool; an answer is not an approval.
6. **No AI attribution.** Commits, pull requests, issues, review comments, code,
   and docs name no AI model or agent: no co-author trailer, no "Generated with"
   line, no agent footer. The `commit-msg` hook refuses it; it is never
   bypassed. Tool settings turn off built-in attribution.
7. **Parallel work** uses one branch per task in its own git worktree.
8. **Merging** is a separate control: the `main` ruleset in the repository
   settings runbook.

## Alternatives considered

- **Per-tool instruction files.** Rejected: they drift apart.
- **Let agents commit after tests pass.** Rejected: for a public, security-
  sensitive repository a human must see the diff first.

## Consequences / tradeoffs

- More ceremony per change; in return, reviewability and a clean public history.
- Pointer adapters need symlink support on Windows (documented in the README).

## References

- [AGENTS.md](../AGENTS.md),
  [CONTRIBUTING.md](../CONTRIBUTING.md#development-flow),
  [`.ai/README.md`](../.ai/README.md)
