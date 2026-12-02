---
description: What se-admin is, how the repository is laid out, and what the backend boundary is. Read first.
last-verified: 2026-12-02 (flat layout, DDD restructure)
---

# Overview

`se-admin` is the public, open-source internal staff panel of SuperEngine, a
trustless real-money game engine. Staff use it to operate the platform through
the SuperEngine backend's BFF admin API. It is a static single-page app: React,
TypeScript, Vite, Tailwind CSS v4, Base UI, and the TanStack libraries (Query,
Router, Table, Form, Charts).

The code is public so that anyone can read what staff run. The deployment, the
backend, the data, and the people are not public, and none of them may appear in
this repository.

## Where things are

| Path                | Holds                                                        |
| ------------------- | ------------------------------------------------------------ |
| `src/`              | the app: `app/` (composition root), `modules/<domain>/` (four layers), `shared/`, `styles/` |
| `public/`, `index.html`, `headers.ts`, `vite.config.ts` | the page, its static script, and the build |
| `tools/`            | repository checks and their tests (scanner, allow-list, ...) |
| `specs/`            | current behavior and contracts                               |
| `decisions/`        | ADRs                                                         |
| `runbook/`          | how to develop, secure, and release                          |
| `DESIGN.md`         | entry point of the design language                           |
| `.ai/`              | this knowledge layer                                         |
| `.github/`          | workflows, templates, CODEOWNERS, dependabot                 |
| `.githooks/`        | `pre-commit` and `commit-msg`, installed with `pnpm hooks`   |

## Status

Pre-release foundation. One package at the root ([ADR-010](../../decisions/ADR-010-flat-single-package-layout.md)).
The tooling, security controls, design tokens, base components, app shell, router,
and one reference module (`preferences`, [ADR-011](../../decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md))
are built; **no feature page is implemented yet**. The admin API contract is open
([`specs/admin-api-contract.md`](../../specs/admin-api-contract.md)); the first
feature module adds its ports and adapters. Staff sign in at the edge through
Cloudflare Access with GitHub ([ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md)).
The infrastructure code is the operators' private OpenTofu; a `functions/` Pages Function (the API proxy) is planned in
this repository.

## Boundary with the backend

The backend is private. Only its published, player- or staff-facing contract
may enter this repository, as a reviewed copy with a lock entry. Refer to
backend things by name only.

## Next

Architecture: [architecture.md](./architecture.md). Rules before writing code:
[conventions.md](./conventions.md), [security.md](./security.md), and
[design.md](./design.md) for UI.
