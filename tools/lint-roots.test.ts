import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { listRepositoryFiles, repositoryRoot } from "./workspace.ts";

// `pnpm lint:ts` names the places oxlint reads. A new top-level folder or file
// that no root covers would never be linted, and so would never meet the
// security rules: this test fails the day one appears.

const root = repositoryRoot();
const manifest = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
) as { wireit: Record<string, { command: string }> };
const command = manifest.wireit["lint:ts"]?.command ?? "";

const roots = (/oxlint\s+-c\s+\S+\s+([^&|;]+)/u.exec(command)?.[1] ?? "")
  .split(/\s+/u)
  .filter(entry => entry !== "" && !entry.startsWith("-"));

const CODE = /\.(?:[cm]?[jt]sx?)$/u;
const covered = (path: string): boolean =>
  roots.some(entry => path === entry || path.startsWith(`${entry}/`));

describe("lint roots", () => {
  it("reads the roots from the lint:ts command", () => {
    expect(roots).toEqual(
      expect.arrayContaining(["src", "tools", "public", "headers.ts"]),
    );
  });

  it("runs oxlint with --no-ignore, so an ignore file cannot exempt code", () => {
    expect(command).toMatch(/\boxlint\s[^&|;]*\s--no-ignore(?:\s|$)/u);
  });

  it("covers every script and source file of the repository", () => {
    const uncovered = listRepositoryFiles(root).filter(
      path => CODE.test(path) && !covered(path),
    );
    expect(uncovered).toEqual([]);
  });

  it("lists no root that does not exist", () => {
    const files = listRepositoryFiles(root);
    for (const entry of roots) {
      expect(
        files.some(path => path === entry || path.startsWith(`${entry}/`)),
      ).toBe(true);
    }
  });

  it("also runs the source-hygiene check", () => {
    expect(command).toMatch(/tsx tools\/check-source-hygiene\.ts/u);
  });
});
