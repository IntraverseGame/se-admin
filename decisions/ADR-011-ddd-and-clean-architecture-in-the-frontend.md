# ADR-011 — Domain-driven design and clean architecture in the frontend

- Status: accepted
- Date: 2026-12-02

## Context

The admin app will grow from a shell into many capabilities (operators, rounds,
staff, and others), each with rules, data, and screens. A layout by page, or by
technical bucket, couples screens to fetching and to each other. The maintainers
want the structure of the backend (domain at the centre, adapters at the edge)
and modules separated **by domain, not by page**.

## Decision

1. **`src/app` is the composition root.** `wire.ts` builds every module from the
   browser's objects (`localStorage`, `matchMedia`, `fetch`, the document), and
   `providers.tsx` provides them to React. Nothing else constructs a module.
   `router.tsx`, `navigation.ts`, `query-client.ts`, `shell/`, and `pages/` live
   here. A **page** (`src/app/pages`) is a thin composition of the presentation
   of one or more modules.
2. **`src/modules/<domain>/`** is one bounded context, named for a domain
   (`operators`, `rounds`, `staff`), never for a page. It has four layers and a
   `wire.ts`:
   - `domain/`: entities, value objects, rules, domain errors; pure TypeScript;
     money is a string or `bigint`.
   - `application/`: use cases and the **ports** they need, defined where they
     are consumed, plus the module's facade type.
   - `infrastructure/`: adapters that implement ports (same-origin HTTP,
     storage) and **mappers that validate server data at the boundary**.
   - `presentation/`: React components, hooks (TanStack Query, Table, and Form
     bindings, which call use cases), view models, and the module's context.
   - `wire.ts`: builds the use cases from the adapters. The module's `wire.ts`
     and the app's `wire.ts` are the **aggregation (composition) roots**.
3. **`src/shared/kernel`** is pure TypeScript (formatting, helpers);
   **`src/shared/ui`** holds the design-system components; **`src/styles`** the
   tokens.
4. **The dependency rule** (enforced by the `se-admin/import-boundaries` lint
   rule in `tools/lint/` and proven by fixture cases for every class of import
   in `tools/lint/import-boundaries.test.ts`; see the amendment below):
   - `domain` imports only itself and `shared/kernel`, and no package;
   - `application` imports `domain`, itself, and `shared/kernel`, and no
     package;
   - `infrastructure` imports `application`, `domain`, and `shared/kernel`,
     never UI and never `presentation`, and no package;
   - `presentation` imports `application`, `domain` types, and `shared/*`, never
     `infrastructure`, never a `wire.ts`, never the app;
   - `wire.ts` imports its own layers (not `presentation`) and `shared/kernel`;
   - the app reaches a module only through its `wire.ts` and `presentation/**`;
   - **modules never import each other**: collaboration is a port in the
     consumer implemented by an adapter that the app wires, or orchestration in
     the app;
   - `shared` imports no module and not the app; no barrel `index.ts`.
5. **Rules the architecture carries:** TanStack Query keys and hooks live in
   `presentation/`; mutations send an idempotency key; server data is validated
   in infrastructure mappers; only an infrastructure adapter calls `fetch` or
   touches storage.
6. **`src/modules/preferences`** (the theme choice) is the reference module,
   with tests in every layer and a test that runs `public/theme-init.js` against
   the domain rules.

## Alternatives considered

- **Feature folders by page** (`features/<page>`). Rejected: a page needs
  several domains, and a domain appears on several pages.
- **Layers as top-level folders** (`components/`, `services/`, `hooks/`).
  Rejected: it spreads one domain across the tree and hides the dependency rule.
- **A single `api/` data port.** Rejected: ports belong to their consumers, and
  a global port invites cross-module reach.
- **Rules by review only.** Rejected: the import rules are lint errors with
  tests, so a violation cannot merge.

## Consequences / tradeoffs

- More files and indirection than a flat feature folder; the reference module
  and the `add-a-module` skill keep the cost low.
- A module that needs another's data must go through a port and the app, which
  is deliberate friction.
- The rules constrain TanStack hooks to the presentation layer, so use cases
  stay testable without React.

## Amendment 2026-12-02: flat layers, resolved paths, one rule

The first enforcement was a set of `no-restricted-imports` patterns. A review
showed it matched alias specifiers well and relative ones only by depth, so a
module could import a peer with `../../peer/...` and a layer could climb with
`./../`. It is replaced by one lint rule of the repository's own oxlint plugin
(`tools/lint/`), with these decisions:

- **Layers are flat.** A layer folder holds files, not folders. This is what
  makes a short, provable rule possible, and a layer that outgrows it is a sign
  the module should be split. A file outside the closed tree (`src` holds
  `main.tsx`, `app`, `modules`, `shared`, `styles`; a module holds the four
  layers, `wire.ts` and tests) fails lint.
- **Specifiers are resolved, not pattern-matched.** Every relative and `@/`
  specifier becomes a real path under `src/` and is judged by where it lands, so
  traversal (`../..`, `./..`, `a/../b`) cannot hide an import. A relative import
  climbs at most one folder; further up uses `@/`.
- **The packages follow the allow-list.** Every bare import must be on
  `tools/allowed-dependencies.json` (ADR-001) and declared in `package.json`.
  The domain, application, and infrastructure layers import no package. A
  deny-list refuses known-risky or redundant packages with the reason (HTTP
  wrappers, date and utility libraries, HTML-from-text renderers, string
  evaluators, duplicate UI kits, CSS-in-JS, script loaders, crypto and Node
  polyfills). Node built-ins, remote, `data:` and `blob:` imports, `require`,
  `import.meta.glob` and computed `import()` are refused in the bundle.
- **Tests** may reach their own module and the shared UI, and an app test may
  compose every module; nothing else, and production code never imports a test.
  A test is a `*.test.*` file, the only name Vitest runs; a `*.spec.*` file in
  `src` is refused.

A second review closed the remaining ways around the rule:

- **A file is classified by where it sits in the repository the plugin belongs
  to** (found from the plugin's own location), never by the directory oxlint was
  started in; a run from an editor, a hook or another directory judges every
  file the same way, and a file outside that repository is refused.
- **A package subpath is plain names.** `react/../../modules/a/domain/b.ts`
  names a file of this repository through a package's name and is refused, as is
  any `.`, `..`, empty, escaped or backslash segment.
- **No import suffix anywhere.** `?raw`, `?url`, `?worker` and `?inline`, or any
  query or fragment, turn a file into a string, a URL or a worker; there is no
  exception. `new URL(…, import.meta.url)` and `import.meta.glob` (also through
  a name or a cast) bundle files by a path nothing judges and are refused in the
  app.
- **`public/` is browser code.** It ships as it is, so it is judged by the
  browser rules, imports nothing, and has one exemption: `theme-init.js` reads
  `localStorage` to apply the saved theme before first paint.
- **The rules cannot be switched off.** A comment that disables a rule, an
  inline-configuration comment, the compiler's ignore comments, a triple-slash
  reference and a symbolic link under `src`, `public` or `tools` fail
  `pnpm lint:ts` (`tools/check-source-hygiene.ts`); a lint rule can be excused
  only by file and rule, with a reason, in
  `tools/source-hygiene-allowlist.json`, and a blanket disable or a compiler
  ignore never.

The plugin API of oxlint is alpha and not covered by its semver. oxlint is
pinned to an exact version and the test suite fails when a rule stops firing, so
an upgrade that changes the API is caught in CI, not in production. If the API
is removed, the rule moves to a `tools/` check that reads the same table.

## References

- [`specs/admin-app.md`](../specs/admin-app.md),
  [`.ai/memories/architecture.md`](../.ai/memories/architecture.md),
  [`.ai/skills/add-a-module`](../.ai/skills/add-a-module/SKILL.md),
  [ADR-010](./ADR-010-flat-single-package-layout.md)
