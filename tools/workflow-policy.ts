// The allow-lists and the line-reading helpers behind the workflow rules
// (workflow-rules.ts; events are in workflow-triggers.ts). Everything here is
// closed by default: an action owner, a runner, a write permission, or a key with
// its value on the next line that is not allowed is refused, and adding one is a
// reviewed change to this file (ADR-004, specs/security).

import { indentOf, keyColumn } from "./workflow-yaml.ts";

export type WriteGrant = {
  /** Why the workflow needs the permission at write level. */
  readonly reason: string;
  /** Whether it may be held in a workflow that runs on `pull_request`. */
  readonly pullRequest: boolean;
};

/**
 * Write-level permissions, per workflow file and per permission. A write
 * permission that is not listed here for that file is refused: publishing is a
 * human step.
 */
export const WRITE_GRANTS: Readonly<
  Record<string, Readonly<Record<string, WriteGrant>>>
> = {
  ".github/workflows/codeql.yml": {
    "security-events": {
      reason:
        "CodeQL uploads its results to code scanning (on a fork's pull request GitHub keeps the token read-only)",
      pullRequest: true,
    },
  },
  ".github/workflows/scorecard.yml": {
    "security-events": {
      reason: "Scorecard uploads its results to code scanning",
      pullRequest: false,
    },
    "id-token": {
      reason: "Scorecard publishes its result with a workflow identity (OIDC)",
      pullRequest: false,
    },
  },
};

/**
 * The owners whose actions may be used (pinned by commit SHA, which proves the
 * code is the code that was reviewed, not that its owner is trusted).
 */
export const ACTION_OWNERS: ReadonlySet<string> = new Set([
  "actions",
  "github",
  "pnpm",
  "ossf",
]);

/**
 * Any other action, by exact `owner/repo[/path]` (the SHA is checked
 * separately), with the reason it is trusted. Empty on purpose.
 */
export const ALLOWED_ACTIONS: Readonly<Record<string, string>> = {};

/**
 * The runner labels a job may use, exactly: a GitHub-hosted Ubuntu image. A
 * pattern would accept `ubuntu-evil`, a label any self-hosted runner can carry;
 * a new label is a reviewed edit to this list.
 */
export const HOSTED_RUNNERS: ReadonlySet<string> = new Set([
  "ubuntu-latest",
  "ubuntu-24.04",
  "ubuntu-22.04",
]);

/**
 * Keys that may stand with no value on their line because their children follow
 * (a mapping, a list, a block). Any other key with no value on its line is
 * refused, so a value cannot be moved to the next line where the line rules do
 * not look.
 */
const PARENT_KEYS: ReadonlySet<string> = new Set([
  "on",
  "with",
  "env",
  "permissions",
  "steps",
  "jobs",
  "strategy",
  "matrix",
  "include",
  "exclude",
  "concurrency",
  "defaults",
  "run",
  "needs",
  "services",
  "container",
  "inputs",
  "outputs",
  "branches",
  "types",
  "paths",
  "pull_request",
  "push",
  "schedule",
  "workflow_dispatch",
  "runs",
]);

/** Parents whose children are named by the author, not by the platform. */
const NAMING_PARENTS: ReadonlySet<string> = new Set([
  "jobs",
  "services",
  "matrix",
  "inputs",
  "outputs",
]);

const KEY_LINE = /^\s*(?:-\s+)*([A-Za-z0-9_.-]+):\s*(.*)$/u;

/** The key of the nearest line above that encloses this one. */
export const parentKey = (
  stripped: readonly string[],
  mask: readonly boolean[],
  index: number,
): string | undefined => {
  const line = stripped[index] ?? "";
  const isItem = /^\s*-\s/u.test(line);
  const position = isItem ? indentOf(line) : keyColumn(line);
  for (let at = index - 1; at >= 0; at -= 1) {
    const above = stripped[at] ?? "";
    if (mask[at] === true || above.trim() === "") continue;
    if (keyColumn(above) < position) return KEY_LINE.exec(above)?.[1];
  }
  return undefined;
};

/** Whether the line after `index` is a deeper plain scalar (a wrapped value). */
const wrappedScalar = (stripped: readonly string[], index: number): boolean => {
  const here = keyColumn(stripped[index] ?? "");
  for (let next = index + 1; next < stripped.length; next += 1) {
    const line = stripped[next] ?? "";
    if (line.trim() === "") continue;
    return (
      indentOf(line) > here &&
      !/^\s*-\s/u.test(line) &&
      !/^\s*[A-Za-z0-9_.-]+\s*:(?:\s|$)/u.test(
        line.replaceAll(/\$\{\{[^}]*\}\}/gu, "E"),
      )
    );
  }
  return false;
};

/**
 * A key with no value on its line must be a known parent, a name the author
 * chose under `jobs`, `services`, `matrix`, `inputs`, or `outputs`, or a value
 * wrapped onto the next line under `env` or `with` (where a formatter puts a
 * long expression). Anything else, such as `uses:` or a permission with its
 * value on the next line, is refused.
 */
export const emptyValueFinding = (
  stripped: readonly string[],
  mask: readonly boolean[],
  index: number,
): string | undefined => {
  const match = /^\s*(?:-\s+)*([A-Za-z0-9_.-]+):\s*$/u.exec(
    stripped[index] ?? "",
  );
  if (match === null) return undefined;
  const key = match[1] ?? "";
  const parent = parentKey(stripped, mask, index);
  if (parent === "permissions") {
    return `permission "${key}" needs its value on the same line`;
  }
  if (PARENT_KEYS.has(key)) return undefined;
  if (parent !== undefined && NAMING_PARENTS.has(parent)) return undefined;
  if (
    (parent === "env" || parent === "with") &&
    wrappedScalar(stripped, index)
  ) {
    return undefined;
  }
  return `"${key}:" has no value on its line: write it on one line (the linter reads each line, and a value on the next one hides from it)`;
};

const OWNER_REPO = /^([\w.-]+)\/([\w.-]+)(\/[\w./-]+)?@[0-9a-f]{40}$/u;

/** Whether an action's owner is trusted: an allowed owner, or an exact entry. */
export const actionOwnerFinding = (target: string): string | undefined => {
  if (target.startsWith("./")) return undefined;
  const match = OWNER_REPO.exec(target);
  // The pin rule reports a target that is not owner/repo@sha.
  if (match === null) return undefined;
  const owner = (match[1] ?? "").toLowerCase();
  const name = `${match[1] ?? ""}/${match[2] ?? ""}${match[3] ?? ""}`;
  if (ACTION_OWNERS.has(owner) || ALLOWED_ACTIONS[name] !== undefined) {
    return undefined;
  }
  return `action "${name}" is not from an allowed owner (${[...ACTION_OWNERS].join(", ")}); a SHA proves the code, not the owner: add it to ALLOWED_ACTIONS in tools/workflow-policy.ts with the reason it is trusted`;
};

/** The finding for a `runs-on:` value, or none for a literal hosted label. */
export const runsOnFinding = (line: string): string | undefined => {
  const match = /^\s*runs-on:\s*(.*)$/u.exec(line);
  if (match === null) return undefined;
  const value = (match[1] ?? "").trim().replaceAll(/^["']|["']$/gu, "");
  if (HOSTED_RUNNERS.has(value)) return undefined;
  return `runs-on must be one of ${[...HOSTED_RUNNERS].join(", ")} (got "${value === "" ? "no value" : value}": an expression, a group, a list, or a self-hosted label can reach a machine we do not control)`;
};

/**
 * Whether a step sets `persist-credentials: false` under its own `with:` block
 * (not in `env:`, not in a comment). `step` is the step's lines without
 * comments, first line first.
 */
export const checkoutKeepsNoCredentials = (
  step: readonly string[],
): boolean => {
  const base = keyColumn(step[0] ?? "");
  let inWith = false;
  for (const line of step) {
    if (line.trim() === "") continue;
    const column = keyColumn(line);
    if (column <= base) {
      inWith = column === base && /^\s*(?:-\s+)*with:\s*$/u.test(line);
    } else if (
      inWith &&
      /^\s*persist-credentials:\s*["']?false["']?\s*$/u.test(line)
    ) {
      return true;
    }
  }
  return false;
};
