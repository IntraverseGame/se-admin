// CLI: fail if a package.json declares a dependency off the allow-list, a
// non-exact version, a lifecycle script, or if the workspace settings weaken.
// `pnpm check:deps`; also a CI job (ADR-001).

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  type Allowlist,
  type ConfigFile,
  type Manifest,
  findViolations,
} from "./dependency-allowlist.ts";
import { findFiles, readText, repositoryRoot } from "./workspace.ts";

const root = repositoryRoot();
const allowlist = JSON.parse(
  readFileSync(join(root, "tools/allowed-dependencies.json"), "utf8"),
) as Allowlist;

const manifests: Manifest[] = findFiles(
  root,
  path => path === "package.json" || path.endsWith("/package.json"),
).map(path => ({
  directory:
    path === "package.json" ? "" : path.slice(0, -"/package.json".length),
  json: JSON.parse(readText(root, path)) as unknown,
}));

// Files the package manager reads settings or code from, wherever they sit.
const configFiles: ConfigFile[] = findFiles(root, path =>
  /(?:^|\/)(?:\.npmrc|\.pnpmfile\.[cm]?js)$/u.test(path),
).map(path => ({ path, text: readText(root, path) }));

const problems = findViolations(
  manifests,
  allowlist,
  readText(root, "pnpm-workspace.yaml"),
  configFiles,
  // Required: the lockfile is what `--frozen-lockfile` trusts. A missing file
  // throws here, which fails the check.
  readText(root, "pnpm-lock.yaml"),
  // Required: every script and task command is pinned to its exact text.
  JSON.parse(readText(root, "tools/pinned-commands.json")) as unknown,
);
if (problems.length > 0) {
  console.error("Dependency policy violations (ADR-001):");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exitCode = 1;
} else {
  console.log(
    `dependency allow-list: ${String(manifests.length)} manifests ok`,
  );
}
