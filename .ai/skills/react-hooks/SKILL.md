---
name: react-hooks
description: Use when writing hooks or effects in the admin app. Rules of hooks, when not to use useEffect, useSyncExternalStore for external stores, cleanup and abort signals, stable dependencies, custom hooks, and the TanStack Query, Form, and Table patterns.
---

# react-hooks

## Prerequisites

- [react](../react/SKILL.md) read.

## Workflow

1. **Rules of hooks.** Call hooks at the top level of a component or a custom
   hook, in the same order every render; never in a condition, loop, or nested
   function. The lint rules enforce it; do not disable them.
2. **When not to `useEffect`.** Do not use an effect to derive state from props
   or state (compute in render), to respond to an event (use the handler), to
   reset state when a prop changes (use a `key`), to fetch data (use TanStack
   Query), or to notify a parent (call it from the handler). An effect is for
   synchronizing with something outside React.
3. **External stores use `useSyncExternalStore`**, as
   `src/modules/preferences/presentation/use-theme.ts` does over the theme use
   cases: a `subscribe` function, a snapshot getter that returns a stable value,
   and a server snapshot if needed. Do not mirror a store into `useState` plus an
   effect.
4. **Cleanup and abort.** Every effect that subscribes, listens, sets a timer, or
   starts a request returns a cleanup. Pass an `AbortSignal` to `fetch`-like work
   (TanStack Query hands the query function a `signal`; forward it). Effects must
   survive Strict Mode's double invocation.
5. **Stable dependencies.** List every value an effect or memo reads. Do not
   silence the dependency rule. Fix instability at the source: define constants
   and pure functions at module scope, memoize objects and callbacks only when a
   child or a dependency list depends on their identity.
6. **Custom hooks.** Named `useThing`, and they live in the `presentation/`
   layer of the module that owns them (the context hook `usePreferences`, the
   query hooks of a module). Logic that does not need React is not a hook: it is
   a domain rule or a use case, in the layers that import no React
   ([ADR-011](../../../decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md)).
   A hook reaches a module's use cases through the module's context, never by
   importing infrastructure. A hook does one thing, returns a small, stable
   shape, and has its own test (`renderHook`).
7. **TanStack Query.**
   - Query keys come from a per-module factory and **include every input** the
     query function uses; a missing input is a stale-data bug.
   - Share `queryOptions(...)` between loaders and hooks; set `staleTime`
     deliberately; validate the response at the data port, not in the component.
   - **Mutations that change state send an idempotency key**, generated once per
     user intent (not per retry); invalidate or update precisely the keys they
     affect; never retry a non-idempotent mutation automatically.
   - Do not put secrets or personal data in query keys (they appear in devtools
     and logs); use ids.
8. **TanStack Table.** Define `columns` and the table's static options at module
   scope (or memoize them) so the table does not rebuild every render; keep
   server-driven state (page, sort, filter) in the route search, and pass it in.
9. **TanStack Form.** Create the form once per component, validators beside the
   feature, field-level errors mapped from server errors, submission through a
   mutation; do not hold a secret in form state after submit.
10. **Test hooks** with `renderHook` inside the shared providers, with a fresh
    query client per test and no retries.

## Constraints

- No effect that sets state purely from other state.
- No `eslint-disable` of the hooks rules without a specific reason on the same
  line, and expect review to question it.
- No `useEffect` to fetch.

## Useful commands

```sh
pnpm lint:ts
pnpm test
```

## Expected output

Hooks that follow the rules, clean up after themselves, and have stable keys and
dependencies.

## References

- React: <https://react.dev/reference/react/hooks>,
  <https://react.dev/learn/you-might-not-need-an-effect>.
- TanStack Query, Table, Form docs (<https://tanstack.com>), and the installed
  packages' own docs under `node_modules/@tanstack/*` where present.
- [react](../react/SKILL.md), [add-a-module](../add-a-module/SKILL.md)
