---
description: Worktrees, approvals, scripts, hooks, and pull requests. Read before starting work or opening a PR.
last-verified: 2026-12-02 (initial scaffold)
---

# Development workflow

## Asking the human

Open questions go through the host's structured-question tool
([ask-the-human](../skills/ask-the-human/SKILL.md)). An answer is not an
approval.

## Approvals

No agent runs `git add`, `git commit`, or `git push` on its own. A change is
eligible only after a human approves it and then the reviewer agent approves it;
a pull request is opened only after a human confirms (ADR-003). No AI
attribution anywhere; the `commit-msg` hook refuses it.

## Parallel work

One task, one branch, one worktree beside the clone
(`../se-admin-worktrees/<type>-<slug>`); the main checkout stays on `main`.
Look with `git worktree list` first; leave changes you did not make. Procedure:
[`runbook/development/parallel-work.md`](../../runbook/development/parallel-work.md).

## Day to day

```sh
pnpm hooks                       # once per clone
pnpm install --frozen-lockfile   # once per worktree
pnpm dev                         # the app on a local dev server
pnpm check                       # everything CI runs
pnpm check:public                # the public-content scan alone
```

`pnpm check` is the gate before review. Commit messages follow Conventional
Commits. One logical change per PR; the PR body uses `Closes #N` for the issues
it delivers.

## Mandatory actions per non-trivial change

Spec drift sync, memories, specs and ADRs, runbooks, and security docs; see
[AGENTS.md](../../AGENTS.md#spec-driven-development-mandatory).
