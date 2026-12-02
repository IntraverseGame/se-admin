import { describe, expect, it } from "vitest";

import { hasAttribution, identityAttribution } from "./commit-messages.ts";
import { foldConfusables } from "./confusables.ts";
import { scanText } from "./public-content.ts";

// The lookalike letters are written as escapes: this file stays ASCII, so a
// reader sees what the fixture holds.
const CYRILLIC_A = "\u0430";
const CYRILLIC_E = "\u0435";
const CYRILLIC_O = "\u043E";
const CYRILLIC_I = "\u0456";
const GREEK_O = "\u03BF";
const CYRILLIC_CAPITAL_A = "\u0410";

// Names are built from pieces for the scanner's own rules.
const claude = (a: string): string => ["Cl", a, "ude"].join("");
const rules = (text: string, path = "docs/a.md"): string[] =>
  scanText(path, text).map(finding => finding.rule);

const object = (author: string, committer = "Ada <ada@example.com>") =>
  `tree 0\nauthor ${author} 1767225600 +0000\ncommitter ${committer} 1767225600 +0000\n\nfeat: x\n`;

describe("foldConfusables", () => {
  it("folds Cyrillic, Greek and non-ASCII Latin lookalikes to Latin", () => {
    expect(
      foldConfusables(`${CYRILLIC_A}${CYRILLIC_E}${CYRILLIC_O}${GREEK_O}`),
    ).toBe("aeoo");
    expect(foldConfusables(`${CYRILLIC_CAPITAL_A}${CYRILLIC_I}`)).toBe("Ai");
    expect(foldConfusables("\u0131\u0261")).toBe("ig");
  });

  it("leaves ASCII, other text and line breaks alone", () => {
    expect(foldConfusables("plain text\nsecond line")).toBe(
      "plain text\nsecond line",
    );
    expect(foldConfusables("\u4F60\u597D \u00E9")).toBe("\u4F60\u597D \u00E9");
  });

  it("replaces one character with one character", () => {
    const text = `a${CYRILLIC_A}b${GREEK_O}c`;
    expect(foldConfusables(text)).toHaveLength(text.length);
  });
});

describe("a lookalike letter does not hide an attribution", () => {
  it.each([
    ["a Cyrillic a", CYRILLIC_A],
    ["a plain a", "a"],
  ])("in a commit message with %s in the tool name", (_name, letter) => {
    const name = claude(letter);
    expect(
      hasAttribution(`feat: x\n\nCo-Authored-By: ${name} <a@example.com>\n`),
    ).toBe(true);
  });

  it("in a commit message: a folded verb or tool", () => {
    const generated = ["g", CYRILLIC_E, "nerated"].join("");
    expect(hasAttribution(`${generated} with ${claude("a")} Code`)).toBe(true);
    expect(
      hasAttribution(
        `Written by ${["Chat", "G", "\u0420", "T"].join("")} today`,
      ),
    ).toBe(true);
  });

  it("in an author or committer name", () => {
    expect(
      identityAttribution(object(`${claude(CYRILLIC_A)} <a@example.com>`)),
    ).toBe(true);
    expect(
      identityAttribution(
        object(
          "Ada <ada@example.com>",
          `${claude(CYRILLIC_A)} Code <b@x.test>`,
        ),
      ),
    ).toBe(true);
    expect(identityAttribution(object("Ada <ada@example.com>"))).toBe(false);
  });

  it("in the scanner: a comment, a quoted line and a list entry", () => {
    const tool = claude(CYRILLIC_A);
    expect(rules(`// Generated with ${tool} Code`, "src/a.ts")).toContain(
      "ai-attribution",
    );
    expect(rules(`> Generated with ${tool} Code`)).toContain("ai-attribution");
    expect(rules(`- Co-authored-by: ${tool}`)).toContain("ai-attribution");
  });

  it("in the scanner: a lookalike letter inside a credential shape", () => {
    const awsKey = ["AK", "\u0406", "A", "ABCDEFGHIJKLMNOP"].join("");
    expect(rules(`key ${awsKey}`, "src/a.ts").length).toBeGreaterThan(0);
  });

  it("does not flag ordinary non-Latin prose", () => {
    expect(
      rules("\u043F\u0440\u0438\u0432\u0435\u0442 \u043C\u0438\u0440"),
    ).toEqual([]);
    expect(rules("\u03B1\u03B2\u03B3 text")).toEqual([]);
  });
});
