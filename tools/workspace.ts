import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Every file git would commit: tracked, plus untracked and not ignored. */
export const listRepositoryFiles = (root: string): string[] =>
  execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter(path => path !== "");

export const findFiles = (
  root: string,
  accept: (path: string) => boolean,
): string[] => listRepositoryFiles(root).filter(path => accept(path));

export const readText = (root: string, path: string): string =>
  readFileSync(join(root, path), "utf8");

/** The repository root: the parent of tools/. */
export const repositoryRoot = (): string => join(import.meta.dirname, "..");
