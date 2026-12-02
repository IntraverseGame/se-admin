// CLI: the server-side twin of the commit-msg hook. CI runs it on a pull
// request: every commit message in BASE..HEAD, the title, and the body are held
// to the same rule as the hook (ADR-004), because a hook can be skipped with
// --no-verify. The range and the text come from the environment (never from a
// workflow expression inside a script):
//   BASE_SHA, HEAD_SHA   the range to read (HEAD_SHA is required); with no
//                        usable BASE_SHA (a dispatch, a new branch's first
//                        push) the whole history of HEAD_SHA, up to a cap
//                        (more is refused). Each commit is read on its own, and
//                        its author and committer identities are checked with
//                        the message (tools/commit-range.ts)
//   PR_TITLE, PR_BODY    optional; checked too

import { hasAttribution } from "./commit-messages.ts";
import { attributedCommits, gitIn } from "./commit-range.ts";
import { repositoryRoot } from "./workspace.ts";

const main = (): number => {
  const base = process.env["BASE_SHA"] ?? "";
  const head = process.env["HEAD_SHA"] ?? "";
  const problems: string[] = [];
  try {
    for (const id of attributedCommits(gitIn(repositoryRoot()), base, head)) {
      problems.push(`commit ${id.slice(0, 12)}: AI or agent attribution`);
    }
  } catch (error) {
    // Fail closed: a range that cannot be read is not a pass.
    console.error(
      `could not read the commits: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return 1;
  }
  for (const [name, text] of [
    ["pull request title", process.env["PR_TITLE"]],
    ["pull request body", process.env["PR_BODY"]],
  ] as const) {
    if (text !== undefined && hasAttribution(text)) {
      problems.push(`${name}: AI or agent attribution`);
    }
  }
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) return 1;
  console.log("commit messages: ok");
  return 0;
};

process.exitCode = main();
