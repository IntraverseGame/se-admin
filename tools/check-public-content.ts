// CLI of the public-content check (specs/security.md; ADR-004).
//   --all     every file git would commit (tracked, plus untracked not ignored)
//   --staged  what is staged, read from the index (the pre-commit hook)
//   <paths>   exactly those files
// Prints "path:line: rule (description)", never the matched text. Exit 1 on a
// finding. `pnpm check:public` runs --all; CI runs it too.

import { execFileSync } from "node:child_process";
import { join } from "node:path";

import {
  loadAllowlist,
  validateAllowlist,
} from "./public-content-allowlist.ts";
import { type Finding, scanFile } from "./public-content.ts";
import { readRegularFile } from "./read-regular-file.ts";
import { repositoryRoot } from "./workspace.ts";

const git = (cwd: string, args: string[]): Buffer =>
  execFileSync("git", args, { cwd, maxBuffer: 256 * 1024 * 1024 });

const nulList = (buffer: Buffer): string[] =>
  buffer
    .toString("utf8")
    .split("\0")
    .filter(path => path !== "");

const main = (): number => {
  const argv = process.argv.slice(2);
  // The tool root holds the allowlist; the work tree is where git runs.
  const toolRoot = repositoryRoot();
  const cwd = argv.includes("--staged")
    ? git(process.cwd(), ["rev-parse", "--show-toplevel"])
        .toString("utf8")
        .trim()
    : toolRoot;
  const allowlist = loadAllowlist(toolRoot);
  const allowlistProblems = validateAllowlist(allowlist);
  if (allowlistProblems.length > 0) {
    for (const problem of allowlistProblems)
      console.error(`allowlist: ${problem}`);
    return 1;
  }

  const findings: Finding[] = [];
  let scanned = 0;
  if (argv.includes("--staged")) {
    const paths = nulList(
      git(cwd, ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]),
    );
    for (const path of paths) {
      const bytes = git(cwd, ["show", `:${path}`]);
      findings.push(...scanFile(path, bytes, allowlist));
      scanned += 1;
    }
  } else {
    const all = argv.includes("--all");
    const paths = all
      ? nulList(git(cwd, ["ls-files", "-co", "--exclude-standard", "-z"]))
      : argv.filter(argument => !argument.startsWith("--"));
    for (const path of paths) {
      // One open, one fstat, one read: no gap between the check and the use.
      const bytes = readRegularFile(join(cwd, path), { followSymlinks: true });
      if (bytes === undefined) {
        // A symlink to a directory (the agent adapters) holds nothing of its own.
        if (all) continue;
        console.error(`${path}: not a file (check the path)`);
        return 1;
      }
      findings.push(...scanFile(path, bytes, allowlist));
      scanned += 1;
    }
  }

  for (const finding of findings) {
    const where =
      finding.line === 0
        ? finding.path
        : `${finding.path}:${String(finding.line)}`;
    console.error(`${where}: ${finding.rule} (${finding.description})`);
  }
  if (findings.length > 0) {
    console.error(
      `\npublic-content: ${String(findings.length)} finding(s). This repository is public: remove the content, or, for a false positive, add \`public-content: allow <rule> -- <reason>\` on the line. See .ai/skills/public-repo-hygiene.`,
    );
    return 1;
  }
  console.log(`public-content: ${String(scanned)} files ok`);
  return 0;
};

process.exitCode = main();
