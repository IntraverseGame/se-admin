import { describe, expect, it } from "vitest";

import { scanText } from "./public-content.ts";

// More ways past the scanner, closed one by one: attribution anywhere in a line,
// more credential shapes, and personal or temporary paths. Fake credentials are
// built at run time from pieces; this file holds no secret-shaped literal.
const cat = (...parts: string[]): string => parts.join("");
const rep = (character: string, count: number): string =>
  character.repeat(count);
const rules = (text: string, path = "src/a.ts"): string[] =>
  scanText(path, text).map(finding => finding.rule);

describe("attribution", () => {
  const attribution = [
    cat("Co-Authored-", "By: Claude <12345+claude@users.noreply.github.com>"),
    cat("Co-authored-", "by: Windsurf <x@example.com>"),
    cat("Generated ", "with Cursor"),
    cat("Written ", "by Claude"),
    cat("\u{1F916} Generated ", "with GitHub Copilot"),
    cat("Created ", "with an AI assistant"),
    // Anywhere in a line, not only at its start.
    cat("// Generated ", "with Claude Code"),
    cat("> Generated ", "with Claude Code"),
    cat("<!-- Written ", "by ChatGPT -->"),
    cat("- Co-authored-", "by: Claude"),
    cat("Made ", "with Kiro"),
    cat("Assisted ", "by Copilot"),
    cat("Generated ", "using Gemini"),
    cat("/* built ", "with the help ", "of Junie */"),
  ];
  it.each(attribution)("refuses %s", line => {
    expect(rules(line, "docs/a.md")).toContain("ai-attribution");
  });

  it("allows prose that discusses the rule", () => {
    expect(
      rules("The hook refuses a Co-Authored-By trailer for any model."),
    ).toEqual([]);
    expect(rules("Generated files are never edited by hand.")).toEqual([]);
    expect(rules("Written by hand, reviewed by a person.")).toEqual([]);
  });
});

describe("more credential shapes", () => {
  it.each([
    ["basic-auth", `Authorization: ${cat("Bas", "ic")} ${rep("Q", 20)}==`],
    [
      "connection-string-password",
      `Server=h;Database=d;Password=${rep("z", 8)};`,
    ],
    ["connection-string-password", `Data Source=h;Uid=u;Pwd=${rep("z", 8)}`],
    [
      "chat-webhook-or-bot-token",
      cat(
        "https://discord",
        ".com/api/webhooks/",
        rep("1", 18),
        "/",
        rep("a", 40),
      ),
    ],
    ["chat-webhook-or-bot-token", `bot ${rep("1", 9)}:${rep("A", 35)}`],
    ["secret-assignment-bare", `password: ${rep("q", 8)}12345678 # a comment`],
    ["secret-assignment-bare", `export SECRET=${rep("q", 8)}12345678; echo`],
  ])("refuses %s", (rule, line) => {
    expect(rules(line)).toContain(rule);
  });

  it.each([
    "Authorization: Basic <credentials>",
    "Server=db;Database=app;Password=<password>;",
    "Server=db;Database=app;Password=${DB_PASSWORD};",
    "password: PasswordFieldValueType # a comment",
    "12:34:56",
  ])("allows %s", line => {
    expect(rules(line)).toEqual([]);
  });
});

describe("personal and temporary paths", () => {
  it.each([
    cat("/private/va", "r/folders/ab/cd/T/x"),
    cat("/private", "/tmp/session/x"),
    cat("/var", "/folders/ab/cd/T/x"),
    cat("/ro", "ot/project/x"),
  ])("refuses %s", line => {
    expect(rules(line)).toContain("local-absolute-path");
  });
  it.each([
    "src/root/index.ts",
    "the /root/ of the tree is a file",
    "/var/log/x",
  ])("allows %s", line => {
    expect(rules(line)).toEqual([]);
  });
});
