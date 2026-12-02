# se-admin

The open-source **staff and admin panel** of **SuperEngine**, a trustless
real-money game engine.

> **Status: pre-release foundation.** The tooling, security controls, design
> system, base components, app shell, and router are built. **No page is
> implemented yet.** Nothing here is released or deployed from this repository.

## Why this repository is public

Staff tools operate a platform that holds real money. Open code lets operators,
partners, and auditors check what staff run, and invites review of its security.
The panel's deployment, the backend it talks to, and its data are private and
never appear here. Because everything here is world-readable, strict rules apply
to what may be committed: no secrets, internal hostnames, personal data, or
unpublished backend internals. See [`AGENTS.md`](./AGENTS.md#public-repository).
To report a vulnerability, see [`SECURITY.md`](./SECURITY.md).

## The stack

React 19, TypeScript, Vite, Tailwind CSS v4, Base UI, and the TanStack libraries
(Query, Router, Table, Form, Charts). Tooling: pnpm (one package), Vitest,
oxlint, oxfmt, stylelint, and wireit. Decisions: [`decisions/`](./decisions/).

## The look

A calm, dense "warm paper" interface in light and dark, styled only through
design tokens. See [`DESIGN.md`](./DESIGN.md).

## Quickstart

You need the Node version in [`.node-version`](./.node-version) and pnpm at the
version in [`package.json`](./package.json) (`corepack enable` handles it).

```sh
pnpm hooks                       # once per clone: install the git hooks
pnpm install --frozen-lockfile
pnpm dev                         # the app on a local dev server
pnpm check                       # everything CI runs
```

More:
[`runbook/development/getting-started.md`](./runbook/development/getting-started.md).

## Repository map

| Path         | Holds                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `src/`       | the app: `app/` (composition root), `modules/<domain>/` (domain, application, infrastructure, presentation), `shared/` |
| `tools/`     | repository checks (content scanner, allow-list, workflow lint, ...)                                                    |
| `specs/`     | current behavior and contracts: the source of truth                                                                    |
| `decisions/` | accepted and proposed decisions (ADRs)                                                                                 |
| `runbook/`   | how to develop, secure, and release                                                                                    |
| `DESIGN.md`  | the design language                                                                                                    |
| `.ai/`       | the agent knowledge layer                                                                                              |

## Where to go next

- [`CONTRIBUTING.md`](./CONTRIBUTING.md): how to contribute.
- [`AGENTS.md`](./AGENTS.md): binding rules for AI agents, and a useful
  checklist for humans.
- [`DESIGN.md`](./DESIGN.md): the design language and design system.
- [`specs/`](./specs/), [`decisions/`](./decisions/), [`runbook/`](./runbook/).
- [`SECURITY.md`](./SECURITY.md), [`SUPPORT.md`](./SUPPORT.md),
  [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).

## How to contribute

Open an issue to discuss a change, then a pull request from a fork or a branch.
New behavior starts as a spec; a hard-to-reverse choice becomes an ADR. Read
[`CONTRIBUTING.md`](./CONTRIBUTING.md) first.

## License

MIT, see [`LICENSE`](./LICENSE).

## AI tool adapters and symlinks

`AGENTS.md` is the single instruction source. Tool adapters are pointers only:
`CLAUDE.md` imports `@AGENTS.md`; `.opencode/skills`, `.claude/skills`,
`.omp/skills`, and `.agents/skills` are symlinks to `.ai/skills`;
`.claude/agents`, `.opencode/agents`, and `.omp/agents` are symlinks to
`.ai/agents`.

On Windows, clone with symlink support
(`git config --global core.symlinks true`, Developer Mode enabled). Without it
the symlinks check out as small text files containing the target path; read
`.ai/skills/` and `.ai/agents/` directly.
