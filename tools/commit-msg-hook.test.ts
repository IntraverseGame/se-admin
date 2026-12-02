import { chmodSync, rmSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { ALLOWED_MESSAGES, REFUSED_LINES } from "./commit-message-cases.ts";
import {
  cleanEnvironment,
  repositoryRoot,
  run,
  temporaryDirectory,
  writeText,
} from "./hook-support.ts";

// The commit-msg hook (.githooks/commit-msg, installed with `pnpm hooks`): it
// refuses a commit message that credits an AI tool or an agent. It runs as git
// runs it: executed, with the message file as its argument.

const hook = join(repositoryRoot(), ".githooks/commit-msg");
const REFUSAL =
  "commit-msg: AI or agent attribution is not allowed in commit messages.";
const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

const check = (message: string): { status: number | null; stderr: string } => {
  const directory = temporaryDirectory("se-admin-commit-msg-");
  directories.push(directory);
  const file = join(directory, "COMMIT_EDITMSG");
  writeText(file, message);
  return run(hook, [file], {
    cwd: directory,
    env: cleanEnvironment(directory),
  });
};

// Attribution lines are built from pieces, so this file holds none whole.
const cat = (...parts: string[]): string => parts.join("");

describe("commit-msg hook: refuses", () => {
  it.each(REFUSED_LINES)("%s", line => {
    const result = check(`feat: add a thing\n\nBody.\n\n${line}\n`);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(REFUSAL);
  });
});

describe("commit-msg hook: accepts", () => {
  it.each(ALLOWED_MESSAGES)("%j", message => {
    expect(check(message).status).toBe(0);
  });

  it("ignores only the diff git commit -v appends below the scissors line", () => {
    const message = `fix: a thing
# ------------------------ >8 ------------------------
+${cat("Co-Authored-", "By: Claude <x@example.com>")}
`;
    expect(check(message).status).toBe(0);
  });
});

describe("commit-msg hook: fails closed", () => {
  it("refuses when the message file cannot be read", () => {
    const directory = temporaryDirectory("se-admin-commit-msg-");
    directories.push(directory);
    const file = join(directory, "COMMIT_EDITMSG");
    writeText(file, "feat: x\n");
    chmodSync(file, 0o000);
    const result = run(hook, [file], {
      cwd: directory,
      env: cleanEnvironment(directory),
    });
    // Running as root reads anything; the refusal holds only when the file is unreadable.
    const unreadable = process.getuid?.() !== 0;
    expect(!unreadable || result.status !== 0).toBe(true);
  });

  it("reads a long message whole", () => {
    const filler = "line of text\n".repeat(20_000);
    expect(
      check(`${filler}\n${cat("Co-Authored-", "By: Claude <x@example.com>")}\n`)
        .status,
    ).toBe(1);
  });
});
