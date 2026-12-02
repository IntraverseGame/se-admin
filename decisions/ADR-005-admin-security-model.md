# ADR-005 — Admin security model

- Status: superseded by
  [ADR-012](./ADR-012-staff-authentication-through-cloudflare-access.md)
- Date: 2026-12-02

**Accepted 2026-12-02** by the maintainers: the admin app is built for a cookie
session issued by the SuperEngine backend. The backend still has to publish the
contract that provides it (login, logout, session probe, CSRF defense; open
questions 1, 2, and 6 of [admin-api-contract](../specs/admin-api-contract.md));
until it does, no authenticated feature ships, and a contract that cannot
provide an HttpOnly cookie session reopens this decision with a new ADR.

## Context

The panel is a static single-page app whose code is public. Staff sign in and
operate a real-money platform. The browser is the weakest place to keep a
credential: any script injection can read what script can read.

## Decision

1. **The session is an `HttpOnly`, `Secure`, `SameSite` cookie** issued and
   validated by the backend. The app never holds a token in script-reachable
   storage, a URL, or a log.
2. **Same origin.** The API is reached same-origin (through the hosting layer),
   so the CSP can say `connect-src 'self'` and the cookie never crosses sites.
3. **CSRF** is defended as the backend specifies (a header token and origin
   checks); the data port attaches it to every mutation.
4. **Authorization is server-side.** The UI hides what a role cannot do for
   convenience and never relies on it.
5. **A strict CSP, no inline script or style, Trusted Types**, and the other
   headers of
   [`specs/security/headers.md`](../specs/security/headers.md#headers-single-source-headersts).
6. **Destructive actions** need a named-target confirmation and an idempotency
   key.
7. **No personal data is persisted client side**; the only stored value is the
   theme choice.

## Alternatives considered

- **Bearer token in memory.** Avoids CSRF, but a token in script reach is
  stealable by XSS and is lost on reload; it needs a refresh flow in script.
- **Bearer token in `localStorage`.** Rejected: readable by any injected script.
- **OIDC with a backend-for-frontend.** Compatible with the chosen model (the
  BFF sets the cookie); to be settled with the backend.
- **Client-side role gating as protection.** Rejected outright.

## Consequences / tradeoffs

- Requires the backend to serve the API same-origin and support CSRF defense.
- If the backend chooses another model, this ADR is superseded and the security
  spec changes with it.

## References

- [`specs/security.md`](../specs/security.md),
  [`specs/admin-api-contract.md`](../specs/admin-api-contract.md)
