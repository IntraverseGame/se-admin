import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  type AllowEntry,
  checkAllowList,
  checkSourceFile,
  checkSymlinks,
  SOURCE_FILE,
  type Usage,
} from "./source-hygiene.ts";
import { listRepositoryFiles, repositoryRoot } from "./workspace.ts";

const REASON = "a reason that is long enough";
const exists = (path: string): boolean => path !== "src/gone.ts";

describe("the allow-list itself", () => {
  const entry = { file: "src/app/a.ts", rule: "a/b", reason: REASON };

  it("accepts a used entry", () => {
    expect(checkAllowList([entry], new Set([entry]), exists)).toEqual([]);
  });
  it.each([
    [
      "an unused entry",
      { ...entry },
      new Set<AllowEntry>(),
      /no directive uses/u,
    ],
    [
      "a missing file",
      { ...entry, file: "src/gone.ts" },
      null,
      /does not exist/u,
    ],
    ["a wildcard file", { ...entry, file: "src/**" }, null, /no wildcards/u],
    ["a wildcard rule", { ...entry, rule: "a/*" }, null, /no wildcards/u],
    ["a short reason", { ...entry, reason: "because" }, null, /real reason/u],
    ["an empty rule", { ...entry, rule: " " }, null, /name a rule/u],
  ])("refuses %s", (_name, item, used, pattern) => {
    const result = checkAllowList([item], used ?? new Set([item]), exists);
    expect(result.map(finding => finding.message).join()).toMatch(pattern);
  });
  it("refuses a duplicate", () => {
    const result = checkAllowList(
      [entry, { ...entry }],
      new Set([entry]),
      exists,
    );
    expect(result.map(finding => finding.message).join()).toMatch(/twice/u);
  });
});

describe("symbolic links", () => {
  it("refuses a link under src, public or tools", () => {
    const entries = ["src/a.ts", "public/a.js", "tools/a.ts"].map(path => ({
      path,
      symlink: true,
    }));
    expect(checkSymlinks(entries)).toHaveLength(3);
  });
  it("leaves other places and ordinary files alone", () => {
    expect(
      checkSymlinks([
        { path: ".claude/skills", symlink: true },
        { path: "src/a.ts", symlink: false },
        { path: "docs/src/a.ts", symlink: true },
      ]),
    ).toEqual([]);
  });
});

describe("this repository", () => {
  const root = repositoryRoot();
  const files = listRepositoryFiles(root);

  it("has no symbolic link under src, public or tools, on disk or in git", () => {
    const tracked = new Set(
      execFileSync("git", ["ls-files", "-s", "-z"], {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      })
        .split("\0")
        .filter(line => line.startsWith("120000 "))
        .map(line => line.slice(line.indexOf("\t") + 1)),
    );
    const entries = files.map(path => ({
      path,
      symlink:
        tracked.has(path) ||
        (existsSync(join(root, path)) &&
          lstatSync(join(root, path)).isSymbolicLink()),
    }));
    expect(checkSymlinks(entries)).toEqual([]);
  });

  it("switches no check off outside its allow-list, and the list has no dead entry", () => {
    const allow = JSON.parse(
      readFileSync(
        join(root, "tools", "source-hygiene-allowlist.json"),
        "utf8",
      ),
    ) as AllowEntry[];
    const used: Usage = new Set();
    const findings = files
      .filter(
        path =>
          SOURCE_FILE.test(path) &&
          !lstatSync(join(root, path)).isSymbolicLink(),
      )
      .flatMap(path =>
        checkSourceFile(
          path,
          readFileSync(join(root, path), "utf8"),
          allow,
          used,
        ),
      );
    expect(findings).toEqual([]);
    expect(
      checkAllowList(allow, used, path => existsSync(join(root, path))),
    ).toEqual([]);
  });
});
