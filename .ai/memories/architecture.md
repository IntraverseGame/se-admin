---
description: Layering of src/, the module structure, the import direction, and the data flow. Read before changing structure.
last-verified: 2026-12-02 (DDD restructure)
---

# Architecture

Decisions: [ADR-010](../../decisions/ADR-010-flat-single-package-layout.md) (one
package at the root) and
[ADR-011](../../decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md)
(domain-driven design and clean architecture). Spec:
[`specs/admin-app.md`](../../specs/admin-app.md).

## State of the code

The foundation and one reference module exist; **no feature page is
implemented**. Present: `src/app` (composition root, router with one placeholder
home route and a not-found route, providers, shell, query client factory),
`src/modules/preferences` (the theme choice, in all four layers), `src/shared/ui`
(button, card, badge, input, tooltip, confirm-dialog, `cn`), `src/shared/kernel`
(`format`), the design tokens and Tailwind entry in `src/styles`, `headers.ts`,
and the Vite and Vitest configs. Absent: any feature module, any data adapter,
tables, forms, charts.

## Layout

```text
src/
  main.tsx             mounts the app; nothing else
  app/                 composition root
    wire.ts            builds every module from the browser's objects
    providers.tsx      provides the modules to React
    router.tsx  navigation.ts  query-client.ts
    shell/             the app shell (rail, navigation panel, top bar)
    pages/             thin pages: they compose modules' presentation
  modules/<domain>/    one bounded context each, never one per page
    domain/  application/  infrastructure/  presentation/
    wire.ts            the module's composition
  shared/
    kernel/            pure TypeScript helpers (format)
    ui/                design-system components over Base UI, cn
  styles/              tokens.css (the only colour literals), index.css
```

## Layers and the import direction

Inward only; the composition roots (`src/app` and each module's `wire.ts`) are
the only code that may see several layers.

| Layer             | May import                                        | Never                                              |
| ----------------- | ------------------------------------------------- | -------------------------------------------------- |
| `domain`          | itself, `shared/kernel`                           | React, TanStack, UI libraries, outer layers        |
| `application`     | `domain`, itself, `shared/kernel`                 | React, TanStack, UI libraries, outer layers        |
| `infrastructure`  | `application`, `domain`, `shared/kernel`          | UI libraries, `presentation`, `wire.ts`            |
| `presentation`    | `application`, `domain`, `shared/*`, itself       | `infrastructure`, `wire.ts`, `src/app`, any module |
| `wire.ts`         | its own layers except `presentation`, `kernel`    | `src/app`, any other module                        |
| `src/app`         | any module's `wire.ts` and `presentation/**`      | a module's `domain`, `application`, `infrastructure` |
| `shared/kernel`   | itself                                            | React, UI libraries, anything under `@/`           |
| `shared/ui`       | itself, UI libraries                              | `src/app`, any module                              |

**Modules never import each other.** A module that needs another's capability
declares a **port** in its own `application/ports.ts`; the app wires an adapter
that satisfies it, or orchestrates the two in a page or in `src/app/wire.ts`.
The `se-admin/import-boundaries` lint rule (`tools/lint/`) enforces every row,
and `tools/lint/import-boundaries.test.ts` proves it with a fixture for every
class of import. **Layers are flat** (no subfolder inside a layer). Specifiers
are resolved to real paths, so traversal cannot hide an import; imports use the
`@/` alias for anything beyond one folder up; a module imports its own files by
relative path. Only allow-listed, declared packages may be imported, and the
domain, application and infrastructure layers import none. No `index.ts`
barrels.

## Data flow (once a module with data exists)

Page → module presentation (a TanStack Query hook) → use case (application) →
port → infrastructure adapter → same-origin endpoint → the backend. The adapter's
mapper validates the response and returns domain values; the query cache holds
only validated values. A write carries an idempotency key. Money stays a string
or `bigint` in the domain.

## Boundaries that are security controls

- Only infrastructure adapters call `fetch`; the target is same-origin
  (`connect-src 'self'`).
- Only an infrastructure adapter may touch browser storage (the global is lint
  restricted); the theme choice is the one persisted value.
- `headers.ts` is the single source of the HTTP security headers; the build
  writes `dist/_headers` from it.
- `public/theme-init.js` is the only script besides the bundle (no inline script
  is allowed); `src/modules/preferences/theme-init.test.ts` holds it to the
  domain's rules.
- The app holds no credential: staff sign in at the edge
  ([ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md)).

Update this memory when the structure changes.
