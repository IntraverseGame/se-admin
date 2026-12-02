---
description: Test levels, tools, and rules; how to add a test. Read before writing tests.
last-verified: 2026-12-02 (DDD restructure)
---

# Testing

Rules: [`specs/testing-and-ci.md`](../../specs/testing-and-ci.md). Skill:
[write-tests](../skills/write-tests/SKILL.md).

## Levels

Vitest runs two projects (`vitest.config.ts`): `app` (jsdom) and `tools` (node).

| Level            | Tool                                   | Where                                            |
| ---------------- | -------------------------------------- | ------------------------------------------------ |
| domain           | Vitest, pure                           | `src/modules/<domain>/domain/*.test.ts`          |
| application      | Vitest, against fakes of the ports     | `src/modules/<domain>/application/*.test.ts`     |
| infrastructure   | Vitest, against fakes of the browser   | `src/modules/<domain>/infrastructure/*.test.ts`  |
| presentation     | Testing Library, by role and name      | `src/modules/<domain>/presentation/*.test.tsx`   |
| app and pages    | Testing Library through the router     | `src/app/*.test.tsx`                             |
| tools            | Vitest (node)                          | `tools/*.test.ts` (`pnpm test:tools`)            |
| shared/ui        | Testing Library, by role and name      | `src/shared/ui/*.test.tsx`                       |
| lint rules       | oxlint on fixture files, both ways     | `tools/lint/*.test.ts`                           |
| headers          | `headers.test.ts`; the built bundle    | `pnpm test:app`; `pnpm check:headers`            |
| end to end       | Playwright (planned, not yet present)  | `e2e/` when added                                |

## Rules

- Deterministic and hermetic: no real network, clock, or secrets. Inject time;
  use a fake of the port, or of the browser object an adapter takes.
- Query by role and accessible name. Assert typed error codes, not messages.
- Money as strings or `bigint`.
- Fixtures are synthetic ([public-repo-hygiene](../skills/public-repo-hygiene/SKILL.md)).
- Tooling rules (scanner, allow-list, workflow lint, design rules, hooks) each
  have a fixture that must fail and one that must pass.
- Never weaken or skip a test to go green.

## Commands

`pnpm test` (both projects), `pnpm test:app`, `pnpm test:tools`, `pnpm check`. wireit caches by declared inputs; a
test that reads outside its folder lists those files in its `files`.
