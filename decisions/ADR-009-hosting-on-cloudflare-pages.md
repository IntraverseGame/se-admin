# ADR-009 — Hosting on Cloudflare Pages with a same-origin API proxy

- Status: accepted
- Date: 2026-12-02

## Context

The admin app is a static bundle whose Content-Security-Policy allows
`connect-src 'self'` only ([security spec](../specs/security.md)), and ADR-005
builds on a cookie session. Both need the API and the app on one origin. The
client kit already serves static sites from Cloudflare Pages.

## Decision

1. The bundle is deployed to Cloudflare Pages. `dist/_headers`, written by the
   build from `headers.ts`, carries the security headers.
2. The API is reached through a proxy path on the same origin as the app (a
   Pages Function or an equivalent rule), so the browser makes same-origin
   requests only and the cookie is scoped to that origin.
3. Deployment configuration and credentials live with the operators, never in
   this repository. No deployment workflow is added to this repository until the
   operators agree its shape; a later ADR records it, without hostnames or
   account identifiers.

## Alternatives considered

- **The backend's own AWS edge.** Rejected for now by the maintainers: Pages
  matches the kit's static hosting and keeps the app independent of the
  backend's release.
- **A separate API origin with CORS.** Rejected: it needs `connect-src` to name
  the API, breaks `'self'`, and widens cookie and CSRF exposure.

## Consequences / tradeoffs

- The proxy path is part of the contract with the backend (cookie scope, trusted
  origin); see [admin-api-contract](../specs/admin-api-contract.md).
- A Pages Function is code the operators own; it forwards requests and adds no
  logic.
- Whether the deployed site is also restricted to staff at the edge is not
  decided here; the app's own authorization never depends on it.

## References

- [runbook/release/hosting.md](../runbook/release/hosting.md),
  [ADR-004](./ADR-004-public-repo-hardening-and-content-policy.md),
  [ADR-005](./ADR-005-admin-security-model.md)

## Amendment 2026-12-02

Decided by the maintainers:

1. **Access in front.**
   [ADR-012](./ADR-012-staff-authentication-through-cloudflare-access.md) puts
   **Cloudflare Access in front of the Pages site and its proxy path**, with
   GitHub as the login method. The question above, whether the site is also
   restricted to staff at the edge, is answered: Access restricts it to the
   organization, and the BFF still authorizes. ADR-005's cookie-session
   assumption is superseded.
2. **Infrastructure location.** The OpenTofu for the Pages project, the Access
   application and its policies, and any secrets lives in the **operators'
   private infrastructure repository**. **It never lives in this repository.**
   This is decided, not expected.
3. **The API proxy** is a **Cloudflare Pages Function in this repository**: a
   `functions/` folder at the root, deployed with the bundle, like the client
   kit's own `pages-proxy` worker. It is public code with no secrets. It
   forwards same-origin `/api` requests to the BFF and passes the Access JWT
   header (`Cf-Access-Jwt-Assertion`) through. The upstream origin comes from a
   **deployment binding** that the operators set privately; no hostname is ever
   written here. **It is planned, not built.** When it is built it needs its own
   spec chunk, tests, a review against the ADR-001 allow-list of any tooling it
   adds (for example Wrangler's type generation), and the layer and lint rules
   (`tools/lint/`) extended to cover `functions/`.
