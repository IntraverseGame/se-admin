# ADR-002 — UI stack

- Status: accepted
- Date: 2026-12-02

## Context

The panel needs a dense, accessible, data-heavy interface with light and dark
themes, built from a small, auditable set of libraries. The maintainers chose
React, TanStack Query, Table, Form, and Charts, Tailwind CSS, and Base UI, with
the look of the Lighten dashboard of shadcnadmin.com.

## Decision

- **React 19** with TypeScript and **Vite 8**.
- **Base UI** (`@base-ui/react`) for unstyled, accessible primitives; our
  components in `components/ui` style them with **Tailwind CSS v4**, using
  `class-variance-authority` for variants and `clsx` with `tailwind-merge` for
  class merging (the shadcn-style pattern, without importing shadcn code).
- **TanStack Query** for server state, **TanStack Table** for tables, **TanStack
  Form** for forms, and **TanStack Charts** (`@tanstack/charts`, imported from
  `@tanstack/charts/react`) for charts. TanStack Charts reached a stable 1.x in
  2026 (per tanstack.com). `@tanstack/react-charts` is only a compatibility shim
  and is not used.
- **TanStack Router** (`@tanstack/react-router`), added because an admin app
  needs typed routing with validated search parameters. It was not in the
  original list and is recorded here as part of the TanStack set.
- **`lucide-react`** for icons.
- **`@fontsource-variable/geist` and `@fontsource-variable/geist-mono`** for the
  typeface: Geist, the family of the reference design, and Geist Mono, both
  variable weight, upright and italic, under the SIL Open Font License 1.1. The
  woff2 files are bundled by Vite and served from the same origin, so the CSP
  keeps `font-src 'self'` and allows no remote font. Added 2026-12-02 at the
  maintainers' request.

The visual language and token rules are in
[ADR-008](./ADR-008-design-language-and-token-only-styling.md).

## Alternatives considered

- **shadcn/ui components copied in.** Rejected: it pulls in Radix and a
  different primitive set; Base UI was the maintainers' choice.
- **Recharts or another chart library.** Rejected: TanStack Charts matches the
  rest of the stack and is framework-agnostic.
- **React Router.** Rejected: weaker search-parameter typing.
- **Geist from a font CDN.** Rejected: a remote origin, a CSP exception, and a
  third-party request from a staff tool. The self-hosted packages give the same
  face.
- **The system font stack alone.** Rejected by the maintainers: the reference
  look is Geist.

## Consequences / tradeoffs

- A young charting library may change faster than the others; its 1.x
  compatibility promise limits that risk.
- Base UI's styling is entirely ours to maintain.
- Several TanStack packages move on one cadence, which suits Dependabot batches.

## References

- [`specs/admin-app.md`](../specs/admin-app.md),
  [`specs/design-system.md`](../specs/design-system.md),
  [ADR-001](./ADR-001-toolchain-and-dependency-allow-list.md)

## Amendment 2026-12-02

Paths follow [ADR-010](./ADR-010-flat-single-package-layout.md) and
[ADR-011](./ADR-011-ddd-and-clean-architecture-in-the-frontend.md): the
design-system components are in `src/shared/ui` (not `components/ui`), and
TanStack Query, Table, and Form bindings live in a module's `presentation/`
layer.
