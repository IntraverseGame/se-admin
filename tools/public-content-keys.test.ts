import { describe, expect, it } from "vitest";

import { NEVER_ALLOWED } from "./public-content-rules.ts";
import { scanText } from "./public-content.ts";

// The shapes the scanner added for key material, chat tokens, public addresses,
// and attribution. Every fake value is built at run time from pieces; this file
// holds no secret-shaped literal.
const cat = (...parts: string[]): string => parts.join("");
const rules = (text: string, path = "src/a.ts"): string[] =>
  scanText(path, text).map(finding => finding.rule);
/** Addresses are written with underscores here and joined at run time. */
const addr = (text: string): string => text.replaceAll("_", ".");

const words = (count: number): string =>
  [
    "alpha",
    "bravo",
    "cargo",
    "delta",
    "eagle",
    "fable",
    "gamma",
    "hotel",
    "india",
    "joker",
    "karma",
    "lemon",
    "mango",
    "novel",
    "olive",
    "piano",
    "queen",
    "radio",
    "sugar",
    "tiger",
    "unity",
    "vivid",
    "wagon",
    "yacht",
  ]
    .slice(0, count)
    .join(" ");

describe("chat bot tokens", () => {
  const telegram = cat("123456789", ":", "AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw");
  it.each([
    ["a bare token", telegram],
    ["a token after bot", `bot${telegram}`],
    [
      "a token in an API address",
      `https://api.telegram.org/bot${telegram}/getMe`,
    ],
    ["a token in a string", `const t = "${telegram}";`],
  ])("sees %s", (_name, text) => {
    expect(rules(text)).toContain("chat-webhook-or-bot-token");
  });

  it("does not see a time or a port", () => {
    expect(rules("at 12:30:45 on port 8080:tcp")).toEqual([]);
  });
});

describe("a 0x-prefixed 32-byte value", () => {
  const key = cat("0", "x", "ab12".repeat(16));
  it("is flagged and never excusable", () => {
    expect(rules(`const k = "${key}";`)).toContain("private-key-hex-bare");
    expect(
      rules(
        `${key} // public-content: allow private-key-hex-bare -- fixture here`,
      ),
    ).toContain("private-key-hex-bare");
    expect(NEVER_ALLOWED.has("private-key-hex-bare")).toBe(true);
  });

  it.each([
    `transaction hash ${key}`,
    `merkle root: ${key}`,
    `digest=${key}`,
    `block ${key}`,
  ])("leaves a hash alone when the line says so: %s", line => {
    expect(rules(line)).toEqual([]);
  });

  it("needs exactly 64 hex digits", () => {
    expect(rules(`${key}a`)).toEqual([]);
    expect(rules(key.slice(0, -1))).toEqual([]);
  });
});

describe("a recovery phrase", () => {
  it.each([
    `mnemonic: "${words(12)}"`,
    `const seedPhrase = '${words(24)}'`,
    `seed phrase = ${words(12)}`,
    `Recovery phrase: ${words(15)}`,
    `backup_phrase: ${words(12)}`,
  ])("is flagged: %#", line => {
    expect(rules(line)).toContain("mnemonic-phrase");
  });

  it("is never excusable", () => {
    expect(NEVER_ALLOWED.has("mnemonic-phrase")).toBe(true);
    expect(
      rules(
        `mnemonic: ${words(12)} // public-content: allow mnemonic-phrase -- fixture here`,
      ),
    ).toContain("mnemonic-phrase");
  });

  it.each([
    `mnemonic: ${words(11)}`,
    "The seed phrase is never stored by the app and the vault does not keep it anywhere.",
    "A mnemonic is a list of words.",
    `words ${words(12)}`,
  ])("leaves prose and short lists alone: %#", line => {
    expect(rules(line)).toEqual([]);
  });
});

describe("a public IPv4 address", () => {
  it.each([
    "8_8_8_8",
    "1_1_1_1",
    "93_184_216_34",
    "34_120_5_9",
    "172_32_0_1",
    "100_63_1_1",
  ])("flags %s", address => {
    expect(rules(`host: ${addr(address)}`)).toContain("public-ip");
    expect(rules(`connect(${addr(address)})`)).toContain("public-ip");
  });

  it.each([
    "127_0_0_1",
    "0_0_0_0",
    "10_1_2_3",
    "192_168_1_1",
    "172_16_0_9",
    "169_254_169_254",
    "192_0_2_1",
    "198_51_100_9",
    "203_0_113_5",
    "255_255_255_255",
    "255_255_255_0",
    "224_0_0_1",
    "100_64_0_1",
  ])("allows %s (private, loopback, documentation, or reserved)", address => {
    expect(rules(`host: ${addr(address)}`)).not.toContain("public-ip");
  });

  it.each([
    "version: 1.2.3.4",
    "v1.2.3.4",
    "release 5.6.7.8",
    "pkg@1.2.3.4",
    "1.2.3.4-beta",
    "1.2.3.4.5",
    "256.1.1.1",
    "build 1.2.3.45678",
  ])("does not read %s as an address", text => {
    expect(rules(text)).not.toContain("public-ip");
  });

  it.each(["server", "driver", "dev", "env", "srv", "believer"])(
    "does not take the word %s for a version label",
    word => {
      expect(rules(`${word} ${addr("52_1_2_3")}`)).toContain("public-ip");
    },
  );

  it("is a hygiene rule: a reasoned marker excuses it, a credential rule is not", () => {
    expect(NEVER_ALLOWED.has("public-ip")).toBe(false);
    expect(
      rules(
        "host: 8.8.8.8 // public-content: allow public-ip -- a public resolver example",
      ),
    ).not.toContain("public-ip");
  });
});

describe("attribution, more shapes", () => {
  it.each([
    cat("Done with the help ", "of ChatGPT"),
    cat("with assistance ", "from Copilot"),
    cat("Powered ", "by Claude"),
    cat("Reviewed-", "by: Copilot"),
    cat("Assisted-", "by: ChatGPT"),
    cat("Signed-off-", "by: Claude <x@example.com>"),
    cat("Refactored ", "using Codex"),
    cat("Reviewed ", "by Gemini"),
  ])("flags %s", text => {
    expect(rules(text, "docs/a.md")).toContain("ai-attribution");
  });

  it("leaves other trailers and sentences alone", () => {
    expect(rules("Reviewed-by: Ada Lovelace", "docs/a.md")).toEqual([]);
    expect(rules("The reviewer agent reviews the diff.", "docs/a.md")).toEqual(
      [],
    );
  });
});
