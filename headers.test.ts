import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  cacheHeaders,
  contentSecurityPolicy,
  contentSecurityPolicyDirectives,
  renderHeadersFile,
  securityHeaders,
} from "./headers.ts";

describe("Content-Security-Policy", () => {
  it("allows no remote origin and no inline code", () => {
    expect(contentSecurityPolicy).not.toMatch(
      /https?:|\*|unsafe-inline|unsafe-eval|blob:/,
    );
    expect(contentSecurityPolicyDirectives["default-src"]).toEqual(["'none'"]);
    expect(contentSecurityPolicyDirectives["script-src"]).toEqual(["'self'"]);
    expect(contentSecurityPolicyDirectives["style-src"]).toEqual(["'self'"]);
  });

  it("forbids framing, plugins, base rewrites, and untrusted DOM sinks", () => {
    expect(contentSecurityPolicy).toContain("frame-ancestors 'none'");
    expect(contentSecurityPolicy).toContain("object-src 'none'");
    expect(contentSecurityPolicy).toContain("base-uri 'none'");
    expect(contentSecurityPolicy).toContain(
      "require-trusted-types-for 'script'",
    );
    expect(contentSecurityPolicy).toContain("upgrade-insecure-requests");
  });

  it("creates no Trusted Types policy, loads no worker, runs no inline handler", () => {
    // With `trusted-types 'none'` no code can mint a policy that passes a string
    // straight through, so a DOM sink refuses every string the page builds.
    expect(contentSecurityPolicyDirectives["trusted-types"]).toEqual([
      "'none'",
    ]);
    expect(contentSecurityPolicyDirectives["worker-src"]).toEqual(["'none'"]);
    expect(contentSecurityPolicyDirectives["script-src-attr"]).toEqual([
      "'none'",
    ]);
  });
});

// The policy is a spec (specs/security/headers.md), so it is pinned exactly: a
// change here is a deliberate edit of the spec, the test and this file together.
const EXPECTED_POLICY =
  "default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; require-trusted-types-for 'script'; trusted-types 'none'; upgrade-insecure-requests";

describe("the exact policy", () => {
  it("is the documented Content-Security-Policy, directive for directive", () => {
    expect(contentSecurityPolicy).toBe(EXPECTED_POLICY);
    expect(Object.keys(contentSecurityPolicyDirectives)).toEqual(
      EXPECTED_POLICY.split("; ").map(directive => directive.split(" ")[0]),
    );
  });

  it("scopes manifests, forms and images to the origin", () => {
    expect(contentSecurityPolicyDirectives["manifest-src"]).toEqual(["'self'"]);
    expect(contentSecurityPolicyDirectives["form-action"]).toEqual(["'self'"]);
    expect(contentSecurityPolicyDirectives["connect-src"]).toEqual(["'self'"]);
    expect(contentSecurityPolicyDirectives["img-src"]).toEqual([
      "'self'",
      "data:",
    ]);
  });

  it("carries exactly these headers with exactly these values", () => {
    expect(securityHeaders).toEqual({
      "Content-Security-Policy": EXPECTED_POLICY,
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Permissions-Policy": expect.stringMatching(
        /^[a-z-]+=\(\)(, [a-z-]+=\(\))*$/,
      ),
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
      "X-Frame-Options": "DENY",
      "X-Permitted-Cross-Domain-Policies": "none",
    });
  });

  it("keeps require-corp: the maintainers decided to (specs/security/headers.md)", () => {
    expect(securityHeaders["Cross-Origin-Embedder-Policy"]).toBe(
      "require-corp",
    );
  });

  it("caches only hashed assets", () => {
    expect(cacheHeaders).toEqual({
      "/": { "Cache-Control": "no-store" },
      "/index.html": { "Cache-Control": "no-store" },
      "/assets/*": { "Cache-Control": "public, max-age=31536000, immutable" },
    });
  });

  it("writes every header into the _headers file, unchanged", () => {
    const file = renderHeadersFile();
    for (const [name, value] of Object.entries(securityHeaders)) {
      expect(file).toContain(`  ${name}: ${value}\n`);
    }
  });
});

describe("security headers", () => {
  it("carries the full set", () => {
    for (const name of [
      "Content-Security-Policy",
      "Referrer-Policy",
      "X-Content-Type-Options",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
      "Cross-Origin-Resource-Policy",
      "Strict-Transport-Security",
      "X-Frame-Options",
    ]) {
      expect(securityHeaders).toHaveProperty([name]);
    }
    expect(securityHeaders["Referrer-Policy"]).toBe("no-referrer");
    expect(securityHeaders["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("denies every powerful feature it names", () => {
    const policy = securityHeaders["Permissions-Policy"] ?? "";
    for (const entry of policy.split(", ")) expect(entry).toMatch(/=\(\)$/);
  });

  it("renders a _headers file that never caches the HTML shell", () => {
    const file = renderHeadersFile();
    expect(file).toMatch(/^\/\*\n {2}Content-Security-Policy: /);
    expect(file).toMatch(/\/index\.html\n {2}Cache-Control: no-store/);
  });
});

describe("index.html", () => {
  const html = readFileSync(join(import.meta.dirname, "index.html"), "utf8");

  it("has no inline script, inline style, or event handler", () => {
    // Tag names are case-insensitive in HTML: <SCRIPT> is a script too.
    for (const match of html.matchAll(/<script\b[^>]*>/gi)) {
      expect(match[0]).toMatch(/\bsrc=/);
    }
    expect(html).not.toMatch(/<style\b/i);
    expect(html).not.toMatch(/\sstyle=/i);
    expect(html).not.toMatch(/\son[a-z]+=/i);
  });

  it("loads nothing from another origin", () => {
    expect(html).not.toMatch(/(?:src|href)=["']?(?:https?:)?\/\//i);
  });
});
