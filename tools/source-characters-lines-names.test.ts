import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { checkNameCollisions } from "./source-characters-names.ts";
import {
  type CharacterUsage,
  checkCharacters,
  checkFileCharacters,
} from "./source-characters.ts";
import { listRepositoryFiles, repositoryRoot } from "./workspace.ts";

// Control and non-ASCII characters are built from code points, so this file is
// plain ASCII and the check can run over it.
const ch = (code: number): string => String.fromCodePoint(code);
const CR = ch(0x0d);

const messages = (path: string, text: string): string[] =>
  checkCharacters(path, text).map(finding => finding.message);

describe("line endings (LF only)", () => {
  it.each([
    ["a bare carriage return", `const a = 1;${CR}const b = 2;\n`],
    ["a carriage return at the end of a line", `const a = 1;${CR}\n`],
    ["CRLF line endings", `a${CR}\nb${CR}\n`],
    ["a carriage return that rewinds a comment", `// ok${CR}evil();\n`],
    ["a carriage return alone in the file", CR],
  ])("refuses %s, in code and in Markdown", (_name, text) => {
    for (const path of ["src/a.ts", "README.md", "notes.txt", "hook"]) {
      const found = messages(path, text);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain("carriage return");
    }
  });

  it("reports the line of the first one and how many there are", () => {
    const found = checkCharacters("src/a.ts", `a\nb\nc${CR}\nd${CR}\n`);
    expect(found).toHaveLength(1);
    expect(found[0]?.line).toBe(3);
    expect(found[0]?.message).toContain("2 carriage returns");
  });

  it("accepts LF, tab and a file without a final newline", () => {
    expect(messages("src/a.ts", "const a = 1;\n\tconst b = 2;")).toEqual([]);
    expect(messages("README.md", "a\n\nb\n")).toEqual([]);
  });
});

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true });
});

const repository = (): string => {
  const root = mkdtempSync(join(tmpdir(), "lines-names-"));
  roots.push(root);
  execFileSync("git", ["init", "--quiet"], { cwd: root });
  return root;
};
const write = (root: string, path: string, content: string | Buffer) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};
/**
 * Add a path to the index without a file on disk (a case-insensitive disk
 * cannot hold both).
 */
const track = (root: string, path: string, content = "x\n"): void => {
  const object = execFileSync("git", ["hash-object", "-w", "--stdin"], {
    cwd: root,
    encoding: "utf8",
    input: content,
  }).trim();
  execFileSync(
    "git",
    ["update-index", "--add", "--cacheinfo", `100644,${object},${path}`],
    { cwd: root },
  );
};
const run = (root: string): string[] => {
  const used: CharacterUsage = new Set();
  const files = listRepositoryFiles(root);
  return [
    ...files.flatMap(path =>
      checkFileCharacters(root, path, [], used).map(
        finding => `${finding.path}: ${finding.message}`,
      ),
    ),
    ...checkNameCollisions(files).map(
      finding => `${finding.path}: ${finding.message}`,
    ),
  ];
};

describe("in a throwaway repository", () => {
  it("refuses two tracked paths that differ only in case", () => {
    const root = repository();
    track(root, "src/Ok.ts");
    track(root, "src/ok.ts");
    const found = run(root);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("differ only in case");
  });

  it("refuses a tracked colon, a trailing dot and a reserved name", () => {
    const root = repository();
    track(root, "src/a:b.ts");
    track(root, "docs/notes.");
    track(root, "src/NUL.ts");
    const found = run(root);
    expect(found).toHaveLength(3);
  });

  it("refuses a bare carriage return in a file on disk", () => {
    const root = repository();
    write(root, "src/a.ts", `export const a = 1;${CR}export const b = 2;\n`);
    write(root, "src/ok.ts", "export {};\n");
    const found = run(root);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("src/a.ts");
    expect(found[0]).toContain("carriage return");
  });

  describe("a file named like a binary format", () => {
    const zeroWidth = `a${ch(0x20_0b)}b\n`;

    it.each(["x.png", "x.PDF", "x.wasm", "x.ico", "x.gz", "x.woff2"])(
      "checks %s as text when its bytes are text",
      name => {
        const root = repository();
        write(root, `public/${name}`, zeroWidth);
        const found = run(root);
        expect(found).toHaveLength(1);
        expect(found[0]).toContain("U+200B");
      },
    );

    it.each(["x.png", "x.PDF", "x.wasm"])(
      "passes %s when it is plain ASCII text",
      name => {
        const root = repository();
        write(root, `public/${name}`, "just text\n");
        expect(run(root)).toEqual([]);
      },
    );

    it("refuses a carriage return and a Trojan Source override in a binary-named text file", () => {
      const root = repository();
      write(root, "public/a.png", `a${CR}b\n`);
      write(root, "public/b.pdf", `// ${ch(0x20_2e)}x\n`);
      expect(run(root)).toHaveLength(2);
    });

    it("skips a real PNG, an image with a NUL, and a module", () => {
      const root = repository();
      write(
        root,
        "public/real.png",
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49,
          0x48, 0x44, 0x52,
        ]),
      );
      write(root, "public/zero.ico", Buffer.from([0, 0, 1, 0, 1, 0, 0x0d]));
      write(
        root,
        "public/font.woff2",
        Buffer.from("wOF2\0\0\0\0\r\n", "latin1"),
      );
      write(
        root,
        "public/m.wasm",
        Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]),
      );
      write(root, "public/a.gz", Buffer.from([0x1f, 0x8b, 8, 0, 0x0d, 0x0a]));
      expect(run(root)).toEqual([]);
    });

    it("still reads a source file with the bytes of a binary as not UTF-8", () => {
      const root = repository();
      write(root, "src/a.ts", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]));
      expect(run(root)).toHaveLength(1);
    });
  });
});

describe("real binaries in the dependency tree", () => {
  const fonts = join(
    repositoryRoot(),
    "node_modules",
    "@fontsource-variable",
    "geist",
    "files",
  );

  it.skipIf(!existsSync(fonts))("are left alone (woff2 fonts)", () => {
    const names = readdirSync(fonts).filter(name => name.endsWith(".woff2"));
    expect(names.length).toBeGreaterThan(0);
    const used: CharacterUsage = new Set();
    for (const name of names.slice(0, 20)) {
      expect(checkFileCharacters(fonts, name, [], used)).toEqual([]);
    }
  });
});
