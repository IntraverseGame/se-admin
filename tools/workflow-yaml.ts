// Line-level reading of a GitHub Actions file, shared by the workflow rules
// (workflow-rules.ts). No YAML parser: lines, indents, and comments only.

export type WorkflowFinding = {
  readonly line: number;
  readonly message: string;
};

export const EXPRESSION = /\$\{\{[^}]*\}\}/gu;

export const indentOf = (line: string): number =>
  /^ */u.exec(line)?.[0].length ?? 0;

export type Block = { line: number; text: string };

/** The column of a line's first key, after any `- ` list markers. */
export const keyColumn = (line: string): number =>
  /^\s*(?:-\s+)*/u.exec(line)?.[0].length ?? 0;

/**
 * The text of each `run:` or `script:` value: inline, block scalar, or on
 * following lines. Raw text: a comment in a script is still part of the
 * script.
 */
export const scriptBlocks = (lines: readonly string[]): Block[] => {
  const blocks: Block[] = [];
  for (const [index, raw] of lines.entries()) {
    const match = /^(\s*(?:-\s+)*)(?:run|script):\s*(.*)$/u.exec(raw);
    if (match === null) continue;
    const value = match[2] ?? "";
    const base = keyColumn(raw);
    const inline =
      value !== "" && !/^[|>][+-]?[0-9]?[+-]?\s*(?:#.*)?$/u.test(value);
    if (inline) {
      blocks.push({ line: index + 1, text: value });
      continue;
    }
    const body: string[] = [];
    for (let next = index + 1; next < lines.length; next += 1) {
      const line = lines[next] ?? "";
      if (line.trim() !== "" && indentOf(line) <= base) break;
      body.push(line);
    }
    blocks.push({ line: index + 1, text: body.join("\n") });
  }
  return blocks;
};

export const withoutComment = (line: string): string =>
  line.replace(/(?:^|\s)#.*$/u, "");

/**
 * The lines that are the body of a block scalar (`key: |`, `key: >-`) or of a
 * `run:`/`script:` value: text, not structure.
 */
export const bodyMask = (
  lines: readonly string[],
  stripped: readonly string[],
): boolean[] => {
  const mask = lines.map(() => false);
  const mark = (start: number, base: number): void => {
    for (let next = start + 1; next < lines.length; next += 1) {
      const line = lines[next] ?? "";
      if (line.trim() !== "" && indentOf(line) <= base) break;
      mask[next] = true;
    }
  };
  for (const [index, line] of stripped.entries()) {
    if (mask[index] === true) continue;
    if (/:\s+[|>][+-]?[0-9]?[+-]?\s*$/u.test(line)) {
      mark(index, keyColumn(line));
    } else if (/^\s*(?:-\s+)*(?:run|script):\s*$/u.test(line)) {
      mark(index, keyColumn(line));
    }
  }
  return mask;
};

export const stepLines = (
  lines: readonly string[],
  usesIndex: number,
): string[] => {
  let start = usesIndex;
  while (start > 0 && !/^\s*-\s/u.test(lines[start] ?? "")) start -= 1;
  const base = indentOf(lines[start] ?? "");
  const step = [lines[start] ?? ""];
  for (let next = start + 1; next < lines.length; next += 1) {
    const line = lines[next] ?? "";
    if (line.trim() !== "" && indentOf(line) <= base) break;
    step.push(line);
  }
  return step;
};

/** One event name from a scalar, a list item, or a mapping key. */
const eventName = (text: string): string =>
  text
    .trim()
    .replace(/^-\s*/u, "")
    .replace(/\s*:.*$/u, "")
    .replaceAll(/^["']|["']$/gu, "")
    .trim();

/**
 * The names of the events a workflow runs on. Every form is read: a scalar
 * (`on: push`), a flow list (`on: [push, issue_comment]`), a block list (`-
 * issue_comment`, indented or not), and a block mapping (`push:`). A child the
 * reader cannot name keeps its raw text as the name, which is on no allow-list,
 * so the trigger check refuses it.
 */
export const triggersOf = (
  stripped: readonly string[],
): string[] | undefined => {
  const at = stripped.findIndex(line => line.startsWith("on:"));
  if (at < 0) return undefined;
  const value = (stripped[at] ?? "").replace(/^on:\s*/u, "").trim();
  if (value !== "") {
    if (/^[[{]/u.test(value)) {
      const inner = value.replace(/^[[{]/u, "").replace(/[\]}]\s*$/u, "");
      return inner
        .split(",")
        .map(item => eventName(item))
        .filter(name => name !== "");
    }
    return [eventName(value)];
  }
  const names: string[] = [];
  let childIndent = -1;
  for (let index = at + 1; index < stripped.length; index += 1) {
    const line = stripped[index] ?? "";
    if (line.trim() === "") continue;
    const indent = indentOf(line);
    const item = /^\s*-\s/u.test(line);
    // A list may sit at the key's own indent (`on:` then `- push` at column 0).
    if (indent === 0 && !item) break;
    if (childIndent < 0) childIndent = indent;
    if (indent === childIndent) {
      const name = eventName(line);
      names.push(name === "" ? line.trim() : name);
    }
  }
  return names;
};
