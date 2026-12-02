# ADR-006 — Single-app workspace layout

- Status: superseded by [ADR-010](./ADR-010-flat-single-package-layout.md)
- Date: 2026-12-02

## Context

`se-client-kit` is a multi-package monorepo because it ships libraries.
`se-admin` ships one app. Splitting it into packages early adds boundaries to
enforce and build steps without a second consumer to justify them.

## Decision

- The repository is a pnpm workspace with **one app, `apps/admin`**
  (`@intraverse/se-admin`, private, never published). The workspace stays so
  tooling and conventions match the sibling repository.
- Inside the app, layers are enforced by lint and review: `app` → `routes` →
  `features` → `api` and `components/ui` → `lib`. A feature never imports
  another feature.
- A **`packages/` folder is added only when a second consumer exists**, with an
  ADR that names the consumer and the boundary. Until then, shared code lives in
  `components/ui` or `lib`.
- `tools/` holds the repository checks and their tests; it is not a package.

## Alternatives considered

- **UI kit as a package from day one.** Rejected: no second consumer.
- **A single flat project without a workspace.** Rejected: harder to add `e2e/`
  or a package later, and different from the sibling repository.

## Consequences / tradeoffs

- Moving code to a package later is a refactor, mitigated by the layering.
- The layering rules matter more because the app is one unit.

## References

- [`specs/admin-app.md`](../specs/admin-app.md),
  [`.ai/memories/architecture.md`](../.ai/memories/architecture.md)
