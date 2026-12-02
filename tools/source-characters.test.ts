import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { hex, isHidden } from "./source-characters-ranges.ts";
import {
  type CharacterAllow,
  type CharacterUsage,
  checkCharacterAllowList,
  checkCharacters,
  checkFileCharacters,
} from "./source-characters.ts";
import { listRepositoryFiles, repositoryRoot } from "./workspace.ts";

// Every non-ASCII character here is built from its code point, so this file is
// itself plain ASCII and the check can run over it.
const ch = (code: number): string => String.fromCodePoint(code);

const messages = (path: string, text: string): string[] =>
  checkCharacters(path, text).map(finding => finding.message);

describe("the committed tree", () => {
  it("holds no invisible, bidirectional or lookalike character, and no odd file name", () => {
    const root = repositoryRoot();
    const allow = JSON.parse(
      readFileSync(
        join(root, "tools", "source-characters-allowlist.json"),
        "utf8",
      ),
    ) as CharacterAllow[];
    const used: CharacterUsage = new Set();
    const findings = listRepositoryFiles(root).flatMap(path =>
      checkFileCharacters(root, path, allow, used),
    );
    expect(findings).toEqual([]);
    expect(checkCharacterAllowList(allow, used, () => true)).toEqual([]);
  });

  it("keeps the allow-list empty (an escape is written instead)", () => {
    const allow = JSON.parse(
      readFileSync(
        join(repositoryRoot(), "tools", "source-characters-allowlist.json"),
        "utf8",
      ),
    ) as unknown[];
    expect(allow).toEqual([]);
  });
});

describe("what is plain text", () => {
  it.each([
    ["ASCII with tab and LF", "const a = 1;\t// ok\nconst b = 2;\n"],
    ["an empty file", ""],
    [
      "every printable ASCII character",
      [...Array.from({ length: 95 }).keys()]
        .map(index => ch(index + 32))
        .join(""),
    ],
  ])("accepts %s", (_name, text) => {
    expect(messages("src/a.ts", text)).toEqual([]);
    expect(messages("README.md", text)).toEqual([]);
  });
});

describe("invisible and control characters, in any text file", () => {
  const cases: [string, number][] = [
    ["a right-to-left override", 0x20_2e],
    ["a left-to-right override", 0x20_2d],
    ["a right-to-left embedding", 0x20_2b],
    ["a pop directional formatting", 0x20_2c],
    ["a left-to-right isolate", 0x20_66],
    ["a right-to-left isolate", 0x20_67],
    ["a first strong isolate", 0x20_68],
    ["a pop directional isolate", 0x20_69],
    ["a left-to-right mark", 0x20_0e],
    ["an Arabic letter mark", 0x06_1c],
    ["a zero-width space", 0x20_0b],
    ["a zero-width non-joiner", 0x20_0c],
    ["a zero-width joiner", 0x20_0d],
    ["a word joiner", 0x20_60],
    ["a function application mark", 0x20_61],
    ["a soft hyphen", 0xad],
    ["a no-break space", 0xa0],
    ["an en quad", 0x20_00],
    ["a narrow no-break space", 0x20_2f],
    ["an ideographic space", 0x30_00],
    ["an Ogham space mark", 0x16_80],
    ["a line separator", 0x20_28],
    ["a paragraph separator", 0x20_29],
    ["a Mongolian vowel separator", 0x18_0e],
    ["a Mongolian free variation selector", 0x18_0b],
    ["a combining grapheme joiner", 0x03_4f],
    ["a Hangul filler", 0x31_64],
    ["a halfwidth Hangul filler", 0xff_a0],
    ["a blank braille pattern", 0x28_00],
    ["a variation selector", 0xfe_0f],
    ["a variation selector supplement", 0xe_01_00],
    ["a tag letter", 0xe_00_41],
    ["a tag cancel", 0xe_00_7f],
    ["a byte-order mark in the middle of a file", 0xfe_ff],
    ["a private-use character", 0xe0_00],
    ["a delete character", 0x7f],
    ["a NUL", 0x00],
    ["a bell", 0x07],
    ["a vertical tab", 0x0b],
    ["a form feed", 0x0c],
    ["an escape", 0x1b],
  ];

  it.each(cases)(
    "refuses %s in source, Markdown and any other file",
    (_name, code) => {
      const text = `before ${ch(code)} after\n`;
      for (const path of [
        "src/a.ts",
        "README.md",
        "LICENSE",
        ".githooks/pre-commit",
        "dist/x.json",
      ]) {
        const found = messages(path, text);
        expect(found).toHaveLength(1);
        expect(found[0]).toContain(hex(code));
      }
    },
  );

  it("isHidden agrees on the whole list, and not on ASCII letters", () => {
    for (const [, code] of cases) expect(isHidden(code)).toBe(true);
    for (const code of [0x20, 0x09, 0x0a, 0x0d, 0x41, 0x7e]) {
      expect(isHidden(code)).toBe(false);
    }
  });

  it("reports the line of the first occurrence and the count", () => {
    const text = `a\nb ${ch(0x20_0b)}\nc ${ch(0x20_0b)}\n`;
    const [finding] = checkCharacters("src/a.ts", text);
    expect(finding?.line).toBe(2);
    expect(finding?.message).toContain("2 times");
  });

  it("refuses a Trojan Source comment, a zero-width identifier and an import path", () => {
    const rlo = `// access level: ${ch(0x20_2e)}user${ch(0x20_2c)}\nconst isAdmin = false;\n`;
    expect(messages("src/a.ts", rlo).join()).toContain("U+202E");
    const identifier = `const is${ch(0x20_0b)}Admin = false;\n`;
    expect(messages("src/a.ts", identifier).join()).toContain("U+200B");
    const cyrillic = `import { format } from "@/shared/kernel/f${ch(0x04_3e)}rmat.ts";\n`;
    expect(messages("src/a.ts", cyrillic).join()).toContain("U+043E");
  });
});

/** The text with a byte-order mark in front of it. */
const bom = (text: string): string => `${ch(0xfe_ff)}${text}`;

describe("the byte-order mark", () => {
  it("is refused at the start of a file unless the file is listed exactly", () => {
    expect(messages("src/a.ts", bom("export {};\n"))).toHaveLength(1);
    const allow = [
      {
        file: "src/a.ts",
        codepoint: "U+FEFF",
        reason: "a tool that needs the mark",
      },
    ];
    const used: CharacterUsage = new Set();
    expect(
      checkCharacters("src/a.ts", bom("export {};\n"), allow, used),
    ).toEqual([]);
    expect(used.size).toBe(1);
  });

  it("is refused in the middle of a file even when the file is listed", () => {
    const allow = [
      {
        file: "src/a.ts",
        codepoint: "U+FEFF",
        reason: "a tool that needs the mark",
      },
    ];
    expect(
      checkCharacters("src/a.ts", bom(`a${bom("b")}`), allow),
    ).toHaveLength(1);
  });

  it("is not excused by an entry for another file", () => {
    const allow = [
      {
        file: "src/b.ts",
        codepoint: "U+FEFF",
        reason: "a tool that needs the mark",
      },
    ];
    expect(checkCharacters("src/a.ts", bom("x"), allow)).toHaveLength(1);
  });
});

describe("a character outside ASCII in a file that is not Markdown", () => {
  it.each([
    ["a Cyrillic a", 0x04_30],
    ["a Greek omicron", 0x03_bf],
    ["an Armenian letter", 0x05_61],
    ["an ellipsis", 0x20_26],
    ["an emoji", 0x1_f9_16],
    ["a curly quote", 0x20_1c],
    ["an e with an acute accent", 0xe9],
    ["a combining acute accent", 0x03_01],
  ])("refuses %s unless it is listed by file and code point", (_name, code) => {
    for (const path of [
      "src/a.ts",
      "src/a.tsx",
      "x.json",
      "x.yml",
      "x.css",
      "index.html",
      "public/favicon.svg",
      "LICENSE",
      "script.sh",
    ]) {
      const found = messages(path, `x ${ch(code)} y\n`);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(hex(code));
    }
    const allow = [
      {
        file: "src/a.ts",
        codepoint: hex(code),
        reason: "an exact, reviewed exception",
      },
    ];
    const used: CharacterUsage = new Set();
    expect(
      checkCharacters("src/a.ts", `x ${ch(code)} y\n`, allow, used),
    ).toEqual([]);
    expect(used.size).toBe(1);
    expect(
      checkCharacters("src/b.ts", `x ${ch(code)} y\n`, allow),
    ).toHaveLength(1);
    expect(
      checkCharacters(
        "src/a.ts",
        `x ${ch(code === 0x04_30 ? 0x03_bf : 0x04_30)} y\n`,
        allow,
      ),
    ).toHaveLength(1);
  });
});
