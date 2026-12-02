// Reading a range of commits for the server-side commit-message check
// (check-commit-messages.ts). One commit at a time, by id: a message is the
// raw commit object's text, read with its own call, so no byte in one message
// (a control character, a stray separator) can change where another one starts
// or hide text from the check. Fails closed: anything unexpected throws.

import { execFileSync } from "node:child_process";

import { hasAttribution, identityAttribution } from "./commit-messages.ts";

export const COMMIT_ID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/u;

/**
 * The most commits read when there is no base (a first push, a new branch, a
 * dispatch): the whole history of the head. A longer history is refused, not
 * cut: a check that stops early could miss the commit that matters.
 */
export const MAX_COMMITS = 5000;

/** Runs git with these arguments in the repository and returns its output. */
export type Git = (args: readonly string[]) => string;

export const gitIn =
  (cwd: string, env?: NodeJS.ProcessEnv): Git =>
  args =>
    execFileSync("git", [...args], {
      cwd,
      env: env ?? process.env,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
    });

/**
 * The commit ids to check: base..head, or the whole history of head when there
 * is no usable base (a dispatch, or the all-zero id a push to a new branch
 * reports): a first push has no base, and its head's own commit is the least of
 * what it brings. The arguments are validated here; they come from workflow
 * expressions.
 */
export const commitsToCheck = (
  git: Git,
  base: string,
  head: string,
): string[] => {
  if (!COMMIT_ID.test(head)) throw new Error("HEAD_SHA is not a commit id");
  if (base !== "" && !COMMIT_ID.test(base)) {
    throw new Error("BASE_SHA is not a commit id");
  }
  const noBase = base === "" || /^0+$/u.test(base);
  const listing = git(
    noBase
      ? ["rev-list", `--max-count=${String(MAX_COMMITS + 1)}`, head]
      : ["rev-list", `${base}..${head}`],
  );
  const ids = listing.split("\n").filter(line => line !== "");
  for (const id of ids) {
    if (!COMMIT_ID.test(id))
      throw new Error("git listed something that is not a commit id");
  }
  if (ids.length === 0 && noBase) {
    throw new Error("the head commit could not be listed");
  }
  if (ids.length > MAX_COMMITS) {
    throw new Error(
      `more than ${String(MAX_COMMITS)} commits to check: scan the history by hand (the pre-publication runbook)`,
    );
  }
  return ids;
};

/**
 * The commits whose object holds AI or agent attribution: the message, and the
 * author and committer identities in the headers.
 */
export const attributedCommits = (
  git: Git,
  base: string,
  head: string,
): string[] =>
  commitsToCheck(git, base, head).filter(id => {
    const raw = git(["cat-file", "commit", id]);
    return hasAttribution(raw) || identityAttribution(raw);
  });
