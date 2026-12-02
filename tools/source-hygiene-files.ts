// The files and settings that would let a linter skip code, as pure functions
// plus one reader of git's ignore state (the CLI is check-source-hygiene.ts).
// tools/source-hygiene.ts judges the comments in a file; this judges what
// decides whether a file is looked at at all:
//
//   1. no ignore file of a linter, a formatter or the search library the
//      linter uses (a nested one, or any `.ignore`, silently exempts a tree);
//   2. no second linter configuration: the one at the root is the policy;
//   3. no tracked file that .gitignore matches anywhere in the repository
//      (force-added), and no untracked source file that it matches under a
//      lint root: the linter honors .gitignore, so such a file is never
//      linted. Local build output (node_modules, dist, .wireit) is untracked,
//      outside the lint roots, and not a finding;
//   4. no file under a folder name the lint configuration excludes (dist,
//      coverage, ...), for the same reason;
//   5. the lint configuration excludes exactly the expected folders and
//      nothing else, and keeps its security rules, plugins, categories and
//      overrides as pinned (tools/lint-config-policy.ts).
//
// A file that must exist anyway is listed, exactly, with a reason, in
// tools/source-hygiene-allowlist.json under the rule "ignore-file" or
// "config-file".

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { checkLintPolicy } from "./lint-config-policy.ts";
import {
  type AllowEntry,
  type HygieneFinding,
  SOURCE_FILE,
  type Usage,
} from "./source-hygiene.ts";

const GUARDED_TREE = /^(?:src|public|tools)\//u;
// Root files the linter or the build reads, besides the lint roots of `lint:ts`.
const EXTRA_ROOTS: readonly string[] = ["index.html"];

// Ignore files: of the linter (and of the formatter, whose twin it is), of the
// style linter, and the generic `.ignore` and nested `.gitignore` that the
// linter's file walker reads.
const IGNORE_FILE =
  /(?:^|\/)(?:\.(?:es|ox)lintignore|\.(?:prettier|oxfmt|stylelint|biome)ignore|\.ignore)$/u;
const NESTED_GITIGNORE = /\/\.gitignore$/u;

// Configuration files of the linters and formatters. The two at the root that
// the repository uses are the only ones accepted.
const CONFIG_FILE =
  /(?:^|\/)(?:\.oxlintrc(?:\.[^/]+)?|oxlint\.config\.[^/]+|\.eslintrc(?:\.[^/]+)?|eslint\.config\.[^/]+|\.oxfmtrc(?:\.[^/]+)?|oxfmt\.config\.[^/]+|biome\.jsonc?|\.biome\.jsonc?|deno\.jsonc?|\.prettierrc(?:\.[^/]+)?|prettier\.config\.[^/]+|\.stylelintrc(?:\.[^/]+)?|stylelint\.config\.[^/]+)$/u;
const ROOT_CONFIGS: ReadonlySet<string> = new Set([
  ".oxlintrc.json",
  ".oxfmtrc.json",
  "stylelint.config.mjs",
]);

export const EXCLUDED_FOLDERS: readonly string[] = [
  "dist",
  "coverage",
  ".wireit",
  "node_modules",
  ".audit",
];

// What `ignorePatterns` of .oxlintrc.json may hold: exactly these.
export const EXPECTED_IGNORE_PATTERNS: readonly string[] = EXCLUDED_FOLDERS.map(
  folder => `**/${folder}/**`,
);

const CONFIG_PATH = ".oxlintrc.json";

const listed = (
  allow: readonly AllowEntry[],
  path: string,
  rule: string,
): AllowEntry | undefined =>
  allow.find(entry => entry.file === path && entry.rule === rule);

/** Ignore files and second configurations anywhere in the repository. */
export const checkIgnoreAndConfigFiles = (
  paths: readonly string[],
  allow: readonly AllowEntry[],
  used: Usage = new Set(),
): HygieneFinding[] => {
  const findings: HygieneFinding[] = [];
  for (const path of paths) {
    const kind =
      IGNORE_FILE.test(path) || NESTED_GITIGNORE.test(path)
        ? "ignore-file"
        : CONFIG_FILE.test(path) && !ROOT_CONFIGS.has(path)
          ? "config-file"
          : undefined;
    if (kind === undefined) continue;
    const entry = listed(allow, path, kind);
    if (entry === undefined) {
      findings.push({
        path,
        line: 1,
        message:
          kind === "ignore-file"
            ? "an ignore file exempts code from the linters without a trace in review: delete it, or list it with the rule ignore-file and a reason in tools/source-hygiene-allowlist.json"
            : "a second linter or formatter configuration: the one at the root is the policy; delete it, or list it with the rule config-file and a reason",
      });
    } else {
      used.add(entry);
    }
  }
  return findings;
};

export type IgnoredFiles = {
  /** Tracked files that .gitignore matches (force-added). */
  readonly tracked: readonly string[];
  /** Untracked files that .gitignore matches. */
  readonly untracked: readonly string[];
};

/**
 * Files the linter skips because git ignores them: any tracked file that
 * .gitignore matches, and any untracked source file under a lint root (the
 * reader of the lists passes only those).
 */
export const checkIgnoredFiles = (ignored: IgnoredFiles): HygieneFinding[] => [
  ...ignored.tracked.map(path => ({
    path,
    line: 1,
    message:
      "a tracked file that .gitignore matches: the linter honors .gitignore and never looks at it; rename it, or change the ignore rule",
  })),
  ...ignored.untracked
    .filter(path => SOURCE_FILE.test(path))
    .map(path => ({
      path,
      line: 1,
      message:
        "a source file that .gitignore matches: the linter skips it, yet the bundler or a test may load it; delete it or move it out of the tree",
    })),
];

/** Files under a folder name that the lint configuration excludes. */
export const checkExcludedFolders = (
  paths: readonly string[],
): HygieneFinding[] =>
  paths
    .filter(path => GUARDED_TREE.test(path))
    .filter(path =>
      path
        .split("/")
        .slice(0, -1)
        .some(segment => EXCLUDED_FOLDERS.includes(segment)),
    )
    .map(path => ({
      path,
      line: 1,
      message: `a folder the lint configuration excludes (${EXCLUDED_FOLDERS.join(", ")}): files in it are never linted; use another name`,
    }));

const at = (message: string): HygieneFinding => ({
  path: CONFIG_PATH,
  line: 1,
  message,
});

/** The lint configuration may exclude exactly the expected folders. */
export const checkLintConfig = (text: string): HygieneFinding[] => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [at("cannot be read as JSON, so its exclusions cannot be checked")];
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return [at("is not an object")];
  }
  const patterns: unknown = (parsed as Record<string, unknown>)[
    "ignorePatterns"
  ];
  const findings: HygieneFinding[] = checkLintPolicy(
    parsed as Record<string, unknown>,
  ).map(message => at(message));
  if (!Array.isArray(patterns)) {
    return [
      at("ignorePatterns must list exactly the expected folders"),
      ...findings,
    ];
  }
  const found = patterns.map(String);
  for (const pattern of found) {
    if (!EXPECTED_IGNORE_PATTERNS.includes(pattern)) {
      findings.push(
        at(
          `ignorePatterns excludes "${pattern}": the linter would never look at it; only ${EXPECTED_IGNORE_PATTERNS.join(", ")} may be excluded`,
        ),
      );
    }
  }
  for (const pattern of EXPECTED_IGNORE_PATTERNS) {
    if (!found.includes(pattern)) {
      findings.push(
        at(`ignorePatterns no longer lists "${pattern}": update both lists`),
      );
    }
  }
  return findings;
};

/**
 * The roots `pnpm lint:ts` names: what the linter reads. They come from the
 * command itself, so a root added there is guarded here.
 */
export const lintRoots = (root: string): string[] => {
  const manifest = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  ) as { wireit?: Record<string, { command?: string }> };
  const command = manifest.wireit?.["lint:ts"]?.command ?? "";
  const named = (/oxlint\s+-c\s+\S+\s+([^&|;]+)/u.exec(command)?.[1] ?? "")
    .split(/\s+/u)
    .filter(entry => entry !== "" && !entry.startsWith("-"));
  return [...new Set([...named, ...EXTRA_ROOTS])];
};

/**
 * The ignored files git sees: tracked ones anywhere in the repository, and
 * untracked ones under the lint roots.
 */
export const listIgnoredFiles = (
  root: string,
  roots: readonly string[] = lintRoots(root),
): IgnoredFiles => {
  const run = (flags: string, pathspec: readonly string[]): string[] =>
    execFileSync(
      "git",
      ["ls-files", flags, "--exclude-standard", "-z", "--", ...pathspec],
      { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    )
      .split("\0")
      .filter(path => path !== "");
  return { tracked: run("-ci", ["."]), untracked: run("-oi", roots) };
};
