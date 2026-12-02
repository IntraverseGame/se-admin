import { describe, expect, it } from "vitest";

import {
  loadAllowlist,
  validateAllowlist,
} from "./public-content-allowlist.ts";
import { MAX_FILE_BYTES } from "./public-content-path-rules.ts";
import { scanFile, scanPath, scanText } from "./public-content.ts";
import { repositoryRoot } from "./workspace.ts";

// Every fake secret below is built at run time from pieces, so this file holds
// no secret-shaped literal and the scanner is not tripped by its own test.
const rep = (character: string, count: number): string =>
  character.repeat(count);
const rules = (text: string, path = "src/a.ts"): string[] =>
  scanText(path, text).map(finding => finding.rule);

describe("content rules: what is refused", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["private-key-block", `-----BEGIN ${"RSA "}PRIVATE KEY-----`],
    ["aws-access-key-id", `id: ${"AK" + "IA"}${rep("A", 16)}`],
    ["github-token", `t = ${"gh" + "p_"}${rep("a", 36)}`],
    ["github-token", `t = ${"github_" + "pat_"}${rep("a", 60)}`],
    ["npm-token", `//registry/:_x=${"np" + "m_"}${rep("a", 36)}`],
    ["slack-token", `${"xo" + "xb-"}${rep("1", 12)}`],
    ["google-api-key", `${"AI" + "za"}${rep("a", 35)}`],
    ["stripe-key", `${"sk" + "_live_"}${rep("a", 20)}`],
    ["jwt", `${"eyJ"}${rep("a", 12)}.${"eyJ"}${rep("b", 12)}.${rep("c", 12)}`],
    ["bearer-token", `Authorization: ${"Bear" + "er"} ${rep("a", 30)}`],
    ["cookie-value", `${"Set-" + "Cookie"}: session=${rep("a", 40)}`],
    [
      "url-credentials",
      `${"postgres"}://admin:${rep("p", 10)}@db.example.com/x`,
    ],
    ["secret-assignment", `const password = "${rep("q", 16)}";`],
    ["env-secret-assignment", `API_TOKEN=${rep("a", 24)}`],
    ["private-key-hex", `private_key: 0x${rep("a", 64)}`],
    ["npmrc-auth-token", `//registry.example.com/:_authToken=${rep("a", 12)}`],
    ["aws-arn-account", `arn:aws:iam::${rep("1", 12)}:role/x`],
    ["cloud-account-id", `account_id: ${rep("2", 12)}`],
    [
      "cloud-resource-hostname",
      `https://abc123.execute-api.eu-north-1.${"amazon" + "aws.com"}/x`,
    ],
    ["internal-hostname", `https://admin.stage${".inter" + "nal"}/x`],
    ["private-ip", `host: ${["10", "0", "3", "7"].join(".")}`],
    ["private-ip", `host: ${["192", "168", "1", "20"].join(".")}`],
    [
      "private-repository-link",
      `https://github.com/IntraverseGame/${"some-private-repo"}`,
    ],
    ["email-address", `contact ${"jane.doe"}@${"acme"}.io`],
    ["local-absolute-path", `/${"Users"}/${"someone"}/project/file.ts`],
    ["local-absolute-path", `C:\\${"Users"}\\${"someone"}\\file`],
    ["ai-attribution", `${"Generated"} with [Claude Code]`],
    ["ai-attribution", `${"noreply"}@${"anthropic"}.com`],
  ];
  it.each(cases)("%s", (rule, text) => {
    expect(rules(text)).toContain(rule);
  });
});

describe("content rules: what is allowed", () => {
  it.each([
    "contact me at someone@example.com",
    "git@github.com:IntraverseGame/se-admin.git",
    "https://github.com/IntraverseGame/se-client-kit",
    "https://github.com/IntraverseGame/se-admin/security/advisories/new",
    "12345+someone@users.noreply.github.com",
    "const password = process.env.PASSWORD_FILE_NAME_VALUE;",
    'const secret = "<your-secret-value-here>";',
    "API_TOKEN=<token>",
    "API_TOKEN=${TOKEN_FROM_ENV_VAR_VALUE}",
    "postgres://user:changeme@localhost/db",
    "host: 192.0.2.7",
    "version: 1.2.3.4",
    "listen on 127.0.0.1:3000",
    "netmask 255.255.255.0",
    "the settings.local.json file",
    "/home/runner/work/se-admin/se-admin",
    "curl -H 'Authorization: Bearer <token>'",
    "sha256 " + "a".repeat(64),
  ])("%s", text => {
    expect(rules(text)).toEqual([]);
  });

  it("honours an inline marker that gives a reason, for that rule only", () => {
    const address = `${"jane.doe"}@${"acme"}.dev`;
    expect(
      rules(
        `${address} // public-content: allow email-address -- the maintainer`,
      ),
    ).toEqual([]);
    expect(
      rules(
        `// public-content: allow email-address -- the maintainer\n${address}`,
      ),
    ).toEqual([]);
    expect(
      rules(`${address} // public-content: allow jwt -- wrong rule`),
    ).toEqual(["email-address"]);
    expect(
      rules(`${address} // public-content: allow email-address --`),
    ).toEqual(["email-address"]);
  });

  it("honours a path allowlist entry for that rule and path only", () => {
    const address = `${"jane.doe"}@${"acme"}.dev`;
    const entry = {
      rule: "email-address",
      path: "docs/",
      reason: "maintainer contact page",
    };
    expect(scanText("docs/a.md", address, [entry])).toEqual([]);
    expect(scanText("src/a.md", address, [entry])).toHaveLength(1);
  });
});

describe("path rules", () => {
  it.each([
    ["env-file", ".env"],
    ["env-file", ".env.production"],
    ["key-or-certificate-file", "certs/server.pem"],
    ["key-or-certificate-file", "id_ed25519"],
    ["capture-or-dump-file", "debug/session.har"],
    ["capture-or-dump-file", "data.sqlite"],
    ["local-agent-state", ".claude/settings.local.json"],
    ["credentials-file", ".netrc"],
  ])("%s: %s", (rule, path) => {
    expect(scanPath(path, 10).map(finding => finding.rule)).toContain(rule);
  });

  it("allows .env.example and ordinary files", () => {
    expect(scanPath(".env.example", 10)).toEqual([]);
    expect(scanPath("src/main.tsx", 10)).toEqual([]);
  });

  it("flags a file over the size limit", () => {
    expect(
      scanPath("a.bin", MAX_FILE_BYTES + 1).map(finding => finding.rule),
    ).toEqual(["large-file"]);
  });
});

describe("scanFile", () => {
  it("skips the text rules for binary content but still applies the path rules", () => {
    const binary = new Uint8Array([0, 1, 2, 3]);
    expect(scanFile("logo.png", binary)).toEqual([]);
    expect(scanFile("x.pem", binary).map(finding => finding.rule)).toEqual([
      "key-or-certificate-file",
    ]);
  });

  it("never reports the matched text", () => {
    const secret = `${"gh" + "p_"}${rep("a", 36)}`;
    const [finding] = scanFile("a.ts", new TextEncoder().encode(secret));
    expect(JSON.stringify(finding)).not.toContain(secret);
  });
});

describe("the allowlist file", () => {
  it("is valid and holds no secret-rule exception", () => {
    const entries = loadAllowlist(repositoryRoot());
    expect(validateAllowlist(entries)).toEqual([]);
    const secretRules = [
      "private-key-block",
      "aws-access-key-id",
      "github-token",
      "npm-token",
      "jwt",
      "secret-assignment",
      "env-secret-assignment",
      "private-key-hex",
      "npmrc-auth-token",
      "bearer-token",
      "cookie-value",
      "url-credentials",
    ];
    for (const entry of entries) expect(secretRules).not.toContain(entry.rule);
  });

  it("rejects an entry with no reason, a glob, or an unknown rule", () => {
    expect(
      validateAllowlist([{ rule: "email-address", path: "a", reason: "" }]),
    ).toHaveLength(1);
    expect(
      validateAllowlist([
        { rule: "email-address", path: "a/*", reason: "long enough reason" },
      ]),
    ).toHaveLength(1);
    expect(
      validateAllowlist([
        { rule: "nope", path: "a", reason: "long enough reason" },
      ]),
    ).toHaveLength(1);
  });
});
