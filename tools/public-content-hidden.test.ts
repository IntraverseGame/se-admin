import { describe, expect, it } from "vitest";

import { scanText } from "./public-content.ts";

// Where a secret hides from a line-by-line scan, and the shapes the scanner
// added for them. Every fake value is built at run time from pieces; this file
// holds no secret-shaped literal.
const cat = (...parts: string[]): string => parts.join("");
const rules = (text: string, path = "src/a.ts"): string[] =>
  scanText(path, text).map(finding => finding.rule);
const b64 = (text: string): string => Buffer.from(text).toString("base64");
const b64url = (text: string): string =>
  b64(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const invisible = (code: number): string => String.fromCodePoint(code);

const pem = cat("-----BEGIN RSA ", "PRIVATE KEY-----");
const awsKey = cat("AKIA", "ABCDEFGHIJKLMNOP");
const token = cat("ghp", "_", "a".repeat(36));

describe("invisible and compatibility characters", () => {
  it.each([
    ["a zero-width space", invisible(0x200b)],
    ["a zero-width joiner", invisible(0x200d)],
    ["a soft hyphen", invisible(0xad)],
    ["a word joiner", invisible(0x2060)],
    ["a left-to-right mark", invisible(0x200e)],
    ["a byte order mark", invisible(0xfeff)],
  ])("sees a key header with %s inside", (_name, hidden) => {
    expect(
      rules(`${cat("-----BEGIN ", "PRIV")}${hidden}${cat("ATE KEY-----")}`),
    ).toContain("private-key-block");
  });

  it("sees an access key id with a zero-width space inside", () => {
    expect(
      rules(`${awsKey.slice(0, 8)}${invisible(0x200b)}${awsKey.slice(8)}`),
    ).toContain("aws-access-key-id");
  });

  it("sees a token written in full-width letters", () => {
    const fullWidth = [...awsKey]
      .map(character =>
        String.fromCodePoint(character.codePointAt(0)! + 0xfee0),
      )
      .join("");
    expect(fullWidth).not.toBe(awsKey);
    expect(rules(fullWidth)).toContain("aws-access-key-id");
  });

  it("keeps line numbers right", () => {
    const findings = scanText(
      "src/a.ts",
      `one\n${invisible(0x200b)}\ntwo\n${cat("-----BEGIN ", "PRIVATE KEY-----")}\n`,
    );
    expect(findings.map(finding => finding.line)).toEqual([4]);
  });

  it("does not flag ordinary text with an emoji joiner", () => {
    expect(
      rules(
        `family ${invisible(0x1f468)}${invisible(0x200d)}${invisible(0x1f469)}`,
      ),
    ).toEqual([]);
  });
});

describe("base64", () => {
  it.each([
    ["a key header", pem],
    ["an access key id", awsKey],
    ["a token", token],
    ["a key header after text", `key header\n${pem}\nmore`],
  ])("sees %s wrapped in base64", (_name, secret) => {
    const findings = scanText("docs/a.md", `data: ${b64(secret)}\n`);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]?.description).toMatch(/hidden in base64/u);
    expect(findings[0]?.line).toBe(1);
  });

  it("sees base64url, and base64 inside base64", () => {
    expect(rules(`x ${b64url(pem)}`).length).toBeGreaterThan(0);
    expect(rules(`x ${b64(b64(pem))}`).length).toBeGreaterThan(0);
    expect(rules(`x ${b64(b64(b64(b64(pem))))}`)).toEqual([]);
  });

  it("is never excusable", () => {
    const line = `data: ${b64(pem)} // public-content: allow private-key-block -- a test`;
    expect(rules(line).length).toBeGreaterThan(0);
  });

  it("leaves hashes, binary, and ordinary long words alone", () => {
    const integrity = Buffer.alloc(64, 7).toString("base64");
    expect(rules(`resolution: {integrity: sha512-${integrity}}`)).toEqual([]);
    expect(rules(`image: ${Buffer.alloc(96, 200).toString("base64")}`)).toEqual(
      [],
    );
    expect(
      rules("a-very-long-kebab-case-identifier-that-is-not-base64"),
    ).toEqual([]);
    expect(
      rules(`const text = "${b64("hello, this is a plain greeting")}";`),
    ).toEqual([]);
  });

  it("stays fast on huge or many runs", () => {
    const started = Date.now();
    scanText("a.txt", "A".repeat(3_000_000));
    scanText("a.txt", "abcdefghijklmnopqrstuvwxyz ".repeat(150_000));
    expect(Date.now() - started).toBeLessThan(8000);
  });
});

describe("a header split across a line break", () => {
  it.each([
    ["a header split after PRIVATE", "-----BEGIN RSA PRIVATE\nKEY-----"],
    ["a header split after BEGIN", "-----BEGIN\nRSA PRIVATE KEY-----"],
    [
      "a header split mid-word, indented",
      "-----BEGIN RSA PRIV\n  ATE KEY-----",
    ],
    ["a header split before the dashes", "-----BEGIN PRIVATE KEY\n-----"],
  ])("sees %s", (_name, text) => {
    const findings = scanText("docs/a.md", text);
    expect(findings.map(finding => finding.rule)).toContain(
      "private-key-block",
    );
    expect(findings[0]?.description).toMatch(/split across a line break/u);
  });

  it("sees an access key id split across two lines", () => {
    expect(rules(`${awsKey.slice(0, 10)}\n${awsKey.slice(10)}`)).toContain(
      "aws-access-key-id",
    );
  });

  it("reports a whole key once, not again as a split one", () => {
    expect(rules(`${pem}\nnext line`)).toEqual(["private-key-block"]);
  });

  it("leaves two unrelated lines alone", () => {
    expect(rules("-----BEGIN\nsomething else entirely\n-----")).toEqual([]);
  });
});
