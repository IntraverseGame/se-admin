import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

import { EXACT_RULES, SECURITY_RULES } from "./lint-config-pins.ts";
import { checkLintPolicy } from "./lint-config-policy.ts";
import { repositoryRoot } from "./workspace.ts";

type Json = Record<string, unknown>;
const committed = JSON.parse(
  readFileSync(join(repositoryRoot(), ".oxlintrc.json"), "utf8"),
) as Json;
const copy = (): Json => structuredClone(committed);
const rulesOf = (config: Json): Record<string, unknown> =>
  config["rules"] as Record<string, unknown>;

type Hole = {
  readonly rule: string;
  readonly options: Json;
  readonly files: Readonly<Record<string, string>>;
};

// One option per rule that makes the pinned oxlint report less than the bare
// "error" does, each with the smallest code that shows it.
const HOLES: readonly Hole[] = [
  {
    rule: "eslint/no-eval",
    options: { allowIndirect: true },
    files: { "x.ts": 'export const a = (): unknown => (0, eval)("1");\n' },
  },
  {
    rule: "typescript/no-explicit-any",
    options: { ignoreRestArgs: true },
    files: { "x.ts": "export const f = (...a: any[]): number => a.length;\n" },
  },
  {
    rule: "eslint/no-console",
    options: { allow: ["log"] },
    files: { "x.ts": 'console.log("x");\n' },
  },
  {
    rule: "node/no-process-env",
    options: { allowedVariables: ["X"] },
    files: { "x.ts": 'export const e = process.env["X"];\n' },
  },
  {
    rule: "react/jsx-no-target-blank",
    options: { allowReferrer: true },
    files: {
      "x.tsx":
        'export const l = <a href="https://x.test" target="_blank" rel="noopener">x</a>;\n',
    },
  },
  {
    rule: "import/no-commonjs",
    options: { allowRequire: true },
    files: { "x.cjs": 'const x = require("node:fs");\nmodule.exports = x;\n' },
  },
  {
    rule: "import/no-cycle",
    options: { maxDepth: 1 },
    files: {
      "a.ts":
        'import { b } from "./b.ts";\nexport const a = (): number => b;\n',
      "b.ts": 'import { c } from "./c.ts";\nexport const b = c;\n',
      "c.ts": 'import { a } from "./a.ts";\nexport const c = a;\n',
    },
  },
];

/** How many diagnostics the pinned oxlint reports for these files and rule. */
const count = (hole: Hole, value: unknown): number => {
  const directory = mkdtempSync(join(tmpdir(), "se-admin-options-"));
  try {
    for (const [name, text] of Object.entries(hole.files)) {
      mkdirSync(dirname(join(directory, name)), { recursive: true });
      writeFileSync(join(directory, name), text);
    }
    writeFileSync(
      join(directory, "c.json"),
      JSON.stringify({
        categories: { correctness: "off" },
        plugins: ["typescript", "import", "node", "react"],
        rules: { [hole.rule]: value },
      }),
    );
    const result = spawnSync(
      join(repositoryRoot(), "node_modules", ".bin", "oxlint"),
      ["-c", "c.json", "--no-ignore", "-f", "unix", ...Object.keys(hole.files)],
      { cwd: directory, encoding: "utf8" },
    );
    return result.stdout.split("\n").filter(line => /^\S+:\d+:\d+:/u.test(line))
      .length;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

describe("an option weakens a security rule (why the pin refuses options)", () => {
  it.each(HOLES)("$rule with $options reports less than a bare error", hole => {
    const bare = count(hole, "error");
    expect(bare, "the fixture must trip the rule").toBeGreaterThan(0);
    expect(count(hole, ["error", hole.options])).toBeLessThan(bare);
  });

  it.each(HOLES)("refuses $rule written with $options", hole => {
    const config = copy();
    rulesOf(config)[hole.rule] = ["error", hole.options];
    const findings = checkLintPolicy(config);
    expect(findings.some(finding => finding.includes(hole.rule))).toBe(true);
  });
});

describe("a security rule is written without options", () => {
  const plain = SECURITY_RULES.filter(
    name => name !== "eslint/no-restricted-globals" && !(name in EXACT_RULES),
  );

  it.each(plain)("accepts %s as `error` and as `[error]`", name => {
    for (const value of ["error", ["error"]]) {
      const config = copy();
      rulesOf(config)[name] = value;
      expect(
        checkLintPolicy(config),
        `${name} = ${JSON.stringify(value)}`,
      ).toEqual([]);
    }
  });

  it.each(plain)("refuses %s with an empty or any options object", name => {
    for (const value of [
      ["error", {}],
      ["error", { anything: true }],
      ["error", "always"],
      ["error", {}, {}],
    ]) {
      const config = copy();
      rulesOf(config)[name] = value;
      expect(
        checkLintPolicy(config),
        `${name} = ${JSON.stringify(value)}`,
      ).not.toEqual([]);
    }
  });

  it("refuses an option written through an alias spelling", () => {
    const config = copy();
    delete rulesOf(config)["eslint/no-eval"];
    rulesOf(config)["no-eval"] = ["error", { allowIndirect: true }];
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it("keeps the restricted globals as a list of names and messages", () => {
    expect(checkLintPolicy(committed)).toEqual([]);
  });
});
