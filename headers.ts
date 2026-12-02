// The security headers of the release bundle (specs/security.md, ADR-004).
// One source: the build writes them into `dist/_headers` (vite.config.ts), the
// preview server sends them, and tests and `pnpm check:headers` read them from
// here. A host that cannot read a `_headers` file must send the same headers;
// the policy is a spec, not a hosting detail.

/**
 * Content-Security-Policy directives. No inline script or style, no remote
 * origin.
 */
export const contentSecurityPolicyDirectives: Readonly<
  Record<string, readonly string[]>
> = {
  "default-src": ["'none'"],
  "script-src": ["'self'"],
  "script-src-attr": ["'none'"],
  "style-src": ["'self'"],
  "img-src": ["'self'", "data:"],
  "font-src": ["'self'"],
  "connect-src": ["'self'"],
  "manifest-src": ["'self'"],
  "worker-src": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
  "require-trusted-types-for": ["'script'"],
  "trusted-types": ["'none'"],
  "upgrade-insecure-requests": [],
};

export const contentSecurityPolicy = Object.entries(
  contentSecurityPolicyDirectives,
)
  .map(([name, values]) => [name, ...values].join(" "))
  .join("; ");

/** Every response: the HTML shell and the assets. */
export const securityHeaders: Readonly<Record<string, string>> = {
  "Content-Security-Policy": contentSecurityPolicy,
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Permissions-Policy":
    "accelerometer=(), autoplay=(), bluetooth=(), camera=(), clipboard-read=(), display-capture=(), geolocation=(), gyroscope=(), hid=(), microphone=(), midi=(), payment=(), publickey-credentials-get=(), serial=(), usb=(), xr-spatial-tracking=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Frame-Options": "DENY",
  "X-Permitted-Cross-Domain-Policies": "none",
};

/** The HTML shell is never cached; hashed assets are immutable. */
export const cacheHeaders: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  "/": { "Cache-Control": "no-store" },
  "/index.html": { "Cache-Control": "no-store" },
  "/assets/*": { "Cache-Control": "public, max-age=31536000, immutable" },
};

const block = (
  path: string,
  headers: Readonly<Record<string, string>>,
): string =>
  [
    path,
    ...Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`),
  ].join("\n");

/** The `_headers` file (Cloudflare Pages and Netlify syntax). */
export const renderHeadersFile = (): string =>
  [
    block("/*", securityHeaders),
    ...Object.entries(cacheHeaders).map(([path, headers]) =>
      block(path, headers),
    ),
  ].join("\n\n") + "\n";
