// The commit-message rule shared by the CI check (check-commit-messages.ts) and
// tested against the commit-msg hook's cases (ADR-004). The hook is the local
// twin, written in grep; tools/commit-message-cases.ts is the corpus both are
// tested against, and a test compares their word lists.

import { leetVariants, normalizeForMatching } from "./confusables.ts";

export const TOOLS =
  "claude|anthropic|openai|chatgpt|gpt|copilot|gemini|cursor|codex|aider|windsurf|devin|tabnine|kiro|junie|cline|replit|deepseek|grok|perplexity|mistral|llm|ai";
export const VERBS =
  "generated|written|created|authored|drafted|co-authored|made|built|assisted|produced|composed|reviewed|suggested|refactored|rewritten|crafted|helped";
export const TRAILERS =
  "signed-off|reviewed|assisted|generated|authored|created|written|suggested|tested|helped|developed|made";

// Anywhere in a line: a trailer is attribution wherever it stands, and so is a
// sentence. A name or an address that only contains a tool's name ("Haider",
// "Egpt") is not refused: each word stands alone.
const PATTERNS: readonly RegExp[] = [
  new RegExp(`\\bco-authored-by\\s*:.{0,200}\\b(?:${TOOLS})\\b`, "imu"),
  /\bco-authored-by\s*:.*\[bot\]/imu,
  new RegExp(
    `\\b(?:${TRAILERS})-by\\s*:.{0,200}\\b(?:${TOOLS}|agent)\\b`,
    "imu",
  ),
  new RegExp(
    `\\b(?:${VERBS})\\s+(?:with|by|using|via|from|through)\\s+.{0,120}\\b(?:${TOOLS}|agent)\\b`,
    "imu",
  ),
  new RegExp(
    `\\bwith\\s+(?:the\\s+)?(?:help|assistance|aid|support)\\s+(?:of|from)\\s+.{0,40}\\b(?:${TOOLS}|agent)\\b`,
    "imu",
  ),
  new RegExp(`\\bpowered\\s+by\\s+.{0,40}\\b(?:${TOOLS})\\b`, "imu"),
  /noreply@anthropic\.com/iu,
];

/**
 * The text as a reader sees it: compatibility forms folded, accents and
 * invisible format characters (zero-width, bidirectional marks) removed, and
 * lookalike letters of other scripts (Cyrillic, Greek) folded to Latin; digits
 * that imitate letters are read as well. An attribution cannot be spelled
 * around the patterns. The hook cannot do this; the CI check is the stronger
 * twin.
 */
export const normalized = (text: string): string => normalizeForMatching(text);

/**
 * The text and, when it holds digits or symbols that imitate letters, the
 * readings of it (`Cod3x`, `C1aude`): a tool named that way is a tool named.
 */
const readings = (text: string): string[] => {
  const folded = normalized(text);
  return [folded, ...leetVariants(folded)];
};

export const hasAttribution = (message: string): boolean =>
  readings(message).some(text => PATTERNS.some(pattern => pattern.test(text)));

// The identity of a commit: its `author` and `committer` header lines. The
// message rules above never see them, and a commit credited to a tool by name
// has no trailer to find. The same tool words as the message rule, as whole
// words, in the name and in the address; "ai" and "llm" are left out because
// they are too generic for a name, and a name that is a tool's name ("Claude
// Monet") is refused too: use another name, or add the exact identity to
// IDENTITY_ALLOWED with the reason. `agent` and the vendors' own domains count.
const IDENTITY_TOOLS = TOOLS.split("|")
  .filter(tool => tool !== "ai" && tool !== "llm")
  .join("|");
const IDENTITY_PATTERN = new RegExp(
  `\\b(?:${IDENTITY_TOOLS}|agent|anthropic|openai)\\b`,
  "iu",
);
const IDENTITY_LINE = /^(author|committer) (.*) <([^<>]*)> \d+ [+-]\d{4}$/u;

/**
 * Identities that are people whose name is also a tool's name, as the exact
 * `Name <address>` they commit with, each with the reason. Empty on purpose.
 */
export const IDENTITY_ALLOWED: Readonly<Record<string, string>> = {};

/**
 * Whether the author or committer of a raw commit object is a tool, or cannot
 * be read as an identity (which is refused, not passed).
 */
export const identityAttribution = (rawCommit: string): boolean => {
  const headers = rawCommit.split("\n\n", 1)[0] ?? "";
  for (const line of headers.split("\n")) {
    if (!/^(?:author|committer)\b/u.test(line)) continue;
    const match = IDENTITY_LINE.exec(line);
    if (match === null) return true;
    const identity = `${match[2] ?? ""} <${match[3] ?? ""}>`;
    if (IDENTITY_ALLOWED[identity] !== undefined) continue;
    if (readings(identity).some(text => IDENTITY_PATTERN.test(text)))
      return true;
  }
  return false;
};
