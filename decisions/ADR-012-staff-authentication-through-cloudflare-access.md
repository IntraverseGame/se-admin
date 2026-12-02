# ADR-012 — Staff authentication through Cloudflare Access with GitHub, roles from GitHub teams

- Status: accepted
- Date: 2026-12-02
- Supersedes: [ADR-005](./ADR-005-admin-security-model.md)

## Context

ADR-005 assumed an `HttpOnly` cookie session issued by the SuperEngine backend.
The backend is replacing its current admin authentication. The maintainers (the
technical product owner decided) now want staff to sign in with their GitHub
accounts, limited to the organization, with the least new code in the browser
and the backend, and with offboarding as a single change.

## Decision

1. The Cloudflare Pages site (ADR-009), **and its same-origin API proxy path**,
   sit behind **Cloudflare Access**. The login method is **GitHub**, restricted
   to the **IntraverseGame** organization. Organization-level two-factor
   authentication is expected. Cloudflare documents a GitHub organization rule,
   with an optional team, for Access policies.
2. **Staff roles come from GitHub teams**, mapped to roles by the backend.
3. Access issues the **session cookie** and a **signed JWT**, which reaches the
   BFF on proxied requests (the `Cf-Access-Jwt-Assertion` header).
4. The backend BFF **validates the JWT** (signature against Access's published
   keys, issuer, audience, expiry), **maps the identity to roles, authorizes
   every endpoint, and records an audit trail**. Cloudflare Access is an extra
   layer; the BFF is the control. This work is **tracked in the backend**; the
   technical product owner decided it.
5. **The app has no login screen and handles no credential or token.** It never
   reads the Access cookie; it calls same-origin endpoints; it treats an ended
   session (a 401, an opaque redirect, or a network failure) as "reload to sign
   in again" and 403 as "not allowed"; it shows the identity from a planned
   `GET /admin/v1/me`; it hides what a role cannot use as a convenience only;
   sign-out is a same-origin navigation to Access's logout path.
6. The infrastructure for Pages and Access is the operators' **private OpenTofu
   code**, kept in the operators' private infrastructure repository (decided by
   the maintainers), never in this repository. The backend work is listed in
   [`specs/admin-api-contract.md`](../specs/admin-api-contract.md#backend-work-for-staff-authentication).
7. **Roles reach the BFF through an Access policy per role** (decided by the
   maintainers, 2026-12-02). Each role has its own Access application, scoped to
   the paths that role may use and restricted to the members of that role's
   GitHub team. The BFF maps the validated application (its audience tag) to a
   role and still authorizes every endpoint; it does not rely on team names
   inside the token. Teams in the identity data and a GitHub App lookup in the
   BFF were not chosen. **To verify against a real Access application:** that
   path-scoped applications can carry a policy per role, that the audience tag
   is distinct per application, and the limits of the plan in use. No
   role-dependent feature ships before that check.

## Alternatives considered

- **GitHub OAuth in the BFF.** Matches ADR-005 exactly and gives roles from
  teams, but is the most backend code: callback, session store, expiry, logout,
  CSRF, and org and team re-checks.
- **A real identity provider through OIDC** (with MFA and groups). Strongest
  identity story, but needs an IdP tenant.
- **A shared bearer credential in the browser.** No single sign-on, no roles or
  expiry, and a token a browser app cannot keep safely; contradicts the
  no-credential principle.

## Consequences / tradeoffs

- A Cloudflare Zero Trust dependency and its plan limits to check.
- The least backend code: JWT validation, role mapping, authorization, audit.
- Access gates the whole site, so the app cannot render a sign-in page of its
  own.
- A removed team member keeps a valid Access session until it expires; the BFF's
  role check is what ends their power, so its cadence matters.
- Local development needs a development-only identity stub in the backend.

## References

- [`specs/security/staff-identity-and-session.md`](../specs/security/staff-identity-and-session.md),
  [ADR-009](./ADR-009-hosting-on-cloudflare-pages.md),
  [Cloudflare: validate JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/),
  [Cloudflare: GitHub organization policies](https://developers.cloudflare.com/cloudflare-one/examples/github-org/)

## Amendment 2026-12-02

Two items above are now decided, not expected. **Location of the
infrastructure:** the OpenTofu for the Pages project, the Access application and
policies, and any secrets is in the operators' private infrastructure
repository, never in this repository (decision 6). **The API proxy** is a Pages
Function in this repository (`functions/`, planned, not built), which forwards
same-origin `/api` requests to the BFF and passes the `Cf-Access-Jwt-Assertion`
header through; the upstream origin is a deployment binding set privately by the
operators ([ADR-009](./ADR-009-hosting-on-cloudflare-pages.md), amendment). The
way roles reach the BFF is decided in decision 7.
