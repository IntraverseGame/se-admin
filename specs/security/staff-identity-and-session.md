# Staff identity and session

Part of the [security spec](../security.md).

## Purpose

How a staff member proves who they are, how the backend knows, and what the app
does and never does.

## Scope

**Decided, not built:** everything below is the contract of
[ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md);
no sign-in code exists in this repository, by design, and the backend side is
open
([admin-api-contract](../admin-api-contract.md#backend-work-for-staff-authentication)).

## Contract

### Staff identity and session

1. The Pages site, and the same-origin API proxy path on it, sit behind
   **Cloudflare Access**. The login method is **GitHub**, restricted to the
   IntraverseGame organization (organization-level two-factor authentication is
   expected). Cloudflare documents a GitHub organization rule for Access
   policies, with an optional team, which needs the GitHub login method.
2. Access issues the session cookie and a **signed JWT**, and passes the JWT to
   the origin in the `Cf-Access-Jwt-Assertion` header. The proxy, a Pages
   Function in this repository (`functions/`, **planned, not built**; public
   code, no secrets, upstream origin from a binding the operators set
   privately), forwards `/api` requests and the header Access sets to the BFF.
   It does not forward the browser's cookies, and it trusts nothing in the
   header itself: the BFF's signature, issuer, audience and time checks are the
   control, so a header a client forged outside Access is rejected there.
3. The BFF **validates the JWT on every request**: the signature against the
   keys Access publishes for the team (selected by `kid`, never from a URL in
   the token), the issuer (the team domain), the audience (the application's AUD
   tag), and the expiry and not-before times. A valid signature alone is not
   enough. It validates the header, not the cookie.
4. The BFF maps the identity to a **role** (roles come from GitHub teams, see
   below), authorizes every endpoint, and writes an **audit record** that names
   the identity.
5. **The app has no login screen and handles no credential or token.** It never
   reads the Access cookie, stores nothing about the session, and puts nothing
   in a URL. It calls same-origin endpoints; the browser sends the cookie.
6. **An ended edge session** reaches the app in one of three shapes, and the
   infrastructure adapter treats all of them the same way: a **401** from the
   proxy or the BFF, an **opaque redirect** (the adapter requests with
   `redirect: "manual"`, because Access normally answers an unauthenticated
   browser request with a redirect to its login domain, which a same-origin
   `fetch` under the strict CSP cannot follow), or a **network failure**. The
   app then shows "your session ended, reload to sign in again" and keeps no
   sensitive form content. A network failure is also what an outage looks like,
   so the message offers a reload, never a claim about the cause. **403** means
   "not allowed", with no hint about whether a hidden resource exists.
   <!-- TODO: verify the real behavior against the Access application once it exists, and that Access covers preview deployments and the default `pages.dev` address -->
7. The shell shows who is signed in from a planned `GET /admin/v1/me` (identity
   and role, no secret). **Sign-out** is a same-origin navigation to Access's
   logout
   path. <!-- TODO: confirm the logout path in Cloudflare's current docs when the Access application exists -->

### Roles from GitHub teams

Staff roles come from GitHub teams, mapped to roles by the backend (for example
a team that grants operator management). Offboarding is a change in GitHub.
**Decided
([ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md),
decision 7):** an Access policy per role at the edge. Each role has an Access
application scoped to the paths that role may use, restricted to the members of
that role's GitHub team. The BFF maps the validated application (its audience
tag) to a role and still authorizes every endpoint; it does not rely on team
names inside the token. Cloudflare documents a GitHub organization-and-team rule
for policies. **Still to verify** against a real Access application: that
path-scoped applications can carry a policy per role, that each has a distinct
audience tag, and the limits of the plan in
use. <!-- TODO: operators verify against Cloudflare's current docs --> Until
that check passes, no role-dependent feature ships.

### Authorization

Permissions come from the backend. The UI may hide what a role cannot do; every
operation is authorized server-side, and the UI never reveals that a hidden
resource exists. A permission check that exists only in the UI is not a control.

### CSRF

Mutations authenticated by a cookie need a defense the backend specifies. The
expected shape is a required custom request header on every mutation plus an
origin check on the BFF; the infrastructure adapter adds the header. Same-origin
and `SameSite` help but are not relied on
alone. <!-- TODO: backend CSRF answer -->

### Local development

No Access exists on a developer machine. The backend documents a
development-only stub of the identity; this repository never contains a bypass
that ships. The Vite dev server binds to 127.0.0.1.

## Errors and edge cases

- An expired edge session during a mutation: the write is not assumed to have
  failed; the idempotency key makes the retry after reload safe.
- A user removed from the GitHub team keeps a valid Access session until it
  expires, and the BFF's role check decides what they may do; the session length
  and the role-check cadence are backend questions.
- A user who joined the organization after a failed login may need to revoke the
  Access app in their GitHub settings and sign in again (a documented Access
  behavior).

## Security

The signed identity is the only authentication input the BFF trusts; headers the
client can set are never trusted for identity.

## References

- [ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md),
  [ADR-009](../../decisions/ADR-009-hosting-on-cloudflare-pages.md),
  [admin-api-contract](../admin-api-contract.md),
  [Cloudflare: validate JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/),
  [Cloudflare: GitHub organization policies](https://developers.cloudflare.com/cloudflare-one/examples/github-org/)
