import { describe, expect, it } from "vitest";

import {
  checkNameCollisions,
  foldCase,
  portabilityProblems,
} from "./source-characters-names.ts";
import { checkFileName } from "./source-characters.ts";

// Non-ASCII characters are built from code points, so this file is plain ASCII.
const ch = (code: number): string => String.fromCodePoint(code);

describe("file names that do not survive every checkout", () => {
  it.each([
    "src/app/home.tsx",
    "src/[id].tsx",
    "src/$param.ts",
    "a+b@c~d.txt",
    ".github/workflows/ci.yml",
    "docs/console.md",
    "src/nullable.ts",
    "src/com10.ts",
  ])("accepts %j", path => {
    expect(portabilityProblems(path)).toEqual([]);
    expect(checkFileName(path)).toEqual([]);
  });

  it.each([
    ["a colon", "src/a:b.ts"],
    ["a backslash", "src\\a.ts"],
    ["a star", "src/a*.ts"],
    ["a question mark", "src/a?.ts"],
    ["a double quote", 'src/a".ts'],
    ["a less-than sign", "src/a<b.ts"],
    ["a greater-than sign", "src/a>b.ts"],
    ["a pipe", "src/a|b.ts"],
    ["a trailing dot", "src/a."],
    ["a trailing dot on a folder", "src./a.ts"],
    ["a trailing space on a folder", "src /a.ts"],
    ["a reserved name", "src/con"],
    ["a reserved name in capitals with an extension", "src/CON.txt"],
    ["a reserved name mixed case", "src/Nul.ts"],
    ["a reserved folder", "src/aux/a.ts"],
    ["a numbered device", "src/COM1.md"],
    ["a numbered printer", "lpt9"],
  ])("refuses a name with %s", (_name, path) => {
    expect(portabilityProblems(path).length).toBeGreaterThan(0);
    expect(checkFileName(path).length).toBeGreaterThan(0);
  });
});

describe("two names that are one file on macOS and Windows", () => {
  it("folds case and Unicode form to one spelling", () => {
    expect(foldCase("src/Ok.ts")).toBe(foldCase("src/ok.ts"));
    expect(foldCase(`src/${ch(0xff21)}.ts`)).toBe(foldCase("src/a.ts"));
  });

  it("passes paths that differ in more than case", () => {
    expect(
      checkNameCollisions([
        "src/a.ts",
        "src/b.ts",
        "src/app/a.ts",
        "README.md",
      ]),
    ).toEqual([]);
  });

  it("refuses two files that differ only in case, naming both", () => {
    const found = checkNameCollisions(["src/Ok.ts", "src/ok.ts", "src/z.ts"]);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain("src/Ok.ts");
    expect(found[0]?.message).toContain("src/ok.ts");
  });

  it("refuses two folders that differ only in case, once", () => {
    const found = checkNameCollisions([
      "src/App/a.ts",
      "src/App/b.ts",
      "src/app/c.ts",
    ]);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain("src/App");
    expect(found[0]?.message).toContain("src/app");
  });

  it("refuses a full-width spelling of another name", () => {
    expect(
      checkNameCollisions([`src/${ch(0xff41)}.ts`, "src/a.ts"]),
    ).toHaveLength(1);
  });

  it("refuses the same name on three spellings once, naming all three", () => {
    const found = checkNameCollisions(["x/Y.ts", "x/y.ts", "x/Y.TS"]);
    expect(found).toHaveLength(1);
    for (const name of ["x/Y.ts", "x/y.ts", "x/Y.TS"])
      expect(found[0]?.message).toContain(name);
  });
});
