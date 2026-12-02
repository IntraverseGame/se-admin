---
name: write-tests
description: Use when adding or changing behavior, UI, headers, or repository tooling. Chooses the right test level and applies the repository's test rules.
---

# write-tests

## Prerequisites

- [.ai/memories/testing.md](../../memories/testing.md) (orientation) and the
  rules in [`specs/testing-and-ci.md`](../../../specs/testing-and-ci.md).

## Workflow

1. Pick the level, which follows the layer of ADR-011 (the reference is
   `src/modules/preferences`):
   - **domain** (pure rules, value objects, validators) → Vitest, no fakes, no
     browser: `domain/*.test.ts`;
   - **application** (use cases) → Vitest **against fakes of the ports** the use
     case needs, never the real adapter: `application/*.test.ts`;
   - **infrastructure** (adapters, mappers) → Vitest **against fakes of the
     browser object** the adapter takes (`Storage`, `fetch`, `matchMedia`), with
     cases for a blocked, failing, and malformed answer:
     `infrastructure/*.test.ts`;
   - **presentation** (components, hooks) → Testing Library with jsdom, by role
     and name, built through the module's `wire.ts` with fakes, in both themes
     where colour matters: `presentation/*.test.tsx`;
   - a **page or the shell** → a test through the router in `src/app/`;
   - repository tooling (scanner rules, hooks, allow-list, workflow lint,
     design rules) → **tools test** in `tools/`, with a fixture for each rule
     and a case that must fail;
   - a **`shared/ui` component** → a Testing Library test beside it, by role and
     name, including keyboard and focus;
   - **lint rules** (layers, packages, sinks) → `tools/lint/*.test.ts` already
     prove them on fixture files; add a fixture, refused and allowed, when a
     rule changes;
   - the security headers → `headers.test.ts` and `pnpm check:headers`;
   - a user path through the built app → **e2e** (Playwright; planned, see the
     spec).
2. No real network, disk, timers, or clock; inject a clock and the browser's
   objects through the module's `wire.ts`; table-driven where it helps; one
   behavior per test.
3. Query by role and accessible name (`getByRole`), not by test id or class.
4. Assert on typed errors (their `code` or class), never on message text.
5. Money: assert on strings or `bigint`, never on `number`.
6. Fixtures are synthetic: `example.com`, `.test`, reserved documentation IPs,
   obviously fake keys, invented names that belong to no one
   ([public-repo-hygiene](../public-repo-hygiene/SKILL.md)). Never real staff,
   player, or partner data, and never a snapshot of one.
7. Add a test that what you touched does not leak a credential or personal data
   into logs, errors, or storage when it handles one.
8. Run the whole suite before pushing.

## Constraints

- Deterministic and hermetic; no secrets; no test imports another module's
  internals, and a test of one layer does not reach into an outer one.
- Never weaken an assertion, delete a test, or skip one to go green; fix the
  code, or change the spec through the development flow.

## Useful commands

```sh
pnpm test            # both projects (wireit skips what did not change)
pnpm test:app        # modules, shell, components (jsdom)
pnpm test:tools      # the repository tooling tests (node)
pnpm check           # everything CI runs
```

A test that reads files outside its own folder must have those files in its
wireit `files`, otherwise a cached pass could hide a failure.

## Expected output

Tests at the right level that fail without the change and pass with it.

## References

- [.ai/memories/testing.md](../../memories/testing.md),
  [.ai/memories/conventions.md](../../memories/conventions.md)
