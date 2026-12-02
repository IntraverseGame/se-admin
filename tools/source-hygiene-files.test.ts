import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  checkExcludedFolders,
  checkIgnoreAndConfigFiles,
  checkIgnoredFiles,
  checkLintConfig,
  EXPECTED_IGNORE_PATTERNS,
} from "./source-hygiene-files.ts";
import type { AllowEntry } from "./source-hygiene.ts";
import { repositoryRoot } from "./workspace.ts";

// File names are built from pieces: this file is scanned by the same gate.
const ES = ["es", "lint"].join("");
const OX = ["ox", "lint"].join("");
const REASON = "a reason that is long enough";

const messages = (
  paths: string[],
  allow: readonly AllowEntry[] = [],
): string[] =>
  checkIgnoreAndConfigFiles(paths, allow).map(finding => finding.message);

describe("ignore files and second configurations", () => {
  it.each([
    [`.${ES}ignore`],
    [`.${OX}ignore`],
    [`src/app/.${OX}ignore`],
    ["tools/.prettierignore"],
    ["src/.oxfmtignore"],
    ["src/.stylelintignore"],
    ["src/.ignore"],
    [".ignore"],
    ["src/app/.gitignore"],
    ["public/.gitignore"],
  ])("refuses %s", path => {
    expect(messages([path])).toHaveLength(1);
  });

  it.each([
    [`src/app/.${OX}rc.json`],
    [`src/${OX}.config.ts`],
    [`.${ES}rc.json`],
    [`${ES}.config.js`],
    ["src/app/.oxfmtrc.json"],
    ["biome.json"],
    ["tools/.prettierrc"],
    ["src/stylelint.config.mjs"],
    [`tools/lint/.${OX}rc.json`],
  ])("refuses the second configuration %s", path => {
    expect(messages([path])).toHaveLength(1);
  });

  it.each([
    [`.${OX}rc.json`],
    [".oxfmtrc.json"],
    ["stylelint.config.mjs"],
    [".gitignore"],
    ["src/app/ignore.ts"],
    ["src/app/ignored.ts"],
    ["tools/lint-roots.test.ts"],
  ])("accepts %s", path => {
    expect(messages([path])).toEqual([]);
  });

  it("accepts a file that is listed exactly, with its rule, and marks it used", () => {
    const used = new Set<AllowEntry>();
    const entry = { file: "src/.ignore", rule: "ignore-file", reason: REASON };
    expect(checkIgnoreAndConfigFiles(["src/.ignore"], [entry], used)).toEqual(
      [],
    );
    expect(used.has(entry)).toBe(true);
  });

  it("does not accept an entry for another rule or another file", () => {
    const wrongRule = {
      file: "src/.ignore",
      rule: "config-file",
      reason: REASON,
    };
    const wrongFile = {
      file: "src/a/.ignore",
      rule: "ignore-file",
      reason: REASON,
    };
    expect(messages(["src/.ignore"], [wrongRule, wrongFile])).toHaveLength(1);
  });
});

describe("files under a folder the lint configuration excludes", () => {
  it.each([
    ["src/dist/a.ts"],
    ["src/app/coverage/a.ts"],
    ["tools/node_modules/x/a.ts"],
    ["public/.audit/a.js"],
    ["tools/lint/.wireit/a.ts"],
  ])("refuses %s", path => {
    expect(checkExcludedFolders([path])).toHaveLength(1);
  });

  it.each([
    ["src/app/distance.ts"],
    ["src/app/dist.ts"],
    ["dist/index.html"],
    ["src/coverage-report.ts"],
    ["tools/lint/a.ts"],
  ])("accepts %s", path => {
    expect(checkExcludedFolders([path])).toEqual([]);
  });
});

describe("files that .gitignore matches", () => {
  it("reports every tracked file, and untracked source files only", () => {
    const findings = checkIgnoredFiles({
      tracked: ["src/app/tmp/a.ts", "docs/tmp/a.ts", "headers.ts"],
      untracked: [
        "src/app/tmp/b.ts",
        "src/app/tmp/notes.txt",
        "vite.config.ts",
      ],
    });
    expect(findings.map(finding => finding.path)).toEqual([
      "src/app/tmp/a.ts",
      "docs/tmp/a.ts",
      "headers.ts",
      "src/app/tmp/b.ts",
      "vite.config.ts",
    ]);
  });
});

// The committed configuration, with only its exclusions replaced: what is under
// test here is the exclusion list (tools/lint-config-policy.test.ts pins the
// rest).
const committed = JSON.parse(
  readFileSync(join(repositoryRoot(), ".oxlintrc.json"), "utf8"),
) as Record<string, unknown>;
const config = (patterns: unknown): string =>
  JSON.stringify({ ...committed, ignorePatterns: patterns });

describe("the lint configuration's exclusions", () => {
  it("accepts exactly the expected folders", () => {
    expect(checkLintConfig(config(EXPECTED_IGNORE_PATTERNS))).toEqual([]);
  });

  it.each([
    ["an extra folder", [...EXPECTED_IGNORE_PATTERNS, "src/app/**"]],
    ["a wildcard that covers everything", ["**"]],
    ["a test exclusion", [...EXPECTED_IGNORE_PATTERNS, "**/*.test.ts"]],
    ["a missing folder", EXPECTED_IGNORE_PATTERNS.slice(1)],
    ["a different glob", ["dist/**", ...EXPECTED_IGNORE_PATTERNS.slice(1)]],
  ])("refuses %s", (_name, patterns) => {
    expect(checkLintConfig(config(patterns)).length).toBeGreaterThan(0);
  });

  it.each([
    ["not an array", "src/**"],
    ["absent", undefined],
  ])("refuses ignorePatterns that is %s", (_name, value) => {
    expect(checkLintConfig(config(value)).length).toBeGreaterThan(0);
  });

  it("refuses a configuration it cannot read", () => {
    expect(checkLintConfig("{ not json")).toHaveLength(1);
    expect(checkLintConfig("[]")).toHaveLength(1);
    expect(checkLintConfig("null")).toHaveLength(1);
  });
});
