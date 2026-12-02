# Getting started

## When to use

The first time you clone the repository, and whenever you add a worktree.

## Prerequisites

- Git, and a GitHub account to open pull requests.
- Node at the version in [`.node-version`](../../.node-version), and pnpm at the
  version of `packageManager` in [`package.json`](../../package.json). With
  Node's Corepack, `corepack enable` selects the pinned pnpm.
- On Windows, git symlink support (`git config --global core.symlinks true`,
  Developer Mode on), so the agent adapters check out as links.

## Steps

```sh
git clone <the repository URL>
cd se-admin
pnpm hooks                       # once per clone: pre-commit and commit-msg hooks
pnpm install --frozen-lockfile   # once per worktree
pnpm dev                         # the app on a local dev server
```

1. Read [`AGENTS.md`](../../AGENTS.md#public-repository) and
   [`CONTRIBUTING.md`](../../CONTRIBUTING.md). This repository is public: never
   commit secrets, internal URLs, or personal data.
2. Create a worktree for your task ([parallel work](./parallel-work.md)).
3. Make the change; run `pnpm check` before review.

Dependency lifecycle scripts are off and pnpm refuses a version published less
than seven days ago. `pnpm install` will therefore not run any package script
and may refuse a very new version; that is intended.

## Verification

```sh
pnpm check
```

All tasks pass. `git config core.hooksPath` prints `.githooks`.

## Troubleshooting

| Symptom                                       | Cause and fix                                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm` version mismatch                       | Run `corepack enable`, or install the pinned version.                                              |
| install refuses a package                     | It is newer than seven days, off the allow-list, or needs a script: see ADR-001.                   |
| `pre-commit` reports a secret or private data | Remove it. A real secret: treat as leaked ([incident response](../security/incident-response.md)). |
| a task seems stale                            | `pnpm clean:cache`, then rerun.                                                                    |
| symlinks are small text files                 | Enable git symlink support and re-clone; or read `.ai/` directly.                                  |

## Escalation

Ask in the issue or pull request, without private details. Security issues:
[`SECURITY.md`](../../SECURITY.md).

## References

- [`CONTRIBUTING.md`](../../CONTRIBUTING.md),
  [ADR-001](../../decisions/ADR-001-toolchain-and-dependency-allow-list.md)
