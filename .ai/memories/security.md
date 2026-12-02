---
description: The security posture of a public staff-panel repository in one page, with pointers. Read before touching anything security-relevant.
last-verified: 2026-12-02 (Access decision, hardened tooling)
---

# Security

Spec: [`specs/security.md`](../../specs/security.md). Decisions:
[ADR-004](../../decisions/ADR-004-public-repo-hardening-and-content-policy.md),
[ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md)
(staff authentication; supersedes
[ADR-005](../../decisions/ADR-005-admin-security-model.md); the backend contract
is open).

## Stance

The code is public; the data and the deployment are private. The client is
untrusted and the server is authoritative: hiding a button is never protection.
Staff sign in at the edge: Cloudflare Access, with GitHub restricted to the
organization, issues the session cookie and a signed JWT; the BFF validates the
JWT, maps the identity to a role (from GitHub teams), authorizes every endpoint,
and audits. The app has no login screen and handles no credential or token; it
never reads the Access cookie, treats an ended session (401, opaque redirect, network failure) as "reload to sign in" and 403 as "not
allowed", and hides what a role cannot use as a convenience only.

The infrastructure (OpenTofu for the Pages project, the Access application and
policies, secrets) lives in the **operators' private infrastructure repository**, never here. The same-origin API proxy is a
**Pages Function in this repository** (`functions/`, public code, no secrets,
passes the Access JWT header through; upstream origin from a private binding);
**planned, not built**, and when built it needs a spec chunk, tests, an
allow-list review, and the lint and import rules extended to `functions/`.
`Cross-Origin-Embedder-Policy: require-corp` is kept; a cross-origin embed needs a
spec change.

## Controls to keep intact

- **Headers** from `headers.ts` (strict CSP: no inline script or style,
  `connect-src 'self'`, Trusted Types, `frame-ancestors 'none'`, plus the other
  headers, COEP and CORP included). Never loosen one without a spec change and an ADR.
- **No dangerous sinks**: `dangerouslySetInnerHTML`, `eval`, `new Function`,
  `innerHTML`; no remote script, font, image, or analytics.
- **Storage**: only the theme choice is persisted client side.
- **Data**: validate at the boundary, render as text, neutralize formula
  injection in exports, redact in errors, no personal data in logs.
- **Destructive actions**: named-target confirmation and an idempotency key.
- **Supply chain**: exact versions, 7-day release age, lifecycle scripts off,
  allow-list, SHA-pinned actions, least-privilege tokens.
- **Content policy**: `pnpm check:public`, the pre-commit hook, the CI
  `commit-messages` job, GitHub secret scanning with push protection. A
  credential rule (token-shaped or heuristic) or a secret path can never be
  excused by a marker or an allowlist entry (the never-allowed set in
  `tools/public-content-rules.ts`).
- **Workflows**: the lint refuses what it cannot read, including a key whose
  value is on the next line; top-level `permissions: {}`; events only as
  registered per file in `tools/workflow-triggers.ts` (`push` on `main` only);
  action owners `actions`, `github`, `pnpm`, `ossf` only; a literal hosted
  runner; write only where `tools/workflow-policy.ts` grants it to that file; no
  `secrets.*` but `GITHUB_TOKEN`; no `${{ }}` in a script.
- **Dependencies**: `pnpm-workspace.yaml` holds only the known keys, the
  lockfile resolves only to registry packages with an integrity hash, and no
  script or wireit command fetches, installs, or turns off a gate.

## If something leaks

Rotate first, then purge:
[`runbook/security/incident-response.md`](../../runbook/security/incident-response.md).
Vulnerabilities are reported privately ([SECURITY.md](../../SECURITY.md)).

## Audits

[security-audit](../skills/security-audit/SKILL.md) runs Cloudflare's skill at a
pinned commit; findings never enter git.
