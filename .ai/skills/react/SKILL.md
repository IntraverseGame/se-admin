---
name: react
description: Use when writing or reviewing React components in the admin app. React 19 function components with arrow functions, type props, composition, safe rendering, error boundaries, Suspense, accessibility, and Testing Library by role.
---

# react

## Prerequisites

- [conventions memory](../../memories/conventions.md) and the
  [architecture memory](../../memories/architecture.md).
- For UI, [design-system](../design-system/SKILL.md) (tokens only).

## Workflow

1. **Function components only**, written as arrow functions with a named export:
   `export const UserCard = ({ user }: UserCardProps) => { ... };`. No class
   components. A default export only where a tool requires it (route or config
   files that do).
2. **Props are a `type`** (`type UserCardProps = { ... }`), not an `interface`.
   Accept `className` where the component is styled and merge with `cn()`.
   Prefer a few specific props over a bag of options; use `children` and slots.
3. **Compose, do not drill.** Pass children or small components; reach for
   context only for truly cross-cutting values (theme, the query client, the
   current staff identity), and keep a context's value stable.
4. **Render data as text.** Never `dangerouslySetInnerHTML`, `innerHTML`, or
   `document.write`. Server strings are untrusted. A URL from data goes through
   a safe-URL helper before it reaches `href` or `src` (no `javascript:`).
5. **Keys** are stable ids from the data, never an array index for a list that
   can reorder, and never random per render.
6. **No derived state in effects.** Compute during render (or `useMemo` if it is
   measurably expensive). Do not mirror props into state. See
   [react-hooks](../react-hooks/SKILL.md).
7. **Server data only through TanStack Query.** Components never call `fetch`;
   they use a feature's query hooks. Loading, empty, error, and forbidden states
   are always rendered.
8. **Error boundaries and Suspense.** Each route has an error boundary that shows
   the shared error state without leaking internals (no stack trace, no raw
   server message); use Suspense with a skeleton for lazy routes and
   suspense-enabled queries.
9. **Accessibility.** Native elements first (`button`, `a`, `label`, `input`); a
   name for every control; heading order; focus management on route change and
   dialogs; no `div` click handlers. Base UI supplies complex widgets.
10. **Testing Library by role.** `screen.getByRole('button', { name: ... })`,
    `userEvent` for interaction, `findBy*` for async, no test ids unless nothing
    else identifies the element, no implementation details, no snapshots of
    large trees. Render under the providers a component needs through one shared
    test helper.
11. **No `console.*`**, no secrets or personal data in props, logs, or errors.

## Constraints

- Strict mode stays on; a component must survive double-invoked effects.
- No side effects at import time.
- Do not add a state management or form library; use TanStack Query, TanStack
  Form, and the router's search params (ADR-001, ADR-002).
- Money values are strings or `bigint`.

## Useful commands

```sh
pnpm test
pnpm typecheck
pnpm lint:ts
```

## Expected output

Small, accessible, typed components that render server data as text, with tests
that query by role.

## References

- React docs: <https://react.dev> (components, "You Might Not Need an Effect",
  `Suspense`, error boundaries). Testing Library:
  <https://testing-library.com/docs/queries/about/#priority>.
- Installed packages' own docs, where present under `node_modules` (for example
  `node_modules/@base-ui/react`, `node_modules/@tanstack/*`).
- [react-hooks](../react-hooks/SKILL.md), [tailwind](../tailwind/SKILL.md),
  [design-system](../design-system/SKILL.md)
