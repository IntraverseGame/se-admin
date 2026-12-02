import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  COMMIT_ID,
  MAX_COMMITS,
  attributedCommits,
  commitsToCheck,
  gitIn,
  type Git,
} from "./commit-range.ts";
import { cleanEnvironment, temporaryDirectory } from "./hook-support.ts";

// The CI commit-message check reads a range one commit at a time, from real
// git history. These tests build that history in a throwaway repository.

const cat = (...parts: string[]): string => parts.join("");
const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

type Identity = {
  readonly authorName?: string;
  readonly authorEmail?: string;
  readonly committerName?: string;
  readonly committerEmail?: string;
};

const repository = (): {
  git: Git;
  commit: (message: string, identity?: Identity) => string;
} => {
  const directory = temporaryDirectory("se-admin-commit-range-");
  directories.push(directory);
  const environment = cleanEnvironment(directory);
  const git = gitIn(directory, environment);
  git(["init", "--quiet", "--initial-branch=main"]);
  const commit = (message: string, identity: Identity = {}): string => {
    writeFileSync(join(directory, "message"), message);
    // Each commit gets its own environment: the identity is part of the object.
    gitIn(directory, {
      ...environment,
      GIT_AUTHOR_NAME: identity.authorName ?? "test",
      GIT_AUTHOR_EMAIL: identity.authorEmail ?? "test@example.invalid",
      GIT_COMMITTER_NAME: identity.committerName ?? "test",
      GIT_COMMITTER_EMAIL: identity.committerEmail ?? "test@example.invalid",
    })([
      "commit",
      "--quiet",
      "--allow-empty",
      "--no-verify",
      "--cleanup=verbatim",
      "--file=message",
    ]);
    return git(["rev-parse", "HEAD"]).trim();
  };
  return { git, commit };
};

const trailer = cat("Co-Authored-", "By: Claude <x@example.com>");

describe("attributedCommits", () => {
  it("finds the commit with a trailer, in a range", () => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    commit("feat: second\n");
    const bad = commit(`feat: third\n\n${trailer}\n`);
    const head = commit("feat: fourth\n");
    expect(attributedCommits(git, base, head)).toEqual([bad]);
  });

  it.each([
    ["U+0001", "\u0001"],
    ["a vertical tab", "\u000B"],
    ["an escape", "\u001B"],
    ["a form feed", "\u000C"],
    ["a carriage return", "\r"],
    ["the unit and record separators", "\u001F\u001E"],
    ["a zero-width space", String.fromCodePoint(0x200b)],
  ])("is not fooled by %s before the trailer", (_name, control) => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    const bad = commit(`feat: second\n\nbody${control}\n\n${trailer}\n`);
    const after = commit("feat: third\n");
    expect(attributedCommits(git, base, after)).toEqual([bad]);
  });

  it("checks every commit when an earlier message holds a separator", () => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    commit("feat: second\n\nbody\u0001-ish\n");
    const bad = commit(`feat: third\n\n${trailer}\n`);
    expect(attributedCommits(git, base, bad)).toEqual([bad]);
  });

  it("finds a trailer hidden behind an invisible character", () => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    const hidden = `Co-Authored-By: Cla${String.fromCodePoint(0x200b)}ude <x@example.com>`;
    const bad = commit(`feat: second\n\n${hidden}\n`);
    expect(attributedCommits(git, base, bad)).toEqual([bad]);
  });

  it("finds an author address that belongs to a tool", () => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    const directory = directories[0] ?? "";
    writeFileSync(join(directory, "message"), "feat: second\n");
    git([
      "commit",
      "--quiet",
      "--allow-empty",
      "--file=message",
      `--author=${cat("someone <noreply", "@anthropic", ".com>")}`,
    ]);
    const head = git(["rev-parse", "HEAD"]).trim();
    expect(attributedCommits(git, base, head)).toEqual([head]);
  });

  it("passes a clean range", () => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    const head = commit(
      "fix: second\n\nCo-authored-by: Ada Lovelace <ada@example.com>\n",
    );
    expect(attributedCommits(git, base, head)).toEqual([]);
  });

  it("reads the whole history of the head when there is no base or the base is all zeros", () => {
    const { git, commit } = repository();
    const first = commit(`feat: first\n\n${trailer}\n`);
    const head = commit("feat: second\n");
    expect(attributedCommits(git, "", head)).toEqual([first]);
    expect(attributedCommits(git, "0".repeat(40), head)).toEqual([first]);
    const bad = commit(`feat: third\n\n${trailer}\n`);
    expect(attributedCommits(git, "", bad).toSorted()).toEqual(
      [bad, first].toSorted(),
    );
  });

  it("passes a first push whose whole history is clean", () => {
    const { git, commit } = repository();
    commit("feat: first\n");
    const head = commit("feat: second\n");
    expect(attributedCommits(git, "0".repeat(40), head)).toEqual([]);
  });
});

const unreadableIdentity: Git = args =>
  args[0] === "rev-list"
    ? `${"a".repeat(40)}\n`
    : "tree x\nauthor someone with no address\ncommitter x <y> 1 +0000\n\nfeat: x\n";

describe("attributedCommits: the author and committer identity", () => {
  const tool = cat("Cla", "ude Code");

  it.each([
    ["an author named after a tool", { authorName: tool }],
    ["a committer named after a tool", { committerName: tool }],
    [
      "a tool's name in the author address",
      { authorEmail: cat("cla", "ude@example.com") },
    ],
    [
      "a vendor domain in the committer address",
      { committerEmail: cat("bot@anthro", "pic.com") },
    ],
    [
      "a tool written with an invisible character",
      { authorName: `Cla${String.fromCodePoint(0x200b)}ude` },
    ],
    ["an agent named in the author", { authorName: cat("Release ", "Agent") }],
    [
      "a bot named after another tool",
      {
        authorName: cat("Cop", "ilot"),
        authorEmail: cat("1+Cop", "ilot@users.noreply.github.com"),
      },
    ],
  ])("finds %s", (_name, identity) => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    const bad = commit("feat: second\n\nA clean message.\n", identity);
    const head = commit("feat: third\n");
    expect(attributedCommits(git, base, head)).toEqual([bad]);
  });

  it.each([
    [
      "a person",
      { authorName: "Ada Lovelace", authorEmail: "ada@example.com" },
    ],
    [
      "a person whose name only contains a tool's letters",
      { authorName: "Haider Egpt", authorEmail: "haider@example.com" },
    ],
    [
      "the dependency bot",
      {
        authorName: "dependabot[bot]",
        authorEmail: "49699333+dependabot[bot]@users.noreply.github.com",
        committerName: "GitHub",
        committerEmail: cat("noreply", "@github.com"),
      },
    ],
  ])("passes %s", (_name, identity) => {
    const { git, commit } = repository();
    const base = commit("feat: first\n");
    const head = commit("fix: second\n", identity);
    expect(attributedCommits(git, base, head)).toEqual([]);
  });

  it("finds a tool's identity on a new branch, in the history before its head", () => {
    const { git, commit } = repository();
    const bad = commit("feat: first\n", { authorName: tool });
    commit("feat: second\n");
    const head = commit("feat: third\n");
    expect(attributedCommits(git, "0".repeat(40), head)).toEqual([bad]);
  });

  it("refuses an identity line it cannot read, rather than passing it", () => {
    expect(attributedCommits(unreadableIdentity, "", "a".repeat(40))).toEqual([
      "a".repeat(40),
    ]);
  });
});

const emptyGit: Git = () => "";
const oddGit: Git = () => "not-a-sha\n";

describe("commitsToCheck fails closed", () => {
  it.each([
    ["no head", "", ""],
    ["a head that is not a commit id", "", "main"],
    ["a head with an option in it", "", "--all"],
    ["a base that is not a commit id", "--all", "a".repeat(40)],
    ["a base with a range in it", "a..b", "a".repeat(40)],
    ["an uppercase head", "", "A".repeat(40)],
  ])("refuses %s", (_name, base, head) => {
    expect(() => commitsToCheck(emptyGit, base, head)).toThrow(
      /is not a commit id/u,
    );
  });

  it("refuses output that is not commit ids", () => {
    expect(() => commitsToCheck(oddGit, "", "a".repeat(40))).toThrow(
      /not a commit id/u,
    );
  });

  it("refuses a listing that is empty when there is no base", () => {
    expect(() => commitsToCheck(emptyGit, "", "a".repeat(40))).toThrow(
      /could not be listed/u,
    );
  });

  it("refuses a history longer than the cap instead of cutting it", () => {
    const ids = Array.from({ length: MAX_COMMITS + 1 }, (_value, index) =>
      index.toString(16).padStart(40, "0"),
    );
    const long: Git = () => `${ids.join("\n")}\n`;
    expect(() => commitsToCheck(long, "", "a".repeat(40))).toThrow(
      /more than 5000 commits/u,
    );
  });

  it("lists up to the cap plus one, to know it was cut", () => {
    const seen: string[][] = [];
    const spy: Git = args => {
      seen.push([...args]);
      return `${"a".repeat(40)}\n`;
    };
    commitsToCheck(spy, "", "b".repeat(40));
    expect(seen[0]).toEqual([
      "rev-list",
      `--max-count=${String(MAX_COMMITS + 1)}`,
      "b".repeat(40),
    ]);
  });

  it("accepts SHA-1 and SHA-256 ids", () => {
    expect(COMMIT_ID.test("a".repeat(40))).toBe(true);
    expect(COMMIT_ID.test("a".repeat(64))).toBe(true);
    expect(COMMIT_ID.test("a".repeat(41))).toBe(false);
  });
});
