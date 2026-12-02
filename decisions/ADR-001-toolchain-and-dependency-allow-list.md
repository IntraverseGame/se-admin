# ADR-001 — Toolchain and dependency allow-list

- Status: accepted
- Date: 2026-12-02

## Context

`se-admin` is a public repository for a staff panel of a real-money platform.
Every dependency runs with staff privileges in the browser or in the build, and
the repository is a supply-chain target. `se-client-kit`, the sibling public
repository, already runs a hardened toolchain; we reuse its practices so a
contributor moves between them without relearning.

## Decision

1. **Toolchain.** pnpm 12 workspaces, Node 24 (pinned in `.node-version`), the
   package manager pinned in `packageManager`, TypeScript 7, Vite 8, Vitest,
   oxlint, oxfmt, stylelint (CSS), tsx (the `tools/` scripts), and wireit for
   task orchestration and caching. No changesets: nothing is published to npm.
   The app is private.
2. **Supply-chain settings** in `pnpm-workspace.yaml`: `minimumReleaseAge` of 7
   days (strict), lifecycle scripts off (`allowBuilds` with no `true` entry,
   `strictDepBuilds`), `trustPolicy: no-downgrade`, and an empty `savePrefix`
   (exact versions).
3. **Allow-list.** Every dependency of every `package.json` must be on the list
   below; `tools/check-dependency-allowlist.ts` fails `pnpm check` and CI
   otherwise. Adding to the list needs an ADR.

   Runtime: `react`, `react-dom`, `@base-ui/react`, `@tanstack/react-query`,
   `@tanstack/react-table`, `@tanstack/react-form`, `@tanstack/react-router`,
   `@tanstack/charts`, `tailwindcss`, `clsx`, `tailwind-merge`,
   `@fontsource-variable/geist`, `@fontsource-variable/geist-mono`,
   `class-variance-authority`, `lucide-react`.

   Development: `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `vitest`,
   `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`,
   `@testing-library/user-event`, `typescript`, `@types/react`,
   `@types/react-dom`, `@types/node`, `oxlint`, `oxfmt`, `stylelint`, `tsx`,
   `wireit`.

4. Libraries use named exports and have no import-time side effects; imports go
   through a package's public entry point.
5. Dependabot proposes updates with a 7-day cooldown that matches
   `minimumReleaseAge`; `pnpm audit` runs weekly; `dependency-review` runs on
   pull requests.

## Alternatives considered

- **npm or yarn.** Rejected: pnpm gives `minimumReleaseAge`, strict build
  control, and the same setup as the sibling repository.
- **ESLint and Prettier.** Rejected: oxlint and oxfmt are what `se-client-kit`
  uses and are faster; one toolchain across repositories.
- **No allow-list, rely on review.** Rejected: a dependency slipping in through
  a large diff is the likely failure; a failing check makes it visible.

## Consequences / tradeoffs

- Contributors cannot add a package casually; the ADR is the price of a bigger
  attack surface.
- The 7-day delay means we sometimes wait for a fix; a documented, scoped
  exception needs its own ADR.
- Lint enforces the allow-list at import time (`tools/lint/packages.ts`), and
  the dependency check enforces it at install time; both must agree.
- Two sibling repositories must keep their tooling conventions aligned by hand.

## References

- [`specs/security/supply-chain-and-workflows.md`](../specs/security/supply-chain-and-workflows.md#supply-chain),
  [`add-a-dependency`](../.ai/skills/add-a-dependency/SKILL.md),
  [ADR-006](./ADR-006-single-app-workspace-layout.md)

## Amendment 2026-12-02

[ADR-010](./ADR-010-flat-single-package-layout.md) makes the repository one
package at its root, so "pnpm workspaces" above reads "pnpm, one package", and
`apps/admin` no longer exists. The allow-list is the data file
`tools/allowed-dependencies.json` (read by
`tools/check-dependency-allowlist.ts`); the `workspace` entry is empty. The
settings in `pnpm-workspace.yaml` are unchanged. The two Geist font packages are
on the runtime list ([ADR-002](./ADR-002-ui-stack.md)).
