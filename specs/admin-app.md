# Admin app

## Purpose

The contract of the admin app, the staff and admin panel of SuperEngine: how it
is structured, how pages and modules are added, and the conventions every module
follows.

## Scope

**Implemented (foundation and one reference module):**

- design tokens and the Tailwind v4 entry (`src/styles/tokens.css`,
  `src/styles/index.css`), light and dark;
- the composition root, `src/app`: `wire.ts` builds the modules from the
  browser's objects, `providers.tsx` provides them to React, `router.tsx`,
  `navigation.ts`, `query-client.ts` (a QueryClient factory with safe defaults),
  and `shell/app-shell.tsx` (the top bar, the icon rail, the grouped navigation
  panel, a skip link, and the page in a large rounded card);
- TanStack Router with **one placeholder home page** ("no pages yet"), a
  not-found page, a route error page and a pending page, in `src/app/pages`;
- the **`preferences` module** (`src/modules/preferences`): the theme choice, in
  all four layers with `wire.ts` and tests per layer, a worked example for every
  later module;
- `src/shared/ui` (button, card, badge, input, tooltip, confirm-dialog, `cn`,
  over Base UI) and `src/shared/kernel` (`format`);
- `headers.ts`, `vite.config.ts`, `public/theme-init.js`;
- the repository's oxlint plugin, `tools/lint/` (import boundaries, browser
  sinks, remote URLs).

**Planned (patterns to follow when a module is built):** every feature module
and its page, data ports and adapters, tables, forms, charts, KPI cards, toasts,
the staff identity in the shell, and the API proxy (a Cloudflare Pages Function
in `functions/`, see below). **No feature page is implemented.** Sections marked
_(planned)_ are guidance, not a description of existing code.

Out of scope: the backend, deployment, and the admin API contract itself (see
[admin-api-contract](./admin-api-contract.md)).

## Contract

### Structure and layering

One package at the repository root
([ADR-010](../decisions/ADR-010-flat-single-package-layout.md)), organized as
domain-driven design with clean architecture
([ADR-011](../decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md)):

```text
src/
  main.tsx              mounts the app
  app/                  composition root: wire.ts, providers.tsx, router.tsx,
                        navigation.ts, query-client.ts, shell/, pages/
  modules/<domain>/     one bounded context each
    domain/  application/  infrastructure/  presentation/  wire.ts
  shared/kernel/        pure TypeScript helpers
  shared/ui/            design-system components, cn
  styles/               tokens.css, index.css
```

**Modules are separated by domain, never by page.** A page (in `src/app/pages`)
is a thin composition of the presentation of one or more modules; the route is
declared in `router.tsx`. The aggregation (composition) roots are the app and
each module's `wire.ts`: the only code allowed to see several layers.

| Layer            | Holds                                                                                              | May import                                           |
| ---------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `domain`         | entities, value objects, rules, domain errors; pure; money as strings or `bigint`                  | itself, `shared/kernel`                              |
| `application`    | use cases and the **ports** they need (interfaces defined where consumed), DTOs, the module facade | `domain`, itself, `shared/kernel`                    |
| `infrastructure` | adapters that implement ports: same-origin HTTP, storage; mappers that validate server data        | `application`, `domain`, `shared/kernel`             |
| `presentation`   | components, hooks (TanStack Query, Table, Form), view models, the module context                   | `application`, `domain`, `shared/*`, itself          |
| `wire.ts`        | builds the use cases from the adapters                                                             | its own layers (not `presentation`), `shared/kernel` |
| `src/app`        | wires and provides modules, routes pages                                                           | a module's `wire.ts` and `presentation/**` only      |

Rules, enforced by the `se-admin/import-boundaries` lint rule (`tools/lint/`,
wired in `.oxlintrc.json`) and proven by `tools/lint/import-boundaries.test.ts`,
which lints a fixture for every class of import below, refused and allowed:

- **Layers are flat.** No subfolder inside `domain`, `application`,
  `infrastructure` or `presentation`; a module root holds `wire.ts` (and tests),
  `src/shared` holds `kernel` and `ui`, `src` holds `main.tsx`, `app`,
  `modules`, `shared` and `styles`. A file anywhere else fails lint.
- Every relative and `@/` specifier is **resolved to a real path** before it is
  judged, so `../..`, `./..`, `a/../b` and `@/shared/kernel/../../modules/x`
  cannot walk around a rule. A relative import climbs at most one folder;
  anything further uses the `@/` alias; dot segments after the first step are
  refused.
- `domain` and `application` import no package at all; `infrastructure` imports
  no package and no UI; `presentation` never imports `infrastructure`, a
  `wire.ts`, or the app; `shared/ui` imports the kernel and the UI libraries
  only.
- **Modules never import each other**, by alias or by relative path, from any
  layer or `wire.ts`. A module that needs another's capability declares a port
  in its own `application/ports.ts`; the app wires an adapter that satisfies it,
  or orchestrates both in a page or in `src/app/wire.ts`.
- `shared` imports no module and not the app; `shared/kernel` imports nothing
  but itself. No barrel `index.ts` (lint `oxc/no-barrel-file`, and
  `tools/index-files.test.ts`).
- Production code never imports a test file. A test may reach its own module and
  the shared UI; an app test may compose every module.
- **Only listed packages.** Every bare specifier is on
  `tools/allowed-dependencies.json` and declared in `package.json`
  (`dependencies` for the bundle, `devDependencies` also for tests and tooling).
  The bundle refuses Node built-ins, remote, `data:` and `blob:` imports,
  `require`, `import.meta.glob`, computed `import()`, and a deny-list of
  known-risky or redundant packages with the reason in the message.
- Only an infrastructure adapter calls `fetch` or touches browser storage, and
  it receives the browser's object from `src/app/wire.ts` (lint:
  [how each rule is enforced](./security/browser-and-data.md#how-each-rule-is-enforced)).

See the [architecture memory](../.ai/memories/architecture.md) and the
[`add-a-module`](../.ai/skills/add-a-module/SKILL.md) skill.

### API proxy _(planned)_

The API is reached same-origin through a **Cloudflare Pages Function in this
repository**: a `functions/` folder at the root, deployed with the bundle, like
the client kit's `pages-proxy` worker
([ADR-009](../decisions/ADR-009-hosting-on-cloudflare-pages.md)). It is public
code with no secrets: it forwards same-origin `/api` requests to the BFF and
passes the Cloudflare Access JWT header through. The upstream origin is a
deployment binding the operators set privately. **Not built.** When it is, it
needs its own spec chunk, tests, an allow-list review of any tooling it adds
(for example Wrangler's type generation), and the lint and import-boundary rules
extended to `functions/`; it imports nothing from `src/`.

### Routing

TanStack Router, code-defined routes in `src/app/router.tsx`, page components in
`src/app/pages`. Search parameters are validated with a schema and hold the
shareable view state (page, sort, filter, period). Route loaders prefetch
through the query client _(planned, with the first data module)_. Implemented: a
route that throws renders `RouteError` (a retry and a reference to quote, never
the error's text); a route that loads shows `Pending` after 200 ms; unknown
paths render the not-found page; after a navigation to a different path focus
moves to the new page's title (`h1`, else the main landmark), and the skip link
targets the focusable `main`. On a narrow screen the navigation panel is an
overlay that closes on any location change (a link, Back, a search or hash
change) and on Escape, which returns focus to the toggle. Proven by
`src/app/routing.test.tsx`.

### Navigation groups

The navigation panel is grouped, with small uppercase group labels, and the icon
rail lists the same destinations. The groups are declared once, in
`src/app/navigation.ts`, and each item names a route; the layout is in
[layout and patterns](./design-system/layout-and-patterns.md). Today there is
one group, "Core", with "Home". Proposed groups for the first modules, to be
confirmed: Overview, Operations, Players and partners, Platform,
Settings. <!-- TODO: confirm group names with the first modules --> An item the
signed-in staff member may not use is hidden for convenience only; the server
decides ([security](./security/staff-identity-and-session.md#authorization)).

### Data layer _(planned)_

Server data reaches the UI only through a module: a TanStack Query hook in
`presentation/` calls a use case in `application/`, which depends on a port
implemented by an `infrastructure/` adapter. The first data module adds its port
and adapter.

- Query keys come from a per-module factory and include every input.
- The adapter's mapper validates every response and returns domain values; the
  cache holds only validated values.
- Mutations that change state send an idempotency key per user intent and never
  retry automatically. Destructive ones use the confirm dialog.
- The QueryClient defaults (`src/app/query-client.ts`): no retry of a 4xx, two
  bounded retries otherwise, a deliberate `staleTime`, no refetch on every
  focus, no retry of mutations, and no persistence of the cache to storage.
- Errors are typed with a stable `code`; the UI maps the code to a message and
  never shows a raw server message. An ended session (a 401, an opaque redirect,
  or a network failure) means "reload to sign in again"; a 403 means "not
  allowed"
  ([security](./security/staff-identity-and-session.md#staff-identity-and-session)).

### Tables, forms, charts _(planned)_

Tables use TanStack Table with server-side paging, sorting, and filtering, state
in the route search; forms use TanStack Form with validators beside the module;
charts use TanStack Charts. Their visual rules are in the
[design system](./design-system.md)
([layout](./design-system/layout-and-patterns.md),
[data visualization](./design-system/data-visualization.md)).

### Screen states

Every screen defines loading, empty, error, and forbidden states from the shared
patterns
([design language](./design-system/design-language.md#empty-loading-and-error-states)).

### Theming

Light, dark, or system, applied before first paint by `/theme-init.js` and
managed by the `preferences` module; the one persisted value is
`se-admin.theme`. `src/modules/preferences/theme-init.test.ts` runs the script
against the domain's rules so the two cannot drift. Details:
[design system](./design-system.md).

### Accessibility

WCAG 2.2 AA; see
[accessibility and motion](./design-system/accessibility-and-motion.md).

## Errors and edge cases

- A route that throws renders its error boundary (`RouteError`) with a retry and
  a reference; the message never shows internals. The reference is a random
  short id made in the browser; it matches a server-side record only once the
  API adapter sends its request id _(planned)_.
- If the backend is unreachable, reads show the error state with retry;
  mutations report failure without assuming it did not apply (the idempotency
  key makes a retry safe).
- A not-found page never reveals whether a hidden resource exists.

## Security

Governed by [security](./security.md): same-origin only, no credential in the
app, no dangerous sinks, validate at the boundary, no personal data client side.

## Observability

The app emits no telemetry and loads no analytics. If error reporting is ever
added it is a spec change and an ADR, and it must be same-origin or an approved
endpoint with redaction.

## References

- [Design system](./design-system.md), [security](./security.md),
  [testing and CI](./testing-and-ci.md),
  [ADR-002](../decisions/ADR-002-ui-stack.md),
  [ADR-010](../decisions/ADR-010-flat-single-package-layout.md),
  [ADR-011](../decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md),
  [`.ai/skills/add-a-module`](../.ai/skills/add-a-module/SKILL.md)
