import { describe, expect, it } from "vitest";

import { hostnameWithin } from "./public-content-hosts.ts";
import { contentRules } from "./public-content-rules.ts";

// Domains are built from pieces so this file does not hold the very hostnames
// the scanner refuses.
const dot = (...parts: string[]): string => parts.join(".");

const rule = (id: string): RegExp => {
  const found = contentRules.find(candidate => candidate.id === id);
  if (found === undefined) throw new Error(`no rule ${id}`);
  return found.pattern;
};

describe("hostnameWithin", () => {
  const withSubdomain = hostnameWithin(
    [
      ["example", "test"],
      ["example", "invalid"],
    ],
    { requireSubdomain: true },
  );
  const anyHost = hostnameWithin([["example", "test"]], {
    requireSubdomain: false,
  });

  it("matches a subdomain, several subdomains, and either domain", () => {
    expect(withSubdomain.test("app.example.test")).toBe(true);
    expect(withSubdomain.test("a.b.c.example.test")).toBe(true);
    expect(withSubdomain.test("x.example.invalid")).toBe(true);
  });

  it("matches in the middle of a URL, a path, a sentence, and in any case", () => {
    expect(
      withSubdomain.test("see https://app.example.test/path?x=1 now"),
    ).toBe(true);
    expect(withSubdomain.test("/redirect/app.example.test/next")).toBe(true);
    expect(withSubdomain.test("APP.EXAMPLE.TEST")).toBe(true);
  });

  it("needs a subdomain only when asked to", () => {
    expect(withSubdomain.test("example.test")).toBe(false);
    expect(anyHost.test("example.test")).toBe(true);
    expect(anyHost.test("www.example.test")).toBe(true);
  });

  it("does not match another domain that merely holds the name", () => {
    expect(anyHost.test("notexample.test")).toBe(false);
    expect(anyHost.test("example-test")).toBe(false);
    expect(anyHost.test("exampleXtest")).toBe(false);
    expect(anyHost.test("example.testing")).toBe(false);
  });

  it("matches a lookalike that continues past the domain, as a finding", () => {
    // `<domain>.evil.example` still contains the refused domain: a finding.
    expect(anyHost.test("example.test.evil.example")).toBe(true);
  });

  it("escapes each dot: a different character in its place does not match", () => {
    expect(withSubdomain.test("app.exampleXtest")).toBe(false);
  });
});

describe("the hostname rules", () => {
  const cases = [
    {
      id: "cloud-resource-hostname",
      host: dot("svc", "eu-north-1", "amazonaws", "com"),
      bare: dot("amazonaws", "com"),
      other: dot("amazonaws", "example"),
    },
    {
      id: "edge-platform-hostname",
      host: dot("project", "pages", "dev"),
      bare: dot("pages", "dev"),
      other: dot("project", "pages", "example"),
    },
    {
      id: "organization-hostname",
      host: dot("app", "intraverse", "io"),
      bare: dot("intraverse", "io"),
      other: dot("intraverse", "example"),
    },
  ] as const;

  for (const { id, host, bare, other } of cases) {
    it(`${id}: finds the host as a URL, mid-path, as a subdomain, and in prose`, () => {
      const pattern = rule(id);
      expect(pattern.test(`https://${host}/a/b`)).toBe(true);
      expect(pattern.test(`/proxy/${host}/x`)).toBe(true);
      expect(pattern.test(`deep.${host}`)).toBe(true);
      expect(pattern.test(`the host is ${host.toUpperCase()}, ok`)).toBe(true);
      expect(pattern.test(`${host}.evil.example`)).toBe(true);
    });

    it(`${id}: ignores a different domain and a name that merely contains it`, () => {
      const pattern = rule(id);
      expect(pattern.test(`https://${other}/`)).toBe(false);
      // The same characters with the dots taken out are no hostname.
      expect(pattern.test(`not${host.replaceAll(".", "")}`)).toBe(false);
    });

    it(`${id}: a bare domain is found only where the rule says so`, () => {
      expect(rule(id).test(bare)).toBe(id === "organization-hostname");
    });
  }
});
