// Static rules for GitHub Actions files (ADR-004, specs/security.md). No YAML
// parser: that would be a new dependency, so the rules read lines and indents.
// To stay honest about that, the linter is closed by default: a shape it cannot
// read (a flow-style mapping, a quoted or spaced key, an anchor, a trailing
// comment on a line it needs to understand, an indent it cannot follow) is a
// finding, never a pass, so a workflow is written in plain block style or not
// at all. Comments are never evaluated: a rule is satisfied by a key, not by a
// comment that spells one.

import {
  WRITE_GRANTS,
  actionOwnerFinding,
  checkoutKeepsNoCredentials,
  emptyValueFinding,
  parentKey,
  runsOnFinding,
} from "./workflow-policy.ts";
import { checkScript } from "./workflow-script-rules.ts";
import { checkStructure, unreadableShapes } from "./workflow-structure.ts";
import { checkTriggers } from "./workflow-triggers.ts";
import {
  type WorkflowFinding,
  bodyMask,
  scriptBlocks,
  stepLines,
  triggersOf,
  withoutComment,
} from "./workflow-yaml.ts";

const SHA_PINNED = /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/u;
const DIGEST_PINNED = /@sha256:[0-9a-f]{64}$/u;

export const checkWorkflow = (
  path: string,
  text: string,
): WorkflowFinding[] => {
  const findings: WorkflowFinding[] = [];
  const add = (line: number, message: string): number =>
    findings.push({ line, message });
  const lines = text.split("\n").map(line => line.replace(/\r$/u, ""));
  const stripped = lines.map(line => withoutComment(line));
  const mask = bodyMask(lines, stripped);
  const isAction =
    path.endsWith("/action.yml") || path.endsWith("/action.yaml");
  const triggers = isAction ? [] : triggersOf(stripped);
  const onPullRequest = triggers?.includes("pull_request") === true;
  const grants = WRITE_GRANTS[path] ?? {};

  for (const [index, raw] of lines.entries()) {
    const number = index + 1;
    const body = mask[index] === true;
    // Structure is read without comments; the text of a script is read whole.
    const line = body ? raw : (stripped[index] ?? "");

    if (/^ *\t/u.test(raw)) {
      add(number, "tab in indentation: YAML allows only spaces");
    }
    if (/^(?:---|\.\.\.)\s*$/u.test(raw) && index > 0) {
      add(number, "more than one YAML document in a file: not readable here");
    }

    if (!body) {
      // Shapes the line rules cannot read are refused, not passed.
      for (const reason of unreadableShapes(line)) add(number, reason);

      const uses = /^\s*(?:-\s+)*uses:\s*(\S+)/u.exec(line);
      if (uses !== null) {
        const target = (uses[1] ?? "").replaceAll(/^["']|["']$/gu, "");
        if (!target.startsWith("./") && !SHA_PINNED.test(target)) {
          add(
            number,
            `action "${target}" is not pinned by a full 40-character commit SHA`,
          );
        }
        const owner = actionOwnerFinding(target);
        if (owner !== undefined) add(number, owner);
        if (
          target.startsWith("actions/checkout@") &&
          !checkoutKeepsNoCredentials(
            stepLines(lines, index).map(step => withoutComment(step)),
          )
        ) {
          add(
            number,
            "actions/checkout must set persist-credentials: false under its own with: (not in env, not in a comment)",
          );
        }
      }

      const emptyValue = emptyValueFinding(stripped, mask, index);
      if (emptyValue !== undefined) add(number, emptyValue);
      const runner = runsOnFinding(line);
      if (runner !== undefined) add(number, runner);

      const image = /^\s*(?:-\s+)*(?:container|image):\s*(\S.*)$/u.exec(
        line,
      )?.[1];
      if (image !== undefined) {
        const target = image.trim().replaceAll(/^["']|["']$/gu, "");
        if (!DIGEST_PINNED.test(target)) {
          add(
            number,
            `container image "${target}" is not pinned by a sha256 digest (a tag can move)`,
          );
        }
      }

      const scope = /^\s*([a-z-]+)\s*:\s*(\S.*)$/u.exec(line);
      if (
        scope !== null &&
        parentKey(stripped, mask, index) === "permissions"
      ) {
        const permission = scope[1] ?? "";
        const value = (scope[2] ?? "").trim().replaceAll(/^["']|["']$/gu, "");
        if (!["read", "write", "none"].includes(value)) {
          add(
            number,
            `permission "${permission}" must be read, write, or none (got "${value}")`,
          );
        }
        const grant = grants[permission];
        if (value === "write" && grant === undefined) {
          add(
            number,
            `"${permission}: write" is not allowed in ${path} (a write permission needs an entry with its reason in tools/workflow-policy.ts; publishing is a human step)`,
          );
        } else if (value === "write" && onPullRequest && !grant?.pullRequest) {
          add(
            number,
            `"${permission}: write" is not allowed in a workflow that runs on pull_request`,
          );
        }
      }
      if (/^\s*permissions:\s*(?!\{\}\s*$)\S/u.test(line)) {
        add(
          number,
          "permissions must be `{}` or a block of scopes, never a shorthand such as read-all or write-all",
        );
      }
      if (/write-all/u.test(line)) {
        add(number, "write-all permissions are not allowed");
      }
    }

    if (/\bpull_request_target\b/u.test(line))
      add(
        number,
        "pull_request_target runs fork code with secrets: not allowed",
      );
    if (/\bworkflow_run\b/u.test(line))
      add(number, "workflow_run chains are not allowed");
    if (/secrets:\s*inherit/u.test(line))
      add(number, "secrets: inherit is not allowed");
    if (
      /runs-on:.*self-hosted/u.test(line) ||
      /^\s*-\s*self-hosted\b/u.test(line)
    )
      add(number, "self-hosted runners are not allowed");
    for (const secret of line.matchAll(/secrets\.([A-Za-z0-9_]+)/gu)) {
      if (secret[1] !== "GITHUB_TOKEN")
        add(
          number,
          `secrets.${secret[1] ?? ""}: this repository's workflows use no secrets (specs/security.md)`,
        );
    }
    // The whole `secrets` object, or one picked by index, is a way to read every
    // secret: refused inside an expression and in an `if:` condition.
    const ifCondition = /^\s*(?:-\s+)*if:\s*(.+)$/u.exec(line)?.[1];
    const conditions = [
      ...[...line.matchAll(/\$\{\{([^}]*)\}\}/gu)].map(match => match[1] ?? ""),
      ...(ifCondition === undefined ? [] : [ifCondition]),
    ];
    if (conditions.some(c => /\bsecrets\b(?!\.[A-Za-z_])/u.test(c))) {
      add(
        number,
        "`secrets` used as an object or by index (secrets[...], toJSON(secrets)): not allowed",
      );
    }
    if (/ACTIONS_ALLOW_UNSECURE_COMMANDS|::set-env|::add-path/u.test(line))
      add(number, "unsecure workflow commands are not allowed");
  }

  for (const block of scriptBlocks(lines)) {
    for (const message of checkScript(block)) add(block.line, message);
  }
  if (!isAction) {
    findings.push(
      ...checkStructure(stripped, triggers),
      ...checkTriggers(path, stripped, triggers),
    );
  }
  return findings;
};
