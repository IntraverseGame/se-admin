# Admin API contract

**Status: open.** The contract between this app and the SuperEngine backend's
BFF admin API is not yet available to this repository.

## Purpose

State how the app will talk to the backend, and what is unknown, so the first
module neither invents a contract nor blocks.

## Scope

The app needs the backend's **admin REST contract** and its **staff identity
validation**. Neither is vendored here. Nothing in this repository describes
backend internals; the backend is referred to by name only.

**Implemented:** nothing. No module has a data port or a data adapter yet, and
there is no mock adapter.

## Contract (how it will work)

1. **Port and adapter, per module.** A module that needs data declares the
   operations it uses as a **port** in its own `application/ports.ts` (defined
   where it is consumed,
   [ADR-011](../decisions/ADR-011-ddd-and-clean-architecture-in-the-frontend.md)),
   and an `infrastructure/` adapter implements it. The adapter is the only code
   that calls `fetch`, and only to the same origin. There is no global
   `AdminApi`.
2. **Real adapter.** Once the backend publishes the admin contract, it is copied
   into this repository the way `se-client-kit` copies the player-facing
   contracts: a reviewed copy, with a **lock file** recording the source commit
   and a content hash, generated types, and no hand edits. A check fails if the
   copy and the lock disagree. A copy is reviewed against
   [public-repo-hygiene](../.ai/skills/public-repo-hygiene/SKILL.md) before it
   is merged: only the published contract enters, never internals.
3. **Mock adapter, only if needed.** If the contract is still missing when a
   module is built, that module adds a typed in-memory adapter in its
   `infrastructure/`, built from synthetic data, clearly marked, and used only
   in development and tests. It never ships a real-looking dataset.
4. **Validation.** Every response is validated in the adapter's mapper; the
   types alone are not trusted. Errors map to a typed error with a stable
   `code`.
5. **No credential.** Requests are same-origin; the browser carries the edge
   session cookie. The adapter adds no token, and adds the CSRF header and the
   idempotency key to every mutation.

## Backend work for staff authentication

Decided in
[ADR-012](../decisions/ADR-012-staff-authentication-through-cloudflare-access.md),
to be built **in the backend repository**, tracked by the maintainers there.
Open items:

1. **BFF middleware for the Access JWT:** read `Cf-Access-Jwt-Assertion`; verify
   the signature against the team's published keys (selected by `kid`), the
   issuer, the audience, and the times; reject otherwise with 401.
   <!-- TODO: backend -->
2. **Team-to-role map** and **per-endpoint authorization**, with 403 for a role
   that may not act. <!-- TODO: backend -->
3. **Role per Access application** (decided in ADR-012, decision 7): the BFF
   maps the validated application's audience tag to a role; one Access
   application per role, restricted to that role's GitHub team. To verify
   against a real Access application: path-scoped applications, a distinct
   audience tag each, plan limits. <!-- TODO: backend and operators -->
4. **Audit log** of every admin operation with the validated identity, a request
   id, and the idempotency key. <!-- TODO: backend -->
5. **CSRF defense** for cookie-authenticated mutations: a required custom header
   and an origin check. <!-- TODO: backend -->
6. **`GET /admin/v1/me`:** the identity and role for the shell, nothing secret.
   <!-- TODO: backend -->
7. **Contract changes** for the above, and the backend's current admin
   authentication replaced. <!-- TODO: backend -->
8. **OpenTofu for the Pages project, the Access application and its policies,
   and any secrets**, in the operators' private infrastructure repository,
   **never in this repository**. This location is
   decided. <!-- TODO: operators -->
9. **Local development without Access:** a development-only identity stub,
   documented in the backend, never shipped. <!-- TODO: backend -->

## Open questions

Each is asked of the backend owner and recorded here when answered.

1. **Session length and re-validation:** how long an edge session lasts and how
   often the BFF re-checks the role. <!-- TODO: backend answer -->
2. **Role and permission model:** the roles, how permissions reach the client
   (`/me`), and which are enforced server-side. <!-- TODO: backend answer -->
3. **Audit-trail headers:** what the backend expects on a mutation (idempotency
   key header name, a reason or ticket field, a request id).
   <!-- TODO: backend answer -->
4. **Pagination, sorting, and filtering style:** cursor or offset, parameter
   names, limits. <!-- TODO: backend answer -->
5. **Error model:** the error body shape and the stable codes the app maps.
   <!-- TODO: backend answer -->
6. **CSRF header name** and the origin rule. <!-- TODO: backend answer -->
7. **Where the API is served: answered.** The same origin, through a Cloudflare
   Pages Function in this repository (`functions/`, planned, not built) that
   forwards `/api` requests to the BFF and passes the Access JWT through, behind
   the same Access application; the upstream origin is a deployment binding set
   privately ([ADR-009](../decisions/ADR-009-hosting-on-cloudflare-pages.md)).
   The backend must accept the forwarded JWT and the proxy's requests.

## Errors and edge cases

Until the contract exists, a module that needs data is blocked or builds on a
mock adapter; it must not guess endpoints or field names that look like private
internals.

## Security

No credential is part of the contract copy. The copy contains no internal
hostnames. See [public content](./security/public-content.md) and
[staff identity and session](./security/staff-identity-and-session.md).

## References

- [Security](./security.md), [admin app](./admin-app.md),
  [ADR-012](../decisions/ADR-012-staff-authentication-through-cloudflare-access.md)
