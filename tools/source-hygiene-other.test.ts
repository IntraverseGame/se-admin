import { describe, expect, it } from "vitest";

import { type AllowEntry, checkSourceFile } from "./source-hygiene.ts";

// The comments of the other tools are built from pieces: this file is scanned
// by the same gate and must not contain the words it refuses.
const BIOME = ["bio", "me"].join("");
const DENO = ["de", "no"].join("");
const PRETTIER = ["pret", "tier"].join("");
const OXFMT = ["ox", "fmt"].join("");
const V8 = ["v", "8"].join("");
const C8 = ["c", "8"].join("");
const ISTANBUL = ["ista", "nbul"].join("");
const GLOBAL = ["glo", "bal"].join("");
const EXPORTED = ["ex", "ported"].join("");
const REASON = "a reason that is long enough";

const messages = (
  source: string,
  allow: readonly AllowEntry[] = [],
  path = "src/app/a.ts",
): string[] =>
  checkSourceFile(path, source, allow).map(finding => finding.message);

describe("the other tools' comments that exclude code from a check", () => {
  it.each([
    ["biome", `// ${BIOME}-ignore lint/a/b: why\nx();`],
    ["deno", `// ${DENO}-lint-ignore no-a\nx();`],
    ["prettier", `// ${PRETTIER}-ignore\nx();`],
    ["prettier, block", `/* ${PRETTIER}-ignore */\nx();`],
    ["prettier, css", `/* ${PRETTIER}-ignore */\na { }`],
    ["oxfmt", `// ${OXFMT}-ignore\nx();`],
    ["v8 coverage", `/* ${V8} ignore next */\nx();`],
    ["v8 coverage, start", `/* ${V8} ignore start */`],
    ["c8 coverage", `/* ${C8} ignore next 2 */\nx();`],
    ["istanbul", `/* ${ISTANBUL} ignore next */\nx();`],
    ["istanbul, line", `// ${ISTANBUL} ignore else\nx();`],
    ["upper case", `// ${PRETTIER.toUpperCase()}-IGNORE\nx();`],
    ["underscores", `// ${PRETTIER}_ignore\nx();`],
    ["spaces", `// ${BIOME} - ignore a\nx();`],
    ["a global declaration", `/* ${GLOBAL} window */\nx();`],
    ["a global declaration, plural", `/* ${GLOBAL}s window, document */`],
    ["a global declaration, doc block", `/** ${GLOBAL}s a */`],
    ["an exported declaration", `/* ${EXPORTED} a */`],
  ])("refuses %s", (_name, source) => {
    expect(messages(source)).toHaveLength(1);
  });

  it.each([
    ["the word in a sentence", `// ${GLOBAL}ly consistent names\nx();`],
    ["an import named like the tool", `import { ${V8}x } from "./a.ts";`],
    ["a plain comment", "// ignore the next line? no: fix it\nx();"],
    ["a longer identifier", `const ${C8}ignored = 1;`],
    ["a block comment about globals", `/* the ${GLOBAL} state is gone */`],
  ])("does not refuse %s", (_name, source) => {
    expect(messages(source)).toEqual([]);
  });

  it("accepts an entry that names the file and the comment", () => {
    const allow: AllowEntry[] = [
      {
        file: "src/app/a.ts",
        rule: `${PRETTIER}-ignore`,
        reason: REASON,
      },
    ];
    expect(messages(`// ${PRETTIER}-ignore\nx();`, allow)).toEqual([]);
    expect(
      messages(`// ${PRETTIER}-ignore\nx();`, allow, "src/app/b.ts"),
    ).toHaveLength(1);
    expect(messages(`// ${OXFMT}-ignore\nx();`, allow)).toHaveLength(1);
  });
});
