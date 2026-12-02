// The structure rules of a workflow file: the shapes the line rules cannot read,
// the top level, and each job (workflow-rules.ts). Closed by default: what is
// not readable is a finding.

import { EXPRESSION, type WorkflowFinding, indentOf } from "./workflow-yaml.ts";

/** The reasons a (non-script) line is a shape the rules cannot read. */
export const unreadableShapes = (line: string): string[] => {
  const flat = line.replaceAll(EXPRESSION, "EXPR");
  const reasons: string[] = [];
  if (/\{/u.test(flat) && !/^\s*permissions:\s*\{\}\s*$/u.test(flat)) {
    reasons.push(
      "flow-style mapping: write it in block style (the linter cannot read it)",
    );
  }
  if (/^\s*on:\s*[[{]/u.test(line) || /^\s*-?\s*uses:\s*[[{]/u.test(line)) {
    reasons.push(
      "write `on:` and `uses:` in block style (the linter cannot read the flow form)",
    );
  }
  if (/^\s*(?:-\s+)*["'][^"']*["']\s*:/u.test(line)) {
    reasons.push(
      "quoted key: write keys bare (the linter cannot read a quoted key)",
    );
  }
  if (/^\s*(?:-\s+)*[A-Za-z0-9_.-]+\s+:(?:\s|$)/u.test(flat)) {
    reasons.push(
      "space before a colon: write `key: value` (the linter cannot read the other form)",
    );
  }
  if (
    /^\s*<<\s*:/u.test(flat) ||
    /(?::\s+|^\s*-\s+)[&*][A-Za-z0-9_-]/u.test(flat)
  ) {
    reasons.push(
      "anchor, alias or merge key: repeat the lines instead (the linter cannot read them)",
    );
  }
  if (/^\s*-\s*$/u.test(line)) {
    reasons.push(
      "a list item must start on the line of its dash (the linter cannot read a dash alone)",
    );
  }
  if (/\$\{\{(?![^}]*\}\})/u.test(line)) {
    reasons.push(
      "an expression must open and close on one line (the linter reads lines)",
    );
  }
  return reasons;
};

type Job = { readonly start: number; readonly end: number };

/** The jobs under `jobs:`, or findings when their layout cannot be read. */
const readJobs = (
  stripped: readonly string[],
  jobsAt: number,
  add: (line: number, message: string) => number,
): { jobs: Job[]; jobIndent: number } => {
  let jobIndent = -1;
  const starts: number[] = [];
  for (let index = jobsAt + 1; index < stripped.length; index += 1) {
    const line = stripped[index] ?? "";
    if (line.trim() === "") continue;
    if (jobIndent < 0) jobIndent = indentOf(line);
    if (jobIndent === 0) {
      add(index + 1, "`jobs:` holds no jobs");
      break;
    }
    const indent = indentOf(line);
    if (indent === 0) break;
    if (indent < jobIndent) {
      add(
        index + 1,
        "indentation below the job names: the linter cannot read the jobs",
      );
      break;
    }
    if (indent !== jobIndent) continue;
    if (/^\s*[A-Za-z0-9_-]+:\s*$/u.test(line)) starts.push(index);
    else {
      add(
        index + 1,
        "a job name must stand alone on its line as `name:` (the linter cannot read another form)",
      );
    }
  }
  const jobs = starts.map((start, position) => {
    const next = starts[position + 1] ?? stripped.length;
    // The last job ends where the next top-level key starts.
    const topLevel = stripped.findIndex(
      (line, index) =>
        index > start &&
        index < next &&
        line.trim() !== "" &&
        indentOf(line) === 0,
    );
    return { start, end: topLevel < 0 ? next : topLevel };
  });
  return { jobs, jobIndent };
};

const checkJob = (
  stripped: readonly string[],
  job: Job,
  jobIndent: number,
  add: (line: number, message: string) => number,
): void => {
  const body = stripped.slice(job.start + 1, job.end);
  const first = body.find(line => line.trim() !== "");
  const bodyIndent = first === undefined ? -1 : indentOf(first);
  const name = (stripped[job.start] ?? "").trim().replace(/:$/u, "");
  const own = (key: string): boolean =>
    bodyIndent > jobIndent &&
    body.some(
      line =>
        indentOf(line) === bodyIndent &&
        new RegExp(`^\\s*${key}:`, "u").test(line),
    );
  if (!own("permissions"))
    add(job.start + 1, `job "${name}" needs its own permissions: block`);
  if (!own("timeout-minutes"))
    add(job.start + 1, `job "${name}" needs timeout-minutes`);
  if (!own("uses") && !own("runs-on"))
    add(job.start + 1, `job "${name}" needs runs-on`);
};

/** The top level and the jobs of a workflow file (not of a composite action). */
export const checkStructure = (
  stripped: readonly string[],
  triggers: readonly string[] | undefined,
): WorkflowFinding[] => {
  const findings: WorkflowFinding[] = [];
  const add = (line: number, message: string): number =>
    findings.push({ line, message });
  if (triggers === undefined) {
    add(1, "no `on:` key: the linter cannot tell what runs this workflow");
  }
  for (const key of ["permissions", "jobs", "on"]) {
    const count = stripped.filter(line => line.startsWith(`${key}:`)).length;
    if (count > 1) add(1, `\`${key}:\` is written more than once`);
  }
  // The top level must be exactly `permissions: {}`: a block here would grant
  // every job a token before it asks for one.
  const topLevel = stripped.findIndex(line => line.startsWith("permissions:"));
  if (
    topLevel < 0 ||
    !/^permissions:\s*\{\}\s*$/u.test(stripped[topLevel] ?? "")
  ) {
    add(
      topLevel < 0 ? 1 : topLevel + 1,
      "the top level must be exactly `permissions: {}` (no token unless a job asks)",
    );
  }
  const jobsAt = stripped.findIndex(line => /^jobs:\s*$/u.test(line));
  if (jobsAt < 0) {
    add(1, "no `jobs:` block on its own line: the linter cannot read the jobs");
    return findings;
  }
  const { jobs, jobIndent } = readJobs(stripped, jobsAt, add);
  for (const job of jobs) checkJob(stripped, job, jobIndent, add);
  return findings;
};
