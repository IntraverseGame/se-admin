import { describe, expect, it } from "vitest";

import {
  type AllowEntry,
  checkSourceFile,
  type Usage,
} from "./source-hygiene.ts";

// Directives are built from pieces: this file must not contain the words the
// check refuses.
const OX = ["ox", "lint"].join("");
const ES = ["es", "lint"].join("");
const STYLE = ["style", "lint"].join("");
const INVISIBLE = String.fromCodePoint(0x20_0b);
const SOFT_HYPHEN = String.fromCodePoint(0xad);
const FULL_WIDTH = String.fromCodePoint(
  0xff_4f,
  0xff_58,
  0xff_4c,
  0xff_49,
  0xff_4e,
  0xff_54,
);
const TS = (word: string): string => `@${"ts"}-${word}`;
const REASON = "a reason that is long enough";

const none: readonly AllowEntry[] = [];
const messages = (
  source: string,
  allow: readonly AllowEntry[] = none,
  path = "src/app/a.ts",
): string[] =>
  checkSourceFile(path, source, allow).map(finding => finding.message);

describe("directives that switch a rule off", () => {
  it.each([
    ["next-line, oxlint", `// ${OX}-disable-next-line a/b\nx();`],
    ["line, trailing", `x(); // ${OX}-disable-line a/b`],
    ["block", `/* ${OX}-disable a/b */\nx();`],
    ["the other linter's name", `// ${ES}-disable-next-line a/b\nx();`],
    ["enable", `/* ${OX}-enable a/b */`],
    ["upper case", `// ${OX.toUpperCase()}-DISABLE-NEXT-LINE a/b\nx();`],
    ["spaces around the hyphens", `// ${OX} - disable - next - line a/b\nx();`],
    ["underscores", `// ${OX}_disable_next_line a/b\nx();`],
    ["a zero-width character", `// ox${INVISIBLE}lint-disable a/b\nx();`],
    ["a soft hyphen", `// ${OX}-dis${SOFT_HYPHEN}able a/b\nx();`],
    ["full-width letters", `// ${FULL_WIDTH}-disable a/b\nx();`],
    ["a Windows line ending", `// ${OX}-disable-next-line a/b\r\nx();`],
    ["after code on the same line", `x(); /* ${ES}-disable a/b */`],
    ["inside a string", `export const s = "${OX}-disable a/b";`],
    ["the env form", `/* ${ES}-env browser */`],
  ])("refuses %s", (_name, source) => {
    expect(messages(source).length).toBeGreaterThan(0);
  });

  it.each([
    ["bare, next-line", `// ${OX}-disable-next-line\nx();`],
    ["bare, block", `/* ${OX}-disable */\nx();`],
    ["bare, line", `x(); // ${ES}-disable-line`],
    ["bare, with only a reason", `// ${OX}-disable-next-line -- why\nx();`],
  ])(
    "refuses a blanket directive whatever the list says: %s",
    (_name, source) => {
      const allow = [
        { file: "src/app/a.ts", rule: "*", reason: REASON },
        { file: "src/app/a.ts", rule: "", reason: REASON },
      ];
      expect(messages(source, allow).join()).toMatch(/blanket/u);
    },
  );

  it("names every rule a block lists, across lines", () => {
    const source = `/* ${OX}-disable\n  a/one,\n  a/two */\nx();`;
    expect(messages(source)).toHaveLength(2);
    const allow = [
      { file: "src/app/a.ts", rule: "a/one", reason: REASON },
      { file: "src/app/a.ts", rule: "a/two", reason: REASON },
    ];
    expect(messages(source, allow)).toEqual([]);
  });

  it("accepts a directive listed by file and rule, and records the use", () => {
    const entry = { file: "src/app/a.ts", rule: "a/b", reason: REASON };
    const used: Usage = new Set();
    expect(
      checkSourceFile(
        "src/app/a.ts",
        `// ${OX}-disable-next-line a/b -- because c/d\nx();`,
        [entry],
        used,
      ),
    ).toEqual([]);
    expect(used.has(entry)).toBe(true);
  });

  it("does not take the words of a reason for rules", () => {
    const allow = [{ file: "src/app/a.ts", rule: "a/b", reason: REASON }];
    expect(
      messages(`// ${OX}-disable-next-line a/b -- c/d e/f\nx();`, allow),
    ).toEqual([]);
  });

  it("refuses a rule that is not listed, a file that is not listed", () => {
    const allow = [{ file: "src/app/a.ts", rule: "a/b", reason: REASON }];
    expect(
      messages(`// ${OX}-disable-next-line a/b, c/d\nx();`, allow),
    ).toHaveLength(1);
    expect(
      messages(
        `// ${OX}-disable-next-line a/b\nx();`,
        allow,
        "src/app/other.ts",
      ),
    ).toHaveLength(1);
  });

  it("reports the line of the directive", () => {
    const [finding] = checkSourceFile(
      "src/a.ts",
      `x();\ny();\n// ${OX}-disable-next-line a/b\nz();`,
      none,
    );
    expect(finding?.line).toBe(3);
  });

  it("refuses an inline configuration comment", () => {
    expect(messages(`/* ${ES} no-console: "off" */`).join()).toMatch(
      /inline-configuration/u,
    );
    expect(messages(`/*${OX} a/b: off */`).join()).toMatch(
      /inline-configuration/u,
    );
  });

  it.each([
    "a button that is disabled",
    "reportUnusedDisableDirectives",
    `"${ES}/no-console": "error"`,
    `// run ${OX} on the sources`,
    `// ${ES}-config files are not read`,
    "const enable = true; const disable = false;",
    "export const rule = 'eslint/no-restricted-globals';",
  ])("accepts text that only resembles a directive: %s", source => {
    expect(messages(source)).toEqual([]);
  });
});

describe("the type checker's comments", () => {
  it.each([
    `// ${TS("ignore")}\nx();`,
    `//${TS("ignore")}\nx();`,
    `/* ${TS("ignore")} */`,
    `// ${TS("nocheck")}`,
    `// ${TS("expect-error")} -- a long explanation here`,
    `// @ ${"ts"}-ignore`,
    `// ${TS("IGNORE")}`,
    `// @${"ts"}_ignore`,
  ])("refuses %s", source => {
    expect(messages(source).length).toBeGreaterThan(0);
  });

  it("cannot be excused by the allow-list", () => {
    const allow = ["ignore", "nocheck", "expect-error", "ts-ignore"].map(
      rule => ({
        file: "src/app/a.ts",
        rule,
        reason: REASON,
      }),
    );
    expect(messages(`// ${TS("ignore")}\nx();`, allow)).toHaveLength(1);
    expect(messages(`// ${TS("nocheck")}`, allow)).toHaveLength(1);
  });

  it("does not take ordinary words for a directive", () => {
    expect(messages("// the tsc ignore list\nconst ts = 1;")).toEqual([]);
  });
});

describe("style sheets", () => {
  it.each([
    `/* ${STYLE}-disable */`,
    `/* ${STYLE}-disable color-no-hex */`,
    `a { color: red; } /* ${STYLE}-disable-line declaration-no-important */`,
    `/* ${STYLE}-disable-next-line */`,
  ])("refuses %s", source => {
    expect(messages(source, none, "src/styles/a.css").length).toBeGreaterThan(
      0,
    );
  });
});

describe("triple-slash directives", () => {
  it.each([
    '/// <reference types="vite/client" />',
    '  /// <reference path="./a.d.ts" />',
    '\t///<reference lib="dom" />',
    '/// <amd-module name="x" />',
  ])("refuses %s", source => {
    expect(messages(`${source}\n`, none, "src/a.d.ts").join()).toMatch(
      /triple-slash/u,
    );
  });

  it("accepts a listed file", () => {
    const allow = [
      { file: "src/a.d.ts", rule: "triple-slash-reference", reason: REASON },
    ];
    expect(
      messages('/// <reference types="vite/client" />\n', allow, "src/a.d.ts"),
    ).toEqual([]);
  });

  it("does not take a comment about them for one", () => {
    expect(messages("// a /// <reference> in prose\n")).toEqual([]);
  });
});
