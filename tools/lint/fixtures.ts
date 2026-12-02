import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

import { repositoryRoot } from "../workspace.ts";

// Lints fixture files with the repository's own oxlint, .oxlintrc.json and
// plugin, so a test proves the configuration that CI runs and not a copy of it.
// Each fixture is a file at a real relative path (the rules read the path to
// know the layer). The plugin classifies a file by where it sits under the
// repository the plugin lives in, so the harness builds a throw-away repository:
// the plugin's own files, the allow-list, package.json and the configuration,
// plus the fixtures.

export type Fixture = { readonly path: string; readonly source: string };
export type Finding = { readonly rule: string; readonly message: string };

type Diagnostic = {
  readonly filename: string;
  readonly code: string;
  readonly message: string;
};

/** Where oxlint is started, relative to the throw-away repository. */
export type Start = "root" | "src" | "parent" | "filesystem-root";

const root = repositoryRoot();

const PLUGIN_FILES = readdirSync(join(root, "tools", "lint")).filter(
  name =>
    name.endsWith(".ts") &&
    !name.endsWith(".test.ts") &&
    name !== "fixtures.ts",
);

const copy = (directory: string, path: string): void => {
  const target = join(directory, path);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, path), target);
};

const working = (directory: string, start: Start): string => {
  switch (start) {
    case "src": {
      return join(directory, "src");
    }
    case "parent": {
      return dirname(directory);
    }
    case "filesystem-root": {
      return "/";
    }
    default: {
      return directory;
    }
  }
};

export const lintFixtures = (
  fixtures: readonly Fixture[],
  start: Start = "root",
): ReadonlyMap<string, readonly Finding[]> => {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "se-admin-lint-")));
  try {
    for (const path of [
      ".oxlintrc.json",
      "package.json",
      "tools/allowed-dependencies.json",
      ...PLUGIN_FILES.map(name => `tools/lint/${name}`),
    ]) {
      copy(directory, path);
    }
    for (const fixture of fixtures) {
      const target = join(directory, fixture.path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, fixture.source);
    }
    mkdirSync(join(directory, "src"), { recursive: true });
    const cwd = working(directory, start);
    const result = spawnSync(
      join(root, "node_modules", ".bin", "oxlint"),
      [
        "-c",
        join(directory, ".oxlintrc.json"),
        "-f",
        "json",
        ...(start === "root" ? ["."] : [directory]),
      ],
      { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
    if (result.status !== 0 && result.status !== 1) {
      throw new Error(`oxlint failed: ${result.stdout}${result.stderr}`);
    }
    const diagnostics = (
      JSON.parse(result.stdout) as { diagnostics: Diagnostic[] }
    ).diagnostics;
    const found = new Map<string, Finding[]>();
    for (const diagnostic of diagnostics) {
      // Report paths relative to the throw-away repository, wherever oxlint ran.
      const path = relative(directory, resolve(cwd, diagnostic.filename));
      const list = found.get(path) ?? [];
      list.push({ rule: diagnostic.code, message: diagnostic.message });
      found.set(path, list);
    }
    return found;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

/** The findings of one rule for one fixture path. */
export const findingsOf = (
  found: ReadonlyMap<string, readonly Finding[]>,
  path: string,
  rule: string,
): readonly Finding[] =>
  (found.get(path) ?? []).filter(finding => finding.rule === rule);
