# Contributing to se-admin

## Welcome and scope

This is the onboarding guide for `se-admin`, the open-source staff and admin
panel of SuperEngine. It is written for engineers (and AI agents) who change
this repository: the development flow, the role agents, branching and pull
requests, and how knowledge is organized.

- Orientation: [`README.md`](./README.md). The design language:
  [`DESIGN.md`](./DESIGN.md).
- Binding rules for agents (and a good checklist for humans):
  [`AGENTS.md`](./AGENTS.md).

This guide links to canonical sources instead of repeating them. When they
disagree, the linked source wins; please fix this file. Please also follow the
[Code of Conduct](./CODE_OF_CONDUCT.md).

**This repository is public.** Everything you write here, including issues, pull
requests, and commit messages, is world-readable. Read
[Public repository](./AGENTS.md#public-repository) before your first change, and
never include secrets, internal URLs, or personal data.

## Prerequisites and quickstart

You need the Node version in [`.node-version`](./.node-version) and pnpm at the
version of `packageManager` in [`package.json`](./package.json)
(`corepack enable` switches to the pinned one). Dependency lifecycle scripts are
off, and pnpm refuses a version published less than seven days ago
(`pnpm-workspace.yaml`).

```sh
pnpm hooks                       # once per clone: install the pre-commit and commit-msg hooks
pnpm install --frozen-lockfile   # install exactly what the lockfile says
pnpm dev                         # the app on a local dev server
pnpm check                       # format, lint, typecheck, tests, allow-list, content scan, workflow lint, design rules, headers (builds first)
pnpm test                        # both Vitest projects: the app (jsdom) and tools (node)
pnpm test:app                    # modules, shell, components
pnpm test:tools                  # the repository tooling's own tests
pnpm preview                     # serve the built bundle with the real security headers
pnpm lint                        # oxlint and stylelint
pnpm format                      # writes: oxfmt formats everything it supports
pnpm check:public                # scan for secrets and private data
pnpm check:design                # the design rules (tokens only)
pnpm audit                       # known advisories
```

Every script is a [wireit](https://github.com/google/wireit) script declared in
`package.json`; unchanged tasks are skipped from the cache in `.wireit/` (not
committed). CI runs with no task cache. `pnpm clean:cache` forgets cached
results. `node_modules` and `.wireit` are per worktree.

More:
[`runbook/development/getting-started.md`](./runbook/development/getting-started.md).

## Repository at a glance

```text
src/          the app: app/ (composition root), modules/<domain>/ (four layers each), shared/, styles/
public/       the pre-paint theme script and the favicon (the only scripts besides the bundle)
tools/       repository checks and their tests (content scanner, allow-list, workflow lint, design rules)
specs/       current behavior and contracts (source of truth)
decisions/   decisions (ADRs); accepted or proposed
runbook/     how to develop, secure, and release
DESIGN.md    the design language
.ai/         agent knowledge layer (memories, skills, agents, templates)
.github/     workflows, issue and PR templates, CODEOWNERS, dependabot
.githooks/   pre-commit and commit-msg
```

The repository is one package at its root
([ADR-010](./decisions/ADR-010-flat-single-package-layout.md)). Inside `src/`
the app is domain-driven with clean architecture
([ADR-011](./decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md)):
modules by domain, never by page, each in four layers with a `wire.ts`; inward
imports only; modules never import each other. See
[`.ai/memories/architecture.md`](./.ai/memories/architecture.md) and the
[`add-a-module`](./.ai/skills/add-a-module/SKILL.md) skill.

## Development flow

The canonical lifecycle for turning a rough product requirement into shipped,
verified code. There are **no RFCs**: a spec carries behavior, an ADR carries a
decision.

A **rough PRD is an input, not a repo artifact.** It lives where the product
team keeps it. Distill it into this repository; never paste it wholesale, and
never copy private material into this public repository.

```text
rough PRD / raw requirement          external: issue tracker / product docs
        │  frame problem, scope, non-goals, acceptance criteria
        ▼
  SPEC   specs/<contract>.md          accepted contract = source of truth
        │
        ▼
  DECIDE  decisions/ADR-NNN-<slug>.md   hard-to-reverse or contested choices
        │                               (status proposed until accepted)
        ▼
  DESIGN  (UI work) component spec, tokens, states   designer agent
        │
        ▼
  IMPLEMENT  code + tests (unit, component, tools)
        │
        ▼
  SYNCHRONIZE  drift-sync code ↔ specs; memories, runbooks, security docs
        │
        ▼
  REVIEW  human review → reviewer agent gate; resolve working memories
        │
        ▼
  COMMIT & MERGE  only after both approvals, when a human asks
```

**Route.** A small, well-understood change updates the relevant spec and is
implemented. A choice that is hard to reverse or contested (a dependency, the
structure, a security control, the session model) becomes an ADR.

**Gates.**

- _Definition of ready_ (before implementation): the problem is framed; the spec
  is agreed; acceptance criteria are written down, including anything the change
  logs or emits.
- _Definition of done_ (before merge): code matches the spec (Spec Drift
  Synchronization); tests pass; memories and runbooks are updated; no secret,
  private data, or personal data is added; security controls are intact;
  `pnpm check` is green; a human approved and then the reviewer agent approved.

**Roles.**

| Role                                                         | Responsibility                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------- |
| Product / PRD author                                         | Owns the rough PRD and acceptance criteria.                         |
| [`documenter`](./.ai/agents/documenter.md) agent             | PRD → specs and ADRs; keeps knowledge in sync.                      |
| [`designer`](./.ai/agents/designer.md) agent                 | Design language, component specs, tokens; reviews UI against them.  |
| [`implementer`](./.ai/agents/implementer.md) agent           | Code and tests written to the spec.                                 |
| [`reviewer`](./.ai/agents/reviewer.md) agent                 | The gate: architecture, security, design system, spec drift, tests. |
| [`pr-shepherd`](./.ai/agents/pr-shepherd.md) agent           | Pull request reviews, follow-ups, and replies on GitHub.            |
| [`security-auditor`](./.ai/agents/security-auditor.md) agent | Read-only audit of this repository; findings never committed.       |

Humans can play any role; the agent definitions describe the expected behavior.

### Using the role agents

The agents are defined once in [`.ai/agents/`](./.ai/agents/) and exposed to
each tool through pointer-only adapters (ADR-003):

| Tool           | Where it finds the agents         | How to invoke                                                      |
| -------------- | --------------------------------- | ------------------------------------------------------------------ |
| Claude Code    | `.claude/agents` → `.ai/agents`   | Ask for it by name ("use the reviewer agent") or `@agent-reviewer` |
| OpenCode       | `.opencode/agents` → `.ai/agents` | `@reviewer` (or switch to the agent)                               |
| OMP            | `.omp/agents` → `.ai/agents`      | Ask for it by name ("use the reviewer agent")                      |
| Codex / others | none (no agent folder)            | "Act as the reviewer defined in `.ai/agents/reviewer.md`"          |

Skills are found through `.claude/skills`, `.opencode/skills`, `.omp/skills`,
and `.agents/skills`, all pointing to `.ai/skills`.

A typical change:

1. **documenter**: frame the PRD, update the spec (and an ADR if needed). A
   human agrees the spec (definition of ready).
2. **designer**, for UI work: the component spec, token changes, and states; a
   human agrees them. It never edits application code.
3. **implementer**: implement to the spec with tests; `pnpm check` green; stop
   and hand the diff to a human.
4. **Human review**: approve or request changes.
5. **reviewer**: run on the human-approved diff; approve or request changes
   (changes go back to step 3).
6. **Stage and commit**: only after steps 4 and 5 approve, and only when a human
   asks. **No agent stages or commits on its own**, and none opens a pull
   request (`gh pr create`) before a human confirms it.

Once the change is a pull request, the **pr-shepherd** works the conversation on
GitHub when asked. It posts under the account your `gh` CLI is logged in as,
only after you confirm the exact draft, and it never approves. A fix it makes
goes through steps 4 to 6 again.

The **security-auditor** runs on request, **before the first publication of the
repository and before each release**, and after a risky change. Its findings go
to a gitignored `.audit/` directory and to a human, never into git.

**Where knowledge lives.**

| Artifact  | Home                                    | Answers                                         |
| --------- | --------------------------------------- | ----------------------------------------------- |
| rough PRD | external (issue tracker / product docs) | What does the product want?                     |
| spec      | `specs/`, `DESIGN.md`                   | What must the system do and look like?          |
| ADR       | `decisions/`                            | Why did we choose this (as a lasting decision)? |
| tests     | beside the code                         | Does the behavior hold?                         |
| runbook   | `runbook/`                              | How do we develop, secure, and release it?      |
| memory    | `.ai/memories/`                         | How does an agent orient quickly?               |

### Asking the human

At any step an agent that hits an open question, a decision still to make, or a
spec gap asks the human instead of guessing. The binding rule is in
[`AGENTS.md`](./AGENTS.md#asking-the-human) and the procedure in the
[ask-the-human](./.ai/skills/ask-the-human/SKILL.md) skill. An answer is not an
approval.

## Branching, commits, and pull requests

**Parallel work.** Several people and agents work in one clone at the same time.
Each task has its own branch in its own git worktree beside the clone
(`git worktree add -b feat/<slug> ../se-admin-worktrees/feat-<slug> origin/main`);
the main checkout stays on `main`. Procedure:
[`runbook/development/parallel-work.md`](./runbook/development/parallel-work.md).

1. Branch from `main`, in a worktree of its own: `feat/<slug>`, `fix/<slug>`,
   `chore/<slug>`, `docs/<slug>`, `refactor/<slug>`.
2. Commit with [Conventional Commits](https://www.conventionalcommits.org/):
   `feat(users): add the players table`. **No AI attribution:** commits, pull
   requests, issues, review comments, code, and docs name no AI model or agent
   as an author. The `commit-msg` hook refuses one; never bypass hooks with
   `--no-verify`.
3. One logical change per PR, which uses `Closes #N` for the issues it delivers.
4. Run `pnpm check` before opening a PR; CI runs the same gates.
5. **Approval gate before staging or committing:** a human reviews and approves,
   then the reviewer agent approves. On `main`, repository rules require a pull
   request, a code owner's approval, resolved review threads, and the `ci-ok`
   check ([settings](./runbook/security/github-repository-settings.md)).
6. Fill in the [PR template](./.github/PULL_REQUEST_TEMPLATE.md) and complete
   the **mandatory Spec-Driven Development actions** in
   [`AGENTS.md`](./AGENTS.md).
7. Reviews focus on the spec, the structure, security, design system, and tests.
   Address or explicitly answer every comment before merging.
8. **Outside contributors:** fork, branch, and open a pull request. Workflows on
   a fork's first pull request need a maintainer's approval to run. Do not
   include secrets or private material; to report a vulnerability, use
   [SECURITY.md](./SECURITY.md), not an issue.

## Code style

Formatting and lint are automated: **oxfmt** formats, **oxlint** lints, and
**stylelint** checks CSS (`pnpm format`, `pnpm lint`; `pnpm check` verifies
both). Do not format by hand or with another tool. The lint configuration also
enforces layering and the code rules of `AGENTS.md` that a linter can express
(no `any`, no non-null assertion, no `console`, a reason on every
`@ts-expect-error`). A lint-disable comment that suppresses nothing is itself an
error. The repository's own TypeScript scripts in `tools/` run with `tsx`.

Conventions: [`.ai/memories/conventions.md`](./.ai/memories/conventions.md). In
short: strict TypeScript, arrow functions, `type` over `interface`, no `any`, no
dangerous DOM sinks, money as strings or `bigint`, **token-only styling**
([`DESIGN.md`](./DESIGN.md)).

## Testing

Levels and rules: [`.ai/memories/testing.md`](./.ai/memories/testing.md); the
authoritative section is [`specs/testing-and-ci.md`](./specs/testing-and-ci.md).
New behavior needs tests; tests are deterministic and hermetic, and fixtures are
synthetic.

## Security for contributors

- No secrets, tokens, internal hostnames, personal data, or private repository
  links, anywhere
  ([public-repo-hygiene](./.ai/skills/public-repo-hygiene/SKILL.md)).
- The git hooks scan what you commit; `pnpm check:public` scans the tree.
- A new dependency needs an ADR
  ([add-a-dependency](./.ai/skills/add-a-dependency/SKILL.md)).
- Never loosen a header, a lint rule, a scanner rule, or a workflow permission
  to go green.
- Details: [`specs/security.md`](./specs/security.md).

## Generated code and contract copies

Never edit generated files; regenerate and commit the output. A copy of the
backend's admin contract (when one exists) changes only in a reviewed pull
request that shows the diff, with its lock entry
([`specs/admin-api-contract.md`](./specs/admin-api-contract.md)).

## Knowledge architecture

| Location        | Holds                                            | Update it when...                                       |
| --------------- | ------------------------------------------------ | ------------------------------------------------------- |
| `specs/`        | Current behavior and contracts (source of truth) | behavior or a contract changes                          |
| `DESIGN.md`     | The design language entry point                  | the language or its rules change                        |
| `decisions/`    | ADRs; status shows accepted or proposed          | you make a hard-to-reverse or contested choice          |
| `runbook/`      | How to develop, secure, release                  | operations or developer workflow change                 |
| `.ai/memories/` | Durable orientation for agents                   | architecture, conventions, security, design, ops change |
| `.ai/skills/`   | Reusable agent workflows                         | a repeatable task's procedure changes                   |
| `.ai/agents/`   | Role definitions                                 | a role's responsibilities change                        |
| `AGENTS.md`     | Binding rules for agents                         | a non-negotiable changes                                |

If you change behavior, update the spec in the same change. If you change
operations, update the runbook. If you make a non-obvious choice, add an ADR.

## Non-Negotiables

See [`AGENTS.md`](./AGENTS.md#non-negotiables); the list is kept there only.

## Getting help

- File bugs and proposals as GitHub issues in this repository (see
  [`SUPPORT.md`](./SUPPORT.md)).
- Security issues: see [`SECURITY.md`](./SECURITY.md).
