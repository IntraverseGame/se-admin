# Security

## Purpose

The security contract of a public-code internal staff panel that operates a
real-money platform: the threat model, the controls at the edge and in the
browser, the headers, the supply chain, and the rules that keep private things
out of this repository.

## Scope

**Implemented (foundation):** the headers (`headers.ts`, emitted to
`dist/_headers`), the external theme script, the lint rules (native and the
`se-admin` plugin) and design checks that refuse dangerous sinks, direct storage
access, new transports, remote resources, and unlisted packages
([browser and data](./security/browser-and-data.md#how-each-rule-is-enforced)),
the dependency policy and its tool, the content scanner and git hooks, the
commit message check, the workflow rules, and the CI security workflows.

**Planned:** staff sign-in at the edge and the backend's validation of it
([ADR-012](../decisions/ADR-012-staff-authentication-through-cloudflare-access.md)),
the infrastructure adapter's validation and CSRF handling, the identity in the
shell, the API proxy (a Pages Function in `functions/`, public code with no
secrets that forwards `/api` and the Access JWT header), and export helpers,
with the first modules. The backend's contract is still open
([admin-api-contract](./admin-api-contract.md)).

## Threat model

The code is public, so assume an attacker has read all of it. The data and the
deployment are private. Threats considered:

- a malicious or compromised dependency or GitHub Action (supply chain);
- cross-site scripting through server data rendered in the panel, which would
  run with a staff member's session;
- cross-site request forgery against a cookie-authenticated API;
- a leaked secret or private detail committed to the public repository, and a
  scanner that can be talked past;
- clickjacking, third-party content, and data exfiltration through the browser;
- a stolen or shared staff session, or a former staff member who keeps access;
- an over-trusting client that treats hidden controls as authorization;
- an accidental or coerced destructive action;
- personal data left in logs, storage, or screenshots.

Cloudflare Access in front of the site is **an extra layer, not the control**:
the backend still validates the identity and authorizes every request. Out of
scope here: the backend's own controls and the hosting platform's.

## Principles

1. **The client is untrusted; the server is authoritative.** UI gating is
   convenience only.
2. **The app holds no credential.** Staff sign in at the edge; no token is
   reachable from script.
3. **Same origin, no third parties.**
4. **Server data is untrusted text.**
5. **Least privilege, everywhere** (staff roles, workflow tokens).
6. **Nothing private in the repository**, and no rule that a marker can switch
   off for a credential: every credential rule, token-shaped or heuristic, is in
   the never-allowed set (the rules for hostnames, emails, repository links,
   account ids, and the like can be excused, with a reason).

## Contents

- [Staff identity and session](./security/staff-identity-and-session.md):
  Cloudflare Access with GitHub, roles from GitHub teams, what the BFF
  validates, what the app does with a 401 and a 403, CSRF, authorization.
- [Headers](./security/headers.md): the Content-Security-Policy and every other
  header, from the single source `headers.ts`; dev and preview behavior.
- [Browser and data](./security/browser-and-data.md): rendering and code, data
  handling, exports, personal data, destructive actions.
- [Supply chain and workflows](./security/supply-chain-and-workflows.md): the
  dependency policy, the allow-list, GitHub Actions rules and the workflow lint.
- [Public content](./security/public-content.md): what never enters the
  repository, the layers that enforce it, the scanner's rules and limits, the
  hooks, and the CI commit-message check.

## Vulnerability handling

Reports arrive privately ([SECURITY.md](../SECURITY.md)). Acknowledge within
three business days, assess within ten, fix by severity, coordinate disclosure,
and credit the reporter if they wish. Findings about unreleased issues are never
committed or posted publicly.

## Errors and edge cases

If the edge session expires, the next request fails (a 401, an opaque redirect,
or a network failure) and the app asks the person to reload to sign in again,
without keeping form content that holds sensitive values. If a response fails
validation, it is treated as an error, not partially used.

## Observability

The app emits no telemetry and loads no analytics. Nothing logs a secret, a
cookie, or personal data; any future reporting needs a spec change and an ADR.

## References

- [AGENTS.md](../AGENTS.md), [SECURITY.md](../SECURITY.md),
  [ADR-004](../decisions/ADR-004-public-repo-hardening-and-content-policy.md),
  [ADR-009](../decisions/ADR-009-hosting-on-cloudflare-pages.md),
  [ADR-012](../decisions/ADR-012-staff-authentication-through-cloudflare-access.md),
  [`.ai/memories/security.md`](../.ai/memories/security.md),
  [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)
