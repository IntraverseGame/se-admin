---
name: add-a-module
description: Use when adding a bounded context (a module) or the first feature of one to the admin app. Covers the four layers, wiring, the page that composes it, the tests per layer, and the docs to update.
---

# add-a-module

The repository is prepared so that modules can be built; **only the reference
module, `preferences`, exists, and no feature page does**. The decision is
[ADR-011](../../../decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md);
the rules are in [`specs/admin-app.md`](../../../specs/admin-app.md) and the
[architecture memory](../../memories/architecture.md). Read
`src/modules/preferences` first: it is a complete, small example of every layer,
its `wire.ts`, and its tests.

## Prerequisites

- An agreed spec section for the capability ([prd-to-spec](../prd-to-spec/SKILL.md)).
- For UI, [design-system](../design-system/SKILL.md) read first, and the
  [react](../react/SKILL.md), [react-hooks](../react-hooks/SKILL.md), and
  [tailwind](../tailwind/SKILL.md) skills.
- A name for the **domain** (a bounded context such as `operators`, `rounds`, or
  `staff`), not for a page. Two pages that talk about operators share one
  module; a page that shows operators and rounds composes two modules.

## Where files go

Under `src/modules/<domain>/`:

| Path              | Holds                                                                                              | May import                                   |
| ----------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `domain/`         | entities, value objects, rules, domain errors; pure TypeScript; money as strings or `bigint`       | itself, `shared/kernel`                      |
| `application/`    | use cases, the **ports** they need (interfaces defined here), DTOs, the module's facade type       | `domain`, itself, `shared/kernel`            |
| `infrastructure/` | adapters that implement ports: HTTP calls to same-origin endpoints, storage, mappers that validate | `application`, `domain`, `shared/kernel`     |
| `presentation/`   | React components, hooks (TanStack Query, Table, Form bindings), view models, the module's context  | `application`, `domain`, `shared/*`, itself  |
| `wire.ts`         | builds the use cases from the adapters; the module's composition                                   | its own four layers, `shared/kernel`         |

**Layers are flat**: a layer folder holds files, never subfolders, and a module
root holds only `wire.ts` and tests. Inside a module import a file by relative
path, one folder up at most (`../domain/order.ts`); anything further uses `@/`.
Never write `..` anywhere else in a specifier: lint resolves the path and
refuses traversal. A layer that wants a subfolder is telling you to split the
module.

Packages: `domain`, `application`, `infrastructure` and `wire.ts` import no
package; `presentation` may use the allow-listed UI and data libraries. A
package that is not on `tools/allowed-dependencies.json` is a lint error, not a
suggestion ([add-a-dependency](../add-a-dependency/SKILL.md)).

Outside the module: `src/app/wire.ts` calls the module's `wire.ts`;
`src/app/providers.tsx` provides it to React; `src/app/pages/<page>.tsx`
composes its presentation; `src/app/router.tsx` routes the page;
`src/app/navigation.ts` lists it. A module **never** imports another module.

## Workflow, step by step

1. **Spec chunk.** Write or update the capability's section (or a chunk) in
   `specs/`: the domain's language, use cases, states, permissions, copy, what it
   logs, tests. If it needs a backend contract that does not exist, see
   [`specs/admin-api-contract.md`](../../../specs/admin-api-contract.md) and ask.
   Record a hard-to-reverse choice as an ADR.
2. **Domain.** Types, value objects, and rules, each with a pure unit test. No
   React, no `fetch`, no browser API, no clock or randomness (inject them).
3. **Application.** The use cases as functions or a factory, and the **ports**
   they depend on, defined here in `ports.ts`. Export a module facade type (as
   `preferences-module.ts` does). Test the use cases against fakes of the ports.
4. **Infrastructure.** One adapter per port. A data adapter calls same-origin
   endpoints, **validates every response at the boundary** in a mapper that
   returns domain values (never the raw body), maps failures to typed errors with
   a stable `code`, and sends an idempotency key on every write. Test against a
   fake of the browser object (`fetch`, `Storage`).
5. **`wire.ts`.** `createXModule(environment)` builds the adapters and the use
   cases and returns the facade. It takes the browser's objects as arguments; it
   reads no global.
6. **Presentation.** A context provider and `useX()` hook (as in
   `preferences-context.tsx`), query and mutation hooks (query keys include every
   input; a mutation never retries on its own), and the components, composed
   from `src/shared/ui`. Every screen has loading, empty, error, and forbidden
   states. A destructive action uses the confirm dialog and names its target.
7. **Register.** In `src/app/wire.ts` create the module from the browser's
   objects; in `src/app/providers.tsx` provide it; add the page in
   `src/app/pages/`, the route in `src/app/router.tsx`, and the item in
   `src/app/navigation.ts`, in the same change.
8. **Tests per layer:** domain pure; application with fakes of ports;
   infrastructure with fakes of the browser; presentation with Testing Library
   by role and name (both themes where colour matters); the page through the
   router in `src/app/`. `tools/lint/import-boundaries.test.ts` already proves
   the layer rules; add a case only if you change a rule.
9. **Docs.** Update `specs/admin-app.md` (and the design chunks if a component
   or pattern is new), the architecture memory, and run
   [spec-drift-sync](../spec-drift-sync/SKILL.md).
10. `pnpm check`; stop for human review.

## Constraints

- Allow-listed dependencies only ([add-a-dependency](../add-a-dependency/SKILL.md)).
- The domain and application layers import no package; presentation never
  imports infrastructure or `wire.ts`; modules never import each other, by alias
  or by relative path. Lint refuses all of it (the `se-admin/import-boundaries`
  rule, `tools/lint/`). It also refuses `innerHTML`, direct storage access,
  `fetch` outside an adapter, and remote URLs
  ([how each rule is enforced](../../../specs/security/browser-and-data.md#how-each-rule-is-enforced)).
- Collaboration between modules is a **port** in the consumer, implemented by an
  adapter that the app wires, or orchestration in `src/app`; never an import.
- Permission checks in the UI only hide controls; the server decides.
- No secret, token, or personal data in storage, URLs, logs, or fixtures.
- Fixtures are synthetic ([public-repo-hygiene](../public-repo-hygiene/SKILL.md)).
- No barrel `index.ts` files.

## Useful commands

```sh
pnpm dev
pnpm test:app
pnpm check
```

## Expected output

A module that follows the four layers and its `wire.ts`, registered in the app,
with a spec section, tests per layer, and updated docs.

## References

- [`specs/admin-app.md`](../../../specs/admin-app.md),
  [`specs/security.md`](../../../specs/security.md),
  [implementer agent](../../agents/implementer.md)
