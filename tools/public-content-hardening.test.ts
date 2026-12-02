import { describe, expect, it } from "vitest";

import { validateAllowlist } from "./public-content-allowlist.ts";
import { pathRules } from "./public-content-path-rules.ts";
import { NEVER_ALLOWED, contentRules } from "./public-content-rules.ts";
import { scanFile, scanText } from "./public-content.ts";

// Cases from the first review of the scanner: each was a way past the net. Fake
// credentials are built at run time; this file holds no secret-shaped literal.
const cat = (...parts: string[]): string => parts.join("");
const rep = (character: string, count: number): string =>
  character.repeat(count);
const rules = (text: string, path = "src/a.ts"): string[] =>
  scanText(path, text).map(finding => finding.rule);
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const KEY = cat("-----BEGIN ", "RSA ", "PRIVATE KEY-----");

describe("credentials are never excusable", () => {
  it("ignores an inline marker for a credential rule", () => {
    const token = cat("gh", "p_", rep("a", 36));
    expect(
      rules(`${token} // public-content: allow github-token -- test`),
    ).toEqual(["github-token"]);
    expect(
      rules(`// public-content: allow private-key-block -- test\n${KEY}`),
    ).toEqual(["private-key-block"]);
  });

  it.each([
    ["bearer-token", `Authorization: ${cat("Bear", "er")} ${rep("a", 30)}`],
    ["basic-auth", `Authorization: ${cat("Bas", "ic")} ${rep("Q", 20)}==`],
    ["cookie-value", `${cat("Set-", "Cookie")}: s=${rep("a", 40)}`],
    [
      "url-credentials",
      `${cat("post", "gres")}://u:${rep("p", 10)}@h.example.com/d`,
    ],
    ["secret-assignment", `const password = "${rep("q", 16)}";`],
    ["secret-assignment-bare", `password: ${rep("q", 8)}12345678`],
    ["env-secret-assignment", `API_TOKEN=${rep("a", 24)}`],
    [
      "connection-string-password",
      `Server=h;Database=d;Password=${rep("z", 8)};`,
    ],
  ])(
    "ignores a marker and a path entry for the heuristic rule %s",
    (rule, line) => {
      const marker = `// public-content: allow ${rule} -- a fixture`;
      expect(rules(`${line} ${marker}`)).toContain(rule);
      expect(rules(`${marker}\n${line}`)).toContain(rule);
      const entry = { rule, path: "src/a.ts", reason: "a long enough reason" };
      expect(scanText("src/a.ts", line, [entry]).map(f => f.rule)).toContain(
        rule,
      );
      expect(validateAllowlist([entry]).join()).toMatch(/never be excused/u);
      expect(NEVER_ALLOWED.has(rule)).toBe(true);
    },
  );

  it("ignores a path allowlist entry for a credential rule, and refuses the entry", () => {
    const entry = {
      rule: "private-key-block",
      path: "src/a.ts",
      reason: "a long enough reason",
    };
    expect(
      scanText("src/a.ts", KEY, [entry]).map(finding => finding.rule),
    ).toEqual(["private-key-block"]);
    expect(validateAllowlist([entry]).join()).toMatch(/never be excused/u);
  });

  it("keeps the never-allowed set to rules and path rules that exist", () => {
    const known = new Set([
      ...contentRules.map(rule => rule.id),
      ...pathRules.map(rule => rule.id),
    ]);
    for (const id of NEVER_ALLOWED) expect(known.has(id)).toBe(true);
  });
});

describe("files that try to hide from the scanner", () => {
  it("does not skip a file that starts with a NUL byte", () => {
    const hidden = new Uint8Array([0, ...bytes(`\n${KEY}\n`)]);
    const found = scanFile("src/a.ts", hidden).map(finding => finding.rule);
    expect(found).toContain("private-key-block");
    expect(found).toContain("text-file-with-nul");
  });

  it("decodes UTF-16 text, with either byte order", () => {
    const text = `${KEY}\n`;
    const le = new Uint8Array([
      0xff,
      0xfe,
      ...[...text].flatMap(character => [character.codePointAt(0) ?? 0, 0]),
    ]);
    const be = new Uint8Array([
      0xfe,
      0xff,
      ...[...text].flatMap(character => [0, character.codePointAt(0) ?? 0]),
    ]);
    for (const content of [le, be]) {
      expect(
        scanFile("notes.txt", content).map(finding => finding.rule),
      ).toContain("private-key-block");
    }
  });

  it("decodes UTF-16 without a byte order mark, whatever the file is called", () => {
    const text = `${KEY}\n`;
    const le = new Uint8Array(
      [...text].flatMap(character => [character.codePointAt(0) ?? 0, 0]),
    );
    const be = new Uint8Array(
      [...text].flatMap(character => [0, character.codePointAt(0) ?? 0]),
    );
    for (const content of [le, be]) {
      for (const name of ["a.dat", "a.ini", "NOTES", "notes.txt", "src/a.ts"]) {
        const found = scanFile(name, content).map(finding => finding.rule);
        expect(found).toContain("private-key-block");
        expect(found).toContain("text-file-with-nul");
      }
    }
  });

  it("treats a NUL in a file of no known binary type as a finding, and in a known one as ordinary", () => {
    const odd = new Uint8Array([1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 0, 11]);
    expect(scanFile("NOTES", odd).map(finding => finding.rule)).toContain(
      "text-file-with-nul",
    );
    expect(scanFile("a.dat", odd).map(finding => finding.rule)).toContain(
      "text-file-with-nul",
    );
    expect(scanFile("logo.png", odd)).toEqual([]);
    expect(scanFile("font.woff2", odd)).toEqual([]);
  });

  it("finds a NUL that comes after the first 8 KiB", () => {
    const late = new Uint8Array([...bytes(rep("x", 20_000)), 0, ...bytes(KEY)]);
    expect(scanFile("a.ts", late).map(finding => finding.rule)).toContain(
      "text-file-with-nul",
    );
  });

  it("scans a real binary for credential shapes only", () => {
    const token = cat("gh", "p_", rep("a", 36));
    const png = new Uint8Array([
      0x89,
      0x50,
      0x4e,
      0x47,
      0,
      0,
      ...bytes(`meta ${token} meta`),
    ]);
    expect(scanFile("logo.png", png).map(finding => finding.rule)).toEqual([
      "github-token",
    ]);
    const harmless = new Uint8Array([
      0x89,
      0x50,
      0x4e,
      0x47,
      0,
      0,
      ...bytes(cat("someone@acme", ".dev")),
    ]);
    expect(scanFile("logo.png", harmless)).toEqual([]);
  });

  it("finds a credential in a very long line, in any window", () => {
    const token = cat("gh", "p_", rep("a", 36));
    for (const offset of [0, 19_990, 45_000]) {
      const line = `${rep("x", offset)} ${token} ${rep("y", 60_000)}`;
      expect(rules(line)).toContain("github-token");
    }
  });

  it("stays fast on a pathological line", () => {
    const started = Date.now();
    rules(`${rep("a", 300_000)}@${rep("b.", 100_000)}`);
    expect(Date.now() - started).toBeLessThan(3000);
  });
});

describe("secret assignments", () => {
  it.each([
    `const jwtSecret = "${rep("q", 16)}";`,
    `dbPassword: "${rep("q", 16)}"`,
    `password: ${rep("q", 8)}12345678`,
    `AWS_SECRET_ACCESS_KEY=${rep("A", 20)}1`,
    `aws_secret_access_key = "${rep("q", 20)}"`,
    `STRIPE_WEBHOOK_SECRET="${rep("q", 20)}"`,
  ])("refuses %s", line => {
    expect(rules(line).length).toBeGreaterThan(0);
  });

  it.each([
    "password: string",
    "password: PasswordFieldValueType",
    "const secret = options.secretProvider;",
    "apiKey: <your-api-key-here>",
    'password = "changeme"',
    'const secret = "example-secret";',
  ])("allows %s", line => {
    expect(rules(line)).toEqual([]);
  });

  it("no longer excuses a long value just because it starts with test or fake", () => {
    expect(rules(`const password = "test${rep("q", 20)}";`)).toContain(
      "secret-assignment",
    );
    expect(rules(`const password = "fake${rep("Z", 20)}9";`)).toContain(
      "secret-assignment",
    );
  });
});

describe("provider tokens and account ids", () => {
  it.each([
    cat("sk-", "ant-api03-", rep("a", 30)),
    cat("sk-", "proj-", rep("a", 30)),
    cat("gl", "pat-", rep("a", 24)),
    cat("GOC", "SPX-", rep("a", 24)),
    cat("S", "G.", rep("a", 20), ".", rep("b", 20)),
    cat("hf", "_", rep("a", 34)),
  ])("refuses a provider token", token => {
    expect(rules(`value ${token}`).length).toBeGreaterThan(0);
  });

  it("refuses a Cloudflare account id and a zone id", () => {
    expect(rules(`account_id = "${rep("a", 32)}"`)).toContain(
      "cloud-account-id",
    );
    expect(rules(`"zone_id": "${rep("0", 32)}"`)).toContain("cloud-account-id");
  });
});

describe("hosts and links", () => {
  it.each([
    cat("https://project.pages", ".dev/x"),
    cat("https://worker.account.workers", ".dev"),
    cat("https://app.intra", "verse.io"),
    cat('host: "db', '.internal"'),
    cat("postgres://svc", ".local:5432/db"),
    cat("http://api.svc.cluster", ".local/x"),
    cat("ssh admin@build", ".corp"),
    cat("host: db", ".internal"),
    cat("connect to db", ".internal:5432"),
    cat("server = cache.stage", ".lan"),
  ])("refuses %s", text => {
    expect(rules(text).length).toBeGreaterThan(0);
  });

  it.each([
    "const kind = error.internal;",
    "see settings.local.json for the local file",
    "this.local = true;",
    "https://example.com/a",
    "http://localhost:5173",
    "the error.internal, then the next",
    "see error.internal.",
    "a host.local property",
  ])("allows %s", text => {
    expect(rules(text)).toEqual([]);
  });

  it.each([
    cat("github.com/intraverse", "game/some-private-repo"),
    cat(
      "https://api.github.com/repos/Intraverse",
      "Game/some-private-repo/issues",
    ),
    cat(
      "https://raw.githubusercontent.com/Intraverse",
      "Game/some-private-repo/main/a",
    ),
    cat("ghcr.io/Intraverse", "Game/some-private-image"),
  ])("refuses the repository link %s", text => {
    expect(rules(text)).toContain("private-repository-link");
  });
});

describe("secret-bearing paths", () => {
  it.each([
    ".dev.vars",
    ".dev.vars.production",
    ".wrangler/state/x",
    "infra/terraform.tfstate",
    "keys/AuthKey.p8",
    "secrets.env",
    cat("prod.env", ".local"),
  ])("refuses %s", path => {
    expect(scanFile(path, bytes("x")).length).toBeGreaterThan(0);
  });
  it("still allows .env.example and an ordinary file", () => {
    expect(scanFile(".env.example", bytes("A=\n"))).toEqual([]);
    expect(
      scanFile("src/environment.ts", bytes("export const a = 1;\n")),
    ).toEqual([]);
  });
});
