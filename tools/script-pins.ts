// The gate scripts are pinned to their exact text. tools/script-allowlist.ts
// judges the shape of a command; it cannot tell `oxlint -c .oxlintrc.json src`
// from `oxlint -c tools/lenient.json src`, both shaped alike. So the command
// of every `scripts` entry and every wireit task, and the `dependencies` of the
// wireit tasks that chain gates, is written out in tools/pinned-commands.json
// with the reason it exists. A flag edited, a gate dropped from a chain, or a
// new script that is not in the file is a finding: the change is a reviewed edit
// of that file, next to its reason, and the tests of the gate it touches.

export type Pin =
  | { readonly command: string; readonly reason: string }
  | { readonly dependencies: readonly string[]; readonly reason: string };
export type Pins = Readonly<Record<string, Pin>>;

type Manifest = {
  readonly scripts?: Record<string, unknown> | undefined;
  readonly wireit?: Record<string, unknown> | undefined;
};

const MIN_REASON = 12;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The `label -> command | dependencies` of one package.json, as it stands. */
const current = (json: Manifest): Map<string, unknown> => {
  const found = new Map<string, unknown>();
  for (const [name, value] of Object.entries(json.scripts ?? {})) {
    found.set(`script:${name}`, value);
  }
  for (const [name, task] of Object.entries(json.wireit ?? {})) {
    if (!isRecord(task)) continue;
    if ("command" in task) found.set(`wireit:${name}`, task["command"]);
    if ("dependencies" in task) found.set(`deps:${name}`, task["dependencies"]);
  }
  return found;
};

/** The findings for the pins themselves: each has text to compare and a reason. */
const pinShape = (label: string, pin: unknown): string | undefined => {
  if (!isRecord(pin)) return `${label} is not an object`;
  const reason = pin["reason"];
  if (typeof reason !== "string" || reason.trim().length < MIN_REASON) {
    return `${label} has no reason (a pin says why the command exists)`;
  }
  const isDeps = label.startsWith("deps:");
  const value = pin[isDeps ? "dependencies" : "command"];
  const valid = isDeps
    ? Array.isArray(value) && value.every(item => typeof item === "string")
    : typeof value === "string" && value !== "";
  return valid
    ? undefined
    : `${label} has no ${isDeps ? "dependencies list" : "command"}`;
};

/** The findings for one package.json against the pinned commands. */
export const checkPinnedCommands = (
  prefix: string,
  json: Manifest,
  pins: unknown,
): string[] => {
  if (!isRecord(pins))
    return [`${prefix}: tools/pinned-commands.json is not an object`];
  const problems: string[] = [];
  for (const [label, pin] of Object.entries(pins)) {
    const bad = pinShape(label, pin);
    if (bad !== undefined) problems.push(`tools/pinned-commands.json: ${bad}`);
  }
  const found = current(json);
  for (const [label, value] of found) {
    const pin = pins[label];
    if (!isRecord(pin)) {
      problems.push(
        `${prefix}: ${label} is not pinned: a script, a command or a task chain is a reviewed addition to tools/pinned-commands.json, with its reason`,
      );
      continue;
    }
    const expected = label.startsWith("deps:")
      ? pin["dependencies"]
      : pin["command"];
    if (JSON.stringify(value) !== JSON.stringify(expected)) {
      problems.push(
        `${prefix}: ${label} differs from its pin (${JSON.stringify(expected)}): changing it is a reviewed edit of tools/pinned-commands.json`,
      );
    }
  }
  for (const label of Object.keys(pins)) {
    if (!found.has(label)) {
      problems.push(
        `tools/pinned-commands.json: ${label} is pinned but not in ${prefix} (a stale pin hides a removed gate)`,
      );
    }
  }
  return problems;
};
