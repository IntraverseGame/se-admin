// The events a workflow may run on (workflow-rules.ts). Closed by default: an
// event that is not listed for a workflow file is refused, and `push` is limited
// to the `main` branch. Adding an event is a reviewed change to this file.

import { type WorkflowFinding, indentOf } from "./workflow-yaml.ts";

/**
 * The events each workflow file may run on. A file that is not listed runs on
 * nothing. `pull_request_target`, `workflow_run`, `issue_comment`,
 * `repository_dispatch`, `release`, and every other event that hands a token or
 * a secret to text someone else wrote are not on any list. `push` is further
 * limited to the `main` branch (see `checkTriggers`).
 */
export const TRIGGER_GRANTS: Readonly<Record<string, readonly string[]>> = {
  ".github/workflows/ci.yml": ["pull_request", "push", "workflow_dispatch"],
  ".github/workflows/audit.yml": ["schedule", "workflow_dispatch"],
  ".github/workflows/codeql.yml": ["pull_request", "push", "schedule"],
  ".github/workflows/dependency-review.yml": ["pull_request"],
  ".github/workflows/scorecard.yml": ["schedule", "push", "workflow_dispatch"],
};

const eventLines = (
  stripped: readonly string[],
  event: string,
): string[] | undefined => {
  const at = stripped.findIndex(line => line.startsWith("on:"));
  if (at < 0) return undefined;
  let childIndent = -1;
  for (let index = at + 1; index < stripped.length; index += 1) {
    const line = stripped[index] ?? "";
    if (line.trim() === "") continue;
    if (indentOf(line) === 0) break;
    if (childIndent < 0) childIndent = indentOf(line);
    if (
      indentOf(line) === childIndent &&
      new RegExp(`^\\s*${event}:`, "u").test(line)
    ) {
      const body: string[] = [];
      for (let next = index + 1; next < stripped.length; next += 1) {
        const inner = stripped[next] ?? "";
        if (inner.trim() === "") continue;
        if (indentOf(inner) <= childIndent) break;
        body.push(inner.trim());
      }
      return body;
    }
  }
  return undefined;
};

/** The events a workflow may run on, and `push` on `main` only. */
export const checkTriggers = (
  path: string,
  stripped: readonly string[],
  triggers: readonly string[] | undefined,
): WorkflowFinding[] => {
  if (triggers === undefined) return [];
  const findings: WorkflowFinding[] = [];
  const add = (message: string): number => findings.push({ line: 1, message });
  const grant = TRIGGER_GRANTS[path];
  if (grant === undefined) {
    add(
      `${path} is not registered in TRIGGER_GRANTS (tools/workflow-policy.ts): a workflow runs on no event until its events are reviewed there`,
    );
    return findings;
  }
  for (const event of triggers) {
    if (!grant.includes(event)) {
      add(
        `event "${event}" is not allowed for ${path} (allowed: ${grant.join(", ")})`,
      );
    }
  }
  if (triggers.includes("push")) {
    const body = eventLines(stripped, "push") ?? [];
    const only =
      body.length === 1 && /^branches:\s*\[\s*main\s*\]$/u.test(body[0] ?? "");
    const list =
      body.length === 2 &&
      body[0] === "branches:" &&
      /^-\s+main$/u.test(body[1] ?? "");
    if (!only && !list) {
      add("`push` must be limited to `branches: [main]` and nothing else");
    }
  }
  return findings;
};
