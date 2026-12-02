import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  type CharacterAllow,
  type CharacterUsage,
  checkCharacterAllowList,
  checkFileCharacters,
  checkFileName,
} from "./source-characters.ts";
import { listRepositoryFiles } from "./workspace.ts";

// Every non-ASCII character here is built from its code point, so this file is
// itself plain ASCII and the check can run over it.
const ch = (code: number): string => String.fromCodePoint(code);

const entry = (patch: Partial<CharacterAllow>): CharacterAllow => ({
  file: "src/a.ts",
  codepoint: "U+2026",
  reason: "an exact, reviewed exception",
  ...patch,
});
const findings = (
  list: CharacterAllow[],
  used: CharacterUsage = new Set(list),
): string[] =>
  checkCharacterAllowList(list, used, () => true).map(
    finding => finding.message,
  );

describe("the allow-list itself", () => {
  it("accepts a well-formed entry that something uses", () => {
    expect(findings([entry({})])).toEqual([]);
  });

  it.each([
    ["a short reason", entry({ reason: "short" })],
    ["a wildcard file", entry({ file: "src/*.ts" })],
    ["a lower-case code point", entry({ codepoint: "U+2026".toLowerCase() })],
    ["a code point with no U+", entry({ codepoint: "2026" })],
    ["ASCII", entry({ codepoint: "U+0041" })],
    ["a zero-width space", entry({ codepoint: "U+200B" })],
    ["a right-to-left override", entry({ codepoint: "U+202E" })],
    ["a no-break space", entry({ codepoint: "U+00A0" })],
    [
      "a Markdown typographic character",
      entry({ file: "a.md", codepoint: "U+2014" }),
    ],
  ])("refuses %s", (_name, bad) => {
    expect(findings([bad]).length).toBeGreaterThan(0);
  });

  it("accepts the byte-order mark as the one hidden character that can be listed", () => {
    expect(findings([entry({ codepoint: "U+FEFF" })])).toEqual([]);
  });

  it("refuses a duplicate, a stale entry and a missing file", () => {
    expect(findings([entry({}), entry({})]).join()).toContain("listed twice");
    expect(findings([entry({})], new Set()).join()).toContain(
      "nothing uses this entry",
    );
    expect(
      checkCharacterAllowList([entry({})], new Set(), () => false)
        .map(finding => finding.message)
        .join(),
    ).toContain("does not exist");
  });
});

describe("file names", () => {
  it.each([
    "src/app/home.tsx",
    "docs/some file.md",
    ".github/workflows/ci.yml",
    "src/[id].tsx",
    "a+b@c~d.txt",
  ])("accepts %j", path => {
    expect(checkFileName(path)).toEqual([]);
  });

  it.each([
    ["a Cyrillic letter", `src/f${ch(0x04_3e)}rmat.ts`],
    ["a zero-width space", `src/a${ch(0x20_0b)}.ts`],
    ["a no-break space", `src/a${ch(0xa0)}b.ts`],
    ["an accent", `src/caf${ch(0xe9)}.ts`],
    ["a right-to-left override", `src/a${ch(0x20_2e)}gnp.ts`],
    ["a newline", "src/a\nb.ts"],
    ["a tab", "src/a\tb.ts"],
    ["a leading space", " src/a.ts"],
    ["a trailing space", "src/a.ts "],
    ["an emoji", `src/${ch(0x1_f9_16)}.ts`],
    ["a delete character", `src/a${ch(0x7f)}.ts`],
  ])("refuses a name with %s", (_name, path) => {
    expect(checkFileName(path).length).toBeGreaterThan(0);
  });
});

/** The findings of every file of a repository on disk, as `path: message`. */
const run = (root: string): string[] => {
  const used: CharacterUsage = new Set();
  return listRepositoryFiles(root).flatMap(path =>
    checkFileCharacters(root, path, [], used).map(
      finding => `${finding.path}: ${finding.message}`,
    ),
  );
};

describe("files in a throwaway repository", () => {
  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true });
  });

  const repository = (files: Record<string, string | Buffer>): string => {
    const root = mkdtempSync(join(tmpdir(), "characters-"));
    roots.push(root);
    execFileSync("git", ["init", "--quiet"], { cwd: root });
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    return root;
  };

  it("passes plain text and Markdown with typographic characters", () => {
    const root = repository({
      "src/a.ts": "export const a = 1;\n",
      "README.md": `A ${ch(0x20_14)} B ${ch(0x21_92)} C\n`,
    });
    expect(run(root)).toEqual([]);
  });

  it("refuses a Cyrillic file name", () => {
    const root = repository({ [`src/f${ch(0x04_3e)}rmat.ts`]: "export {};\n" });
    const found = run(root);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("U+043E");
  });

  it.each([
    [
      "a right-to-left override in a comment",
      `// ${ch(0x20_2e)}x\nexport {};\n`,
    ],
    ["a zero-width space in an identifier", `const a${ch(0x20_0b)}b = 1;\n`],
    [
      "a Cyrillic letter in an import path",
      `import "./f${ch(0x04_3e)}o.ts";\n`,
    ],
    ["a no-break space", `const a${ch(0xa0)}= 1;\n`],
    ["a tag character", `const a = "${ch(0xe_00_41)}";\n`],
    ["a variation selector", `const a = "x${ch(0xfe_0f)}";\n`],
    [
      "a byte-order mark in the middle",
      `const a = 1;\n${ch(0xfe_ff)}const b = 2;\n`,
    ],
    ["a byte-order mark at the start", `${ch(0xfe_ff)}const a = 1;\n`],
  ])("refuses %s", (_name, text) => {
    const found = run(repository({ "src/a.ts": text }));
    expect(found.length).toBeGreaterThan(0);
  });

  it("refuses a file that is UTF-16, which every other check cannot read", () => {
    const body = Buffer.from(`${ch(0xfe_ff)}export const a = 1;\n`, "utf16le");
    const found = run(repository({ "src/a.ts": body, "notes.txt": body }));
    expect(found).toHaveLength(2);
    expect(found.join()).toContain("not valid UTF-8");
  });

  it("refuses bytes that are not UTF-8 in a text file, and leaves a binary format alone", () => {
    const bytes = Buffer.from([0xff, 0xfe, 0x00, 0x80]);
    const found = run(
      repository({
        "src/a.ts": bytes,
        "public/logo.png": bytes,
        "font.woff2": bytes,
      }),
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("src/a.ts");
  });

  it("skips a symbolic link (another check refuses it) and reads the file itself", () => {
    const root = repository({ "src/real.ts": "export {};\n" });
    symlinkSync("real.ts", join(root, "src/link.ts"));
    expect(run(root)).toEqual([]);
  });
});
