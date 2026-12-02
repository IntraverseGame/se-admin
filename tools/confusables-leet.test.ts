import { describe, expect, it } from "vitest";

import { hasAttribution, identityAttribution } from "./commit-messages.ts";
import {
  foldConfusables,
  leetVariants,
  normalizeForMatching,
} from "./confusables.ts";
import { scanText } from "./public-content.ts";

// Non-ASCII letters are built from their code points: this file stays ASCII.
const ch = (code: number): string => String.fromCodePoint(code);
const A_ACUTE = ch(0xe1);
const COMBINING_ACUTE = ch(0x03_01);
const COMBINING_DIAERESIS = ch(0x03_08);

// Names are built from pieces for the scanner's own rules.
const claude = (middle: string): string => ["Cl", middle, "ude"].join("");
const codex = (middle: string): string => ["Cod", middle, "x"].join("");
const rules = (text: string, path = "docs/a.md"): string[] =>
  scanText(path, text).map(finding => finding.rule);

const object = (author: string, committer = "Ada <ada@example.com>") =>
  `tree 0\nauthor ${author} 1767225600 +0000\ncommitter ${committer} 1767225600 +0000\n\nfeat: x\n`;

describe("normalizeForMatching removes accents and combining marks", () => {
  it("folds an accented letter, a combining mark and a diaeresis", () => {
    expect(normalizeForMatching(claude(A_ACUTE))).toBe("Claude");
    expect(normalizeForMatching(claude(`a${COMBINING_ACUTE}`))).toBe("Claude");
    expect(normalizeForMatching(`Cl${A_ACUTE}${COMBINING_DIAERESIS}ude`)).toBe(
      "Claude",
    );
  });

  it("folds full-width and mathematical letters and drops invisible characters", () => {
    expect(normalizeForMatching(`${ch(0xff_23)}laude`)).toBe("Claude");
    expect(normalizeForMatching(`C${ch(0x20_0b)}laude`)).toBe("Claude");
    expect(normalizeForMatching(`C${ch(0x1_d4_25)}aude`)).toBe("Claude");
  });

  it("folds a lookalike after the accent is gone", () => {
    // A Cyrillic a carrying an acute accent.
    expect(
      normalizeForMatching(claude(`${ch(0x04_30)}${COMBINING_ACUTE}`)),
    ).toBe("Claude");
  });

  it("keeps newlines, so line numbers stay right", () => {
    const text = `a${COMBINING_ACUTE}\nb\n\nc`;
    expect(normalizeForMatching(text).split("\n")).toHaveLength(4);
  });

  it("leaves ordinary ASCII alone", () => {
    expect(normalizeForMatching("plain text, 1 + 2 = 3\n")).toBe(
      "plain text, 1 + 2 = 3\n",
    );
  });
});

describe("more lookalikes fold to a Latin letter", () => {
  it.each([
    [0x03_b5, "e"],
    [0x03_b3, "y"],
    [0x03_b7, "n"],
    [0x03_bc, "u"],
    [0x03_c9, "w"],
    [0x04_61, "w"],
    [0x05_0d, "g"],
    [0x05_7d, "u"],
    [0x05_85, "o"],
    [0x05_78, "n"],
    [0xf8, "o"],
    [0x01_11, "d"],
    [0x01_42, "l"],
    [0x1d_05, "d"],
    [0x1d_18, "p"],
    [0x1d_1b, "t"],
    [0xa7_30, "f"],
  ])("folds %s to %s", (code, letter) => {
    expect(foldConfusables(ch(code))).toBe(letter);
  });

  it("still replaces one character with one character", () => {
    const text = [0x03_b5, 0x05_85, 0x1d_05, 0x04_30]
      .map(code => ch(code))
      .join("");
    expect(foldConfusables(text)).toHaveLength(text.length);
  });
});

describe("leetVariants", () => {
  it("is empty for text with nothing to fold", () => {
    expect(leetVariants("plain words only")).toEqual([]);
    expect(leetVariants("")).toEqual([]);
  });

  it("reads digits and symbols as the letters they imitate", () => {
    expect(leetVariants("C0d3x")).toEqual(["Codex"]);
    expect(leetVariants("Cl4ude")).toEqual(["Claude"]);
    expect(leetVariants("$t4rt")).toEqual(["start"]);
    expect(leetVariants("@ider")).toEqual(["aider"]);
  });

  it("reads a 1 as an l and as an i, in two variants", () => {
    expect(leetVariants("C1aude")).toEqual(["Claude", "Ciaude"]);
    expect(leetVariants("Gem1n1")).toEqual(["Gemlnl", "Gemini"]);
  });
});

describe("a tool named with digits does not slip past the attribution rules", () => {
  it.each([
    codex("3"),
    claude("4"),
    "C1aude",
    "Cl4ud3",
    "Ch4tGPT",
    "C0pilot",
    "Cop1lot",
    "Gem1ni",
    "G3mini",
    "Cur5or",
    "W1ndsurf",
    "D3v1n",
    "K1ro",
  ])("in a commit message: %s", tool => {
    expect(
      hasAttribution(`feat: x\n\nCo-Authored-By: ${tool} <a@example.com>\n`),
    ).toBe(true);
    expect(hasAttribution(`Generated with ${tool}`)).toBe(true);
    expect(hasAttribution(`Powered by ${tool}`)).toBe(true);
  });

  it("with the verb spelled the same way", () => {
    expect(hasAttribution(`g3n3rat3d with ${claude("a")} Code`)).toBe(true);
    expect(hasAttribution(`m4de with ${codex("e")}`)).toBe(true);
    expect(hasAttribution(`Writt3n by ${claude("a")}`)).toBe(true);
  });

  it("in an author or committer name", () => {
    expect(identityAttribution(object("C1aude <a@example.com>"))).toBe(true);
    expect(
      identityAttribution(
        object("Ada <ada@example.com>", `${codex("3")} Bot <b@x.test>`),
      ),
    ).toBe(true);
    expect(
      identityAttribution(object("Ada <ada@example.com>", "Gr0k <b@x.test>")),
    ).toBe(true);
    expect(identityAttribution(object("Ada <ada@example.com>"))).toBe(false);
  });

  it("in the scanner: a comment, a quote, a list entry and an HTML comment", () => {
    expect(rules(`// Generated with ${codex("3")}`, "src/a.ts")).toContain(
      "ai-attribution",
    );
    expect(rules(["> Made with C", "1", "aude Code"].join(""))).toContain(
      "ai-attribution",
    );
    expect(rules(["- Co-authored-by: Cl", "4", "ude"].join(""))).toContain(
      "ai-attribution",
    );
    expect(rules(["<!-- Written by Ch", "4", "tGPT -->"].join(""))).toContain(
      "ai-attribution",
    );
  });

  it("in the scanner: the finding says how the name was spelled, on the right line", () => {
    const [finding] = scanText(
      "docs/a.md",
      "one\ntwo\nMade with C1aude Code\n",
    );
    expect(finding?.rule).toBe("ai-attribution");
    expect(finding?.line).toBe(3);
    expect(finding?.description).toContain("digits or symbols");
  });

  it("in the scanner: an accented name and a combining mark", () => {
    expect(rules(`Generated with ${claude(A_ACUTE)} Code`)).toContain(
      "ai-attribution",
    );
    expect(
      rules(`Generated with ${claude(`a${COMBINING_ACUTE}`)} Code`),
    ).toContain("ai-attribution");
  });
});

describe("the digit reading stays out of everything else", () => {
  it.each([
    "Version 3.5.1 was released on 2026-12-02, built with Vite 8 and Node 24.",
    "Made by Intraverse in 2026.",
    "Windows 10 was made by 1000 engineers in 5 teams.",
    "h4ppy birthday, 7 made 3 cakes with 1 oven",
    "Written by the 4 maintainers; reviewed by 2 people.",
    "const total = 0x1f + 3; // generated by the build from 5 files",
    "| 1 | made by | 3 |",
    "$5 made with $7 of credit",
  ])("does not flag %j", text => {
    expect(hasAttribution(text)).toBe(false);
    expect(rules(text)).toEqual([]);
  });

  it("does not change what a credential rule sees", () => {
    const awsKey = ["AK", "IA", "ABCDEFGHIJKLMNOP"].join("");
    expect(rules(`key ${awsKey}`, "src/a.ts").length).toBeGreaterThan(0);
    expect(
      rules("sha 0123456789abcdef0123456789abcdef01234567", "src/a.ts"),
    ).toEqual([]);
  });

  it("does not flag ordinary non-Latin prose or accented words", () => {
    expect(
      rules(
        `${ch(0x43_f)}${ch(0x440)}${ch(0x438)}${ch(0x432)}${ch(0x435)}${ch(0x442)} ${ch(0x43c)}${ch(0x438)}${ch(0x440)}`,
      ),
    ).toEqual([]);
    expect(
      rules(
        `caf${ch(0xe9)} cr${ch(0xe8)}me br${ch(0xfb)}l${ch(0xe9)}e na${ch(0xef)}ve`,
      ),
    ).toEqual([]);
    expect(
      hasAttribution(
        `d${ch(0xe9)}j${ch(0xe0)} vu, ${ch(0xfc)}ber, ${ch(0xf1)}and${ch(0xfa)}`,
      ),
    ).toBe(false);
  });
});
