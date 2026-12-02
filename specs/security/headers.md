# Headers

Part of the [security spec](../security.md).

## Purpose

The HTTP security headers of the release bundle and where they come from.

## Scope

**Implemented:** `headers.ts`, the build's `dist/_headers`, the preview server,
`headers.test.ts`, and `pnpm check:headers`.

## Contract

### Headers (single source: `headers.ts`)

`headers.ts` is the only definition. The build writes `dist/_headers` from it
(Cloudflare Pages and Netlify syntax); tests and `pnpm check:headers` read it
from the same module.

- `Content-Security-Policy`:
  `default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; require-trusted-types-for 'script'; trusted-types 'none'; upgrade-insecure-requests`
- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`
- `Permissions-Policy`: every listed feature denied (`accelerometer=()`,
  `camera=()`, `geolocation=()`, `microphone=()`, `payment=()`, `usb=()`, and
  the rest of the list in `headers.ts`)
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains`. The
  `preload` token is **deliberately not set**: it states eligibility for the
  browsers' built-in preload lists, which is hard to undo and covers the whole
  parent domain. Adding it is a later, deliberate operator decision recorded in
  an ADR, never a side effect of a header change.
- `X-Frame-Options: DENY` (the legacy twin of `frame-ancestors 'none'`)
- `X-Permitted-Cross-Domain-Policies: none`

Cache headers (`headers.ts`, `cacheHeaders`): `Cache-Control: no-store` for `/`
and `/index.html`; `public, max-age=31536000, immutable` for `/assets/*`.

### Why Trusted Types `'none'`

`require-trusted-types-for 'script'` makes the browser refuse a string written
to a DOM sink (`innerHTML`, `srcdoc`, a script URL, `eval`). Without a
`trusted-types` directive any code on the page can still create a policy whose
function passes a string straight through, which would turn that backstop off.
`trusted-types 'none'` forbids creating a policy at all, so the refusal is
final. It is compatible with the app: React, Base UI and TanStack Router create
no policy and write no string to a sink in the shipped paths. This was verified
in a real browser against `pnpm preview` (no violation on load, theme toggle, a
hard route load and a client-side navigation; a string `innerHTML`, a policy
creation and a `Worker` are all refused). A future dependency that needs a
policy needs a spec change and an ADR naming the policy, never a looser
directive. `worker-src 'none'` and `script-src-attr 'none'` close the other two
ways to run code the page did not ship: a worker, and an inline event-handler
attribute.

### Why COEP `require-corp`

With COOP `same-origin`, COEP `require-corp` makes the page **cross-origin
isolated**: no other origin can hold a reference to it, and the page cannot load
a cross-origin subresource that does not opt in with a CORP or CORS header. That
is harmless today, because the app embeds nothing cross-origin, and it is a
guard: a future cross-origin embed (a font, an image, a frame) fails loudly
instead of arriving unnoticed. The maintainers keep `require-corp`: **a future
cross-origin embed needs a spec change** (and an ADR) before it can load. It
also means the same-origin API proxy is the only route to the backend.

### Policy rules

No inline script or style, so no nonce and no `unsafe-inline`. The theme is set
by the external `/theme-init.js`. A header is never loosened without a spec
change and an ADR.

### Where the headers are sent

- **Production:** by the host from `dist/_headers`; if the host cannot read the
  file, the same headers are configured by hand and checked on the deployed
  origin ([hosting runbook](../../runbook/release/hosting.md)).
- **Preview server** (`pnpm preview`): sends the security headers, **not** the
  cache headers, so the CSP is exercised on the built bundle.
- **Dev server** (`pnpm dev`): sends **no** security headers: the React refresh
  preamble is an inline script, which the policy forbids. The dev server binds
  to 127.0.0.1.

### Checks

`pnpm check:headers` **builds the bundle first**, then inspects `dist/` (file
names are judged in lower case, so `x.SVG` is an SVG and `x.JS` a script, and
only the exact name `_headers` at the root is the headers file): `_headers`
equals `headers.ts`, the HTML has no inline script or style or event handler, no
resource from another origin, no source map, no `sourceMappingURL`, no dot-file,
and no local development address in the output; **only the file types the build
produces** ship (`html js css woff2 svg ico json webmanifest`, and `_headers`);
an SVG has no script, foreign content, entity, event handler or external
reference; and **every built text file** (script, style sheet, page, SVG, JSON,
manifest) is scanned (`tools/bundle-rules.ts`), with `\/`, `\uXXXX` and `\xXX`
escapes read first: no remote URL except a short exact list of identifiers a
dependency carries as text (XML namespaces, error-message pointers), no markup
that loads from another origin, no `javascript:` URL except two whole strings
React carries, no `data:` script URL, and no `eval` in any spelling (indirect,
on the global object, by name, through `Reflect` or `.constructor.constructor`),
`new Function`, `document.write`, `importScripts`, Worker (any use of the name,
so an alias cannot hide it), service worker, worklet module, or string timer.
The scan is a tripwire over dependency code; the CSP is the control that holds
at run time. A new URL that appears after a dependency update fails the check
until a person reads it and lists it with a reason. `pnpm check` includes it,
and so includes a build.

## Errors and edge cases

A host that ignores `_headers` serves the bundle without the policy; the
deployment verification step catches it.

## Security

Loosening the policy to make something work is the failure this file exists to
prevent.

## References

- [`headers.ts`](../../headers.ts), [`headers.test.ts`](../../headers.test.ts),
  [ADR-004](../../decisions/ADR-004-public-repo-hardening-and-content-policy.md)
