# Working in parallel (worktrees)

## When to use

Before starting any task, and whenever more than one person or AI agent works in
this clone at the same time. Work is separated by git worktrees.

## Prerequisites

- A clone with `origin` configured, and `pnpm hooks` run once in it (the hooks
  setting is shared by every worktree of the clone).

## Steps

### 1. Look before you start

```sh
git worktree list     # every checkout of this clone and the branch it holds
```

| You see                                     | It means                     | Do                                                    |
| ------------------------------------------- | ---------------------------- | ----------------------------------------------------- |
| A worktree already holds your task's branch | The task was started before. | Continue there. Do not create a second one.           |
| Uncommitted changes you did not make        | Someone's work in progress.  | Leave them. Ask before changing, resetting, cleaning. |

### 2. One task, one branch, one worktree

```sh
git fetch origin main
git worktree add -b feat/<slug> ../se-admin-worktrees/feat-<slug> origin/main
cd ../se-admin-worktrees/feat-<slug>
pnpm install --frozen-lockfile
```

Worktrees live beside the clone, in
`../se-admin-worktrees/<branch with / as ->`, never inside it. Work only in your
task's worktree; the main checkout stays on `main`. Never edit, reset, or clean
another worktree. `node_modules` and `.wireit` are per worktree; pnpm's store is
shared, so installing is fast.

`core.hooksPath` is relative: a worktree on a branch cut before the hooks
existed has no `.githooks/` and runs no hook, silently. Base new branches on a
current `origin/main`. Never bypass a hook with `--no-verify`.

### 3. Finish a task

A human decides when to clean up; an agent cleans up only when asked. From the
main checkout:

```sh
git pull --ff-only
git worktree remove ../se-admin-worktrees/feat-<slug>   # refuses with uncommitted changes
git branch -d feat/<slug>
git fetch --prune
```

After a **squash merge**, `git branch -d` says `not fully merged`: check that
the pull request is merged, then use `git branch -D`. For an abandoned task `-D`
throws the commits away, so make sure nothing on it is wanted. Deleting the
remote branch is a `git push` and needs the same approval as any push.

## Verification

```sh
git worktree list     # your task has exactly one worktree
```

## Troubleshooting

| Symptom                         | Cause and fix                                        |
| ------------------------------- | ---------------------------------------------------- |
| `branch is already checked out` | Another worktree holds it; continue there.           |
| hooks do not run                | Run `pnpm hooks`; check the branch has `.githooks/`. |
| `worktree remove` refuses       | Uncommitted changes; ask the owner, do not force.    |

## Escalation

Ask the human who owns the task before touching a worktree you did not create.

## References

- [AGENTS.md](../../AGENTS.md#parallel-work--worktrees),
  [CONTRIBUTING.md](../../CONTRIBUTING.md#branching-commits-and-pull-requests)
