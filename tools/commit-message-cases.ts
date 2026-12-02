// The corpus the commit-message rule is tested against, in both of its forms:
// the CI check (commit-messages.ts) and the commit-msg hook (.githooks/commit-msg).
// Both must give the same answer for every case here. Attribution lines are
// built from pieces, so this file holds none whole.

const cat = (...parts: string[]): string => parts.join("");

/** Lines (or sentences) that are attribution wherever they stand in a message. */
export const REFUSED_LINES: readonly string[] = [
  cat("Co-Authored-", "By: Claude Opus 5.5 <noreply", "@anthropic", ".com>"),
  cat("co-authored-", "by: Claude <x@example.com>"),
  cat("Co-authored-", "by: ChatGPT <x@example.com>"),
  cat("Co-authored-", "by: GitHub Copilot <x@example.com>"),
  cat("Co-authored-", "by: some-agent[bot] <x@example.com>"),
  cat("Co-authored-", "by: Windsurf <x@example.com>"),
  cat("Co-authored-", "by: Kiro <x@example.com>"),
  cat("Co-authored-", "by: Junie <x@example.com>"),
  cat("# Co-Authored-", "By: Claude <x@example.com>"),
  cat(
    "\u{1F916} Generated ",
    "with [Claude Code](https://claude.com/claude-code)",
  ),
  cat("Generated ", "by Copilot"),
  cat("Generated ", "with Cursor"),
  cat("Generated ", "using Gemini"),
  cat("Made ", "with Claude"),
  cat("Assisted ", "by Copilot"),
  cat("Written ", "by Claude"),
  cat("Created ", "by an AI agent"),
  cat("Reviewed by someone <noreply", "@anthropic", ".com>"),
  cat("# Generated ", "with Claude Code"),
  // Mid-line: a sentence, a quote, a list item.
  cat("This change was written ", "by Claude Code and reviewed later."),
  cat("> Generated ", "with Claude Code"),
  cat("- Written ", "with the help ", "of ChatGPT"),
  cat("Done with the help ", "of ChatGPT."),
  cat("Done with assistance ", "from Copilot."),
  cat("Thanks! Co-authored-", "by: Claude <x@example.com>"),
  cat("See above. Co-authored-", "by: helper[bot] <x@example.com>"),
  // Other trailers that credit a tool.
  cat("Reviewed-", "by: Copilot"),
  cat("Assisted-", "by: ChatGPT"),
  cat("Generated-", "by: Cursor"),
  cat("Signed-off-", "by: Claude <x@example.com>"),
  cat("Powered ", "by Claude"),
  cat("Reviewed ", "by Gemini"),
  cat("Refactored ", "using Codex"),
];

/** Whole messages that name a tool or an attribution word and are fine. */
export const ALLOWED_MESSAGES: readonly string[] = [
  "feat: add the thing\n",
  "fix: handle Haider's case\n\nCo-authored-by: Ada Lovelace <ada@example.com>\n",
  "docs: explain the Generated with rule\n",
  "docs: explain why the hook refuses a trailer\n",
  "chore: the Egpt address\n",
  "docs: made with care by the team\n",
  "fix: built by the build script\n",
  "fix: handle the cursor position\n",
  "feat: reviewed by hand, line by line\n",
  "feat: helped by the new retry queue\n",
  "docs: written by the maintainers using the template\n",
  "fix: signed-off-by a person\n\nSigned-off-by: Ada Lovelace <ada@example.com>\n",
];
