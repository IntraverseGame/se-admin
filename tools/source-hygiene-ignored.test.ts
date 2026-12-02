import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  checkExcludedFolders,
  checkIgnoreAndConfigFiles,
  checkIgnoredFiles,
  lintRoots,
  listIgnoredFiles,
} from "./source-hygiene-files.ts";
import { repositoryRoot } from "./workspace.ts";

const messages = (paths: string[]): string[] =>
  checkIgnoreAndConfigFiles(paths, []).map(finding => finding.message);

const git = (root: string, ...args: string[]): void => {
  execFileSync("git", args, { cwd: root, stdio: "ignore" });
};

const ROOTS = [
  "src",
  "public",
  "tools",
  "headers.ts",
  "vite.config.ts",
  "index.html",
];

describe("git's view of ignored files (a throwaway repository)", () => {
  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true });
  });

  const repository = (files: Record<string, string>): string => {
    const root = mkdtempSync(join(tmpdir(), "hygiene-"));
    roots.push(root);
    execFileSync("git", ["init", "--quiet"], { cwd: root });
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    return root;
  };

  it("finds an untracked ignored source file", () => {
    const root = repository({
      ".gitignore": "tmp/\n",
      "src/app/tmp/x.ts": "export {};\n",
      "src/app/ok.ts": "export {};\n",
    });
    const ignored = listIgnoredFiles(root, ROOTS);
    expect(ignored.untracked).toEqual(["src/app/tmp/x.ts"]);
    expect(ignored.tracked).toEqual([]);
    expect(checkIgnoredFiles(ignored)).toHaveLength(1);
  });

  it("finds a force-added file the ignore rule matches", () => {
    const root = repository({
      ".gitignore": "tmp/\n",
      "src/app/tmp/x.ts": "export {};\n",
      "public/coverage/y.js": "\n",
    });
    git(root, "add", "-f", "src/app/tmp/x.ts");
    const ignored = listIgnoredFiles(root, ROOTS);
    expect(ignored.tracked).toEqual(["src/app/tmp/x.ts"]);
    expect(checkIgnoredFiles(ignored)).toHaveLength(1);
    expect(checkExcludedFolders(["public/coverage/y.js"])).toHaveLength(1);
  });

  it("finds nothing in a clean tree and ignores other folders", () => {
    const root = repository({
      ".gitignore": "tmp/\ndist/\n",
      "src/app/ok.ts": "export {};\n",
      "dist/a.js": "\n",
      "other/tmp/z.ts": "export {};\n",
    });
    const ignored = listIgnoredFiles(root, ROOTS);
    expect(ignored).toEqual({ tracked: [], untracked: [] });
    expect(checkIgnoredFiles(ignored)).toEqual([]);
  });

  it.each([
    ["headers.ts", "headers.ts\n"],
    ["vite.config.ts", "vite.config.ts\n"],
    ["index.html", "*.html\n"],
    ["docs/tmp/x.ts", "tmp/\n"],
    ["vitest.setup.ts", "vitest.setup.*\n"],
  ])(
    "finds the tracked, force-added file %s that .gitignore matches",
    (path, rule) => {
      const root = repository({ ".gitignore": rule, [path]: "export {};\n" });
      git(root, "add", "-f", path);
      const ignored = listIgnoredFiles(root, ROOTS);
      expect(ignored.tracked).toEqual([path]);
      expect(checkIgnoredFiles(ignored).map(finding => finding.path)).toEqual([
        path,
      ]);
    },
  );

  it("finds an untracked root file that .gitignore matches", () => {
    const root = repository({
      ".gitignore": "headers.ts\n",
      "headers.ts": "export {};\n",
    });
    const ignored = listIgnoredFiles(root, ROOTS);
    expect(ignored.untracked).toEqual(["headers.ts"]);
    expect(checkIgnoredFiles(ignored)).toHaveLength(1);
  });

  it("does not take local build output for a finding", () => {
    const root = repository({
      ".gitignore": "node_modules/\ndist/\n.wireit/\n",
      "node_modules/a/index.js": "\n",
      "dist/index.html": "\n",
      ".wireit/x/y": "\n",
      "src/ok.ts": "export {};\n",
    });
    const ignored = listIgnoredFiles(root, ROOTS);
    expect(ignored).toEqual({ tracked: [], untracked: [] });
  });

  it("sees an ignore file inside the tree as a listed path", () => {
    const root = repository({
      "src/.ignore": "app/\n",
      "src/app/x.ts": "export {};\n",
    });
    const paths = execFileSync(
      "git",
      ["ls-files", "-co", "--exclude-standard", "-z"],
      { cwd: root, encoding: "utf8" },
    )
      .split("\0")
      .filter(path => path !== "");
    expect(messages(paths)).toHaveLength(1);
  });
});

describe("the lint roots", () => {
  it("come from the lint:ts command of this repository", () => {
    const roots = lintRoots(repositoryRoot());
    expect(roots).toEqual(
      expect.arrayContaining([
        "src",
        "public",
        "tools",
        "headers.ts",
        "vite.config.ts",
        "index.html",
      ]),
    );
    expect(roots.every(root => !root.startsWith("-"))).toBe(true);
  });

  it("find nothing ignored in this repository", () => {
    const ignored = listIgnoredFiles(repositoryRoot());
    expect(checkIgnoredFiles(ignored)).toEqual([]);
  });
});
