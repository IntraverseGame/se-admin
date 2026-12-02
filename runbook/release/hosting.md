# Hosting and release

## When to use

When building the release bundle, or when deciding or changing where it is
served.

## Prerequisites

- A green `pnpm check` on the commit to release, and the pre-release content and
  security review ([content review](../security/content-review.md)).

## Steps

1. **Build:** `pnpm build` produces the static bundle in `dist`: HTML, hashed
   assets, the external `theme-init.js`, and `_headers`, emitted from
   `headers.ts`. No source maps are published.
2. **Serve it** from a static host that can apply the headers (the `_headers`
   file uses the common static-host format; if the host does not read it,
   translate it faithfully into the host's configuration, and add a check).
3. **Same origin for the API.** The Content Security Policy allows
   `connect-src 'self'`, so the API is routed on the same origin. The proxy is a
   Pages Function in this repository (`functions/`) that forwards same-origin
   `/api` requests to the BFF and passes the Cloudflare Access JWT header
   through ([ADR-009](../../decisions/ADR-009-hosting-on-cloudflare-pages.md)).
   **It is planned, not built:** until it exists there is no deployed API path,
   and no page needs one. The upstream origin is a deployment binding the
   operators set privately; the app holds no API base URL. See
   [admin API contract](../../specs/admin-api-contract.md).
4. **Verify the headers on the deployed origin** with a header inspection tool;
   they must match
   [`specs/security/headers.md`](../../specs/security/headers.md#headers-single-source-headersts),
   including the CSP, HSTS, `Cache-Control: no-store` on the HTML, and COOP and
   CORP.
5. **No deployment credentials live in this repository.** Deployment
   configuration and secrets are kept privately by the operators.

The hosting target is Cloudflare Pages with a same-origin API proxy
([ADR-009](../../decisions/ADR-009-hosting-on-cloudflare-pages.md)), behind
Cloudflare Access with GitHub
([ADR-012](../../decisions/ADR-012-staff-authentication-through-cloudflare-access.md)).
The **OpenTofu for the Pages project, the Access application and its policies,
and any secrets lives in the operators' private infrastructure repository**,
never in this repository. The domain, the bindings, and the credentials are kept
privately by the operators. A deployment workflow is added here only after the
operators agree its shape.

## Verification

The deployed page loads with no CSP violation in the browser console; the theme
applies before first paint; an HTML response carries the full header set; the
site asks for a GitHub sign-in as a member of the organization before it serves
anything.

## Troubleshooting

| Symptom                            | Cause and fix                                                   |
| ---------------------------------- | --------------------------------------------------------------- |
| CSP violation for an inline script | Something added inline code; remove it, do not loosen the CSP.  |
| API calls blocked                  | The API is not same-origin; fix the routing, not `connect-src`. |
| headers missing                    | The host ignores `_headers`; translate to its configuration.    |

## Escalation

The operators who own the hosting; a maintainer for the bundle.

## References

- [`specs/security.md`](../../specs/security.md),
  [vite skill](../../.ai/skills/vite/SKILL.md)
