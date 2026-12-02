# ADR-010 — Flat single-package layout

- Status: accepted
- Date: 2026-12-02
- Supersedes: [ADR-006](./ADR-006-single-app-workspace-layout.md)

## Context

ADR-006 kept a pnpm workspace with one app, `apps/admin`, so that the layout
matched the sibling `se-client-kit` and a `packages/` folder could appear later.
The sibling is a multi-package monorepo because it publishes libraries;
`se-admin` ships one private app and has no second consumer. The workspace
wrapper added a second `package.json`, `--filter` in scripts, `../../` paths in
task inputs, and two tsconfig roots, for a benefit that has not arrived.

## Decision

1. The repository is **one package at its root** (`se-admin`, private, never
   published): `src/`, `public/`, `index.html`, `headers.ts`, `vite.config.ts`,
   `vitest.config.ts`, `tsconfig.json` (the app), and `tsconfig.tools.json` (the
   tooling) sit at the top, with `tools/` beside them.
2. There is **no `apps/` and no workspace**. `pnpm-workspace.yaml` stays only
   because pnpm reads its settings from it: the supply-chain settings
   (`minimumReleaseAge`, `allowBuilds`, `trustPolicy`, `savePrefix`, ...) are
   unchanged and still checked by `tools/check-dependency-allowlist.ts`.
3. Vitest runs two projects from one config: `app` (jsdom) and `tools` (node).
4. If a second consumer ever exists, a new ADR names it and the boundary, and
   the repository is split then; until then, shared code lives under
   `src/shared`.

## Alternatives considered

- **Keep the workspace (ADR-006).** Rejected by the maintainers: complexity
  without a second package.
- **A workspace with a `packages/ui` from day one.** Rejected: no second
  consumer.

## Consequences / tradeoffs

- One manifest, one install, shorter task graphs, and no `--filter`.
- Extracting a package later is a refactor, mitigated by the layer rules of
  [ADR-011](./ADR-011-ddd-and-clean-architecture-in-the-frontend.md), which keep
  `shared` and each module free of the app.
- The layout differs from the sibling repository's.

## References

- [`specs/admin-app.md`](../specs/admin-app.md),
  [`.ai/memories/architecture.md`](../.ai/memories/architecture.md),
  [ADR-001](./ADR-001-toolchain-and-dependency-allow-list.md)
