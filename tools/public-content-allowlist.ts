// Loading and validating tools/public-content-allowlist.json (public-content.ts).

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { pathRules } from "./public-content-path-rules.ts";
import { NEVER_ALLOWED, contentRules } from "./public-content-rules.ts";
import type { AllowEntry } from "./public-content.ts";

export const loadAllowlist = (root: string): AllowEntry[] => {
  const parsed = JSON.parse(
    readFileSync(join(root, "tools/public-content-allowlist.json"), "utf8"),
  ) as { entries: AllowEntry[] };
  return parsed.entries;
};

/**
 * Every allowlist entry needs a known, excusable rule, an exact path, and a
 * reason.
 */
export const validateAllowlist = (entries: readonly AllowEntry[]): string[] => {
  const known = new Set([
    ...contentRules.map(rule => rule.id),
    ...pathRules.map(rule => rule.id),
    "large-file",
    "text-file-with-nul",
  ]);
  return entries.flatMap((entry, index) => {
    const problems: string[] = [];
    if (!known.has(entry.rule)) {
      problems.push(`entry ${String(index)}: unknown rule "${entry.rule}"`);
    }
    if (NEVER_ALLOWED.has(entry.rule)) {
      problems.push(
        `entry ${String(index)}: "${entry.rule}" can never be excused (change the rule instead)`,
      );
    }
    if (entry.path.trim() === "" || entry.path.includes("*")) {
      problems.push(`entry ${String(index)}: path must be exact or end in "/"`);
    }
    if (entry.reason.trim().length < 10) {
      problems.push(
        `entry ${String(index)}: give a reason of at least 10 characters`,
      );
    }
    return problems;
  });
};
