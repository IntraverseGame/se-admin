---
description: TypeScript, React, error, money, logging, and naming conventions. Read before writing code.
last-verified: 2026-12-02 (DDD restructure)
---

# Conventions

Binding rules are in [AGENTS.md](../../AGENTS.md); this is the working summary.

## TypeScript

- Strict, with the compiler options of `tsconfig.base.json`. No `any`, no
  non-null assertion, no `@ts-ignore`; a `@ts-expect-error` needs a reason on
  the same line.
- `type` over `interface` (an `interface` only for a class `implements` or
  declaration merging). Arrow functions, exported ones included; `function` only
  for generators, `this`, and overloads.
- Named exports; a default export only where a tool requires it (config files).
- No `index.ts` barrel files. Imports carry the file extension. A module imports
  its own files by relative path; anything beyond a sibling folder uses the `@/`
  alias (a path three levels up is a lint error).
- **Layer discipline** (ADR-011): `domain` and `application` are pure TypeScript
  (no React, TanStack, or UI library); `infrastructure` implements ports;
  `presentation` never imports infrastructure; modules never import each other.
  Ports are interfaces defined in the consumer's `application/ports.ts`.
- Name by what a file holds (`theme-use-cases.ts`, `local-storage-theme-store.ts`),
  never by layer-less buckets.
- Prefer the standard platform (`fetch`, `URL`, `Intl`, `AbortController`).

## React

- Function components, hooks, no class components. Hooks and context live in a
  module's `presentation/` (the example is
  `src/modules/preferences/presentation/use-theme.ts`, a
  `useSyncExternalStore` over the use cases). Effects only for synchronization
  with the outside world; derive state instead of mirroring it.
- No `dangerouslySetInnerHTML`, no `innerHTML`, no `eval`. Server text is
  rendered as text.
- Links built from data go through a safe-URL helper (added with the first
  feature that renders one).
- Accessible by default: native elements first, a name for every control.

## Errors, money, time

- Typed errors with a stable `code`, raised by infrastructure mappers and domain
  rules; tests assert the code, never the message.
  Messages shown to staff never contain a secret or personal data.
- Money is a string or `bigint` in base units, never a JS `number`; formatting
  is explicit about rounding.
- Time and randomness are injected so tests are deterministic.

## Logging

No `console.*` in production code (lint enforces it). Browser storage is reached
only through an infrastructure adapter that receives the `Storage` object from
`src/app/wire.ts`. Nothing logs a secret, a
cookie, or personal data. Errors shown or reported are redacted.

## Styling

Token utilities only; see [design.md](./design.md).

## Files and names

Files are kebab-case; components PascalCase; tests sit beside the code as
`*.test.ts(x)`. Modules are named for a domain (`operators`, `rounds`), never for
a page. No `util`, `common`, or `helpers` folder: name the concern.
