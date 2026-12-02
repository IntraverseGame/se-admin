import { describe, expect, it } from "vitest";

import { hex } from "./source-characters-ranges.ts";
import { checkCharacters } from "./source-characters.ts";

// Every non-ASCII character here is built from its code point, so this file is
// itself plain ASCII and the check can run over it.
const ch = (code: number): string => String.fromCodePoint(code);

const messages = (path: string, text: string): string[] =>
  checkCharacters(path, text).map(finding => finding.message);

describe("Markdown", () => {
  it.each([
    ["an en dash", 0x20_13],
    ["an em dash", 0x20_14],
    ["an ellipsis", 0x20_26],
    ["a middle dot", 0xb7],
    ["a multiplication sign", 0xd7],
    ["a left arrow", 0x21_90],
    ["an up arrow", 0x21_91],
    ["a right arrow", 0x21_92],
    ["a down arrow", 0x21_93],
    ["a left-right arrow", 0x21_94],
    ["an up-down arrow", 0x21_95],
    ["a box-drawing light horizontal", 0x25_00],
    ["a box-drawing light vertical", 0x25_02],
    ["a box-drawing down and right", 0x25_0c],
    ["a box-drawing light arc", 0x25_7f],
    ["an up triangle", 0x25_b2],
    ["a down triangle", 0x25_bc],
  ])("allows %s", (_name, code) => {
    expect(messages("docs/a.md", `x ${ch(code)} y\n`)).toEqual([]);
    expect(messages("README.MD", `x ${ch(code)} y\n`)).toEqual([]);
  });

  it.each([
    ["a Cyrillic a", 0x04_30],
    ["a Cyrillic o", 0x04_3e],
    ["a Greek alpha", 0x03_b1],
    ["a Greek omicron", 0x03_bf],
    ["an Armenian letter", 0x05_61],
    ["a Latin letter with an accent", 0xe9],
    ["a combining accent", 0x03_01],
    ["a curly double quote", 0x20_1c],
    ["a curly apostrophe", 0x20_19],
    ["a right-pointing triangle", 0x25_b6],
    ["a check mark", 0x27_14],
    ["an emoji", 0x1_f9_16],
    ["a fullwidth letter", 0xff_21],
    ["a mathematical bold letter", 0x1_d4_00],
    ["a currency sign", 0x20_ac],
  ])("refuses %s", (_name, code) => {
    const found = messages("docs/a.md", `x ${ch(code)} y\n`);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(hex(code));
    expect(found[0]).toContain("typographic set");
  });

  it("refuses an invisible character in Markdown with no exception", () => {
    const allow = [
      { file: "a.md", codepoint: "U+200B", reason: "a documented exception" },
    ];
    expect(checkCharacters("a.md", `x${ch(0x20_0b)}y`, allow)).toHaveLength(1);
  });

  it("refuses a Cyrillic word that spells a Latin one", () => {
    const word = [0x04_30, 0x04_34, 0x04_3c, 0x04_38, 0x04_3d]
      .map(code => ch(code))
      .join("");
    expect(messages("a.md", `the ${word} role\n`).length).toBeGreaterThan(0);
  });
});
