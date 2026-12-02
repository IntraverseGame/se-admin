// The importers of pnpm-lock.yaml, read by lines (lockfile-policy.ts): the root
// package's direct dependencies, each restated exactly as package.json states
// it, so a name cannot resolve to another package.

const FILE = "pnpm-lock.yaml";

// A version as pnpm writes it after a name: a plain version, then optional peer
// suffixes (`19.3.1(react@19.3.1)`), each `(name@plain-version)` with the same
// suffixes nested inside it, and nothing else. A letter, `@`, or `:` first is a
// different name or a source (an alias, a link, a git or file reference), and
// text in a suffix that is not `name@version` is refused too.
const PLAIN = /\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?/uy;
const PEER_NAME = /\((?:@[A-Za-z0-9._~-]+\/)?[A-Za-z0-9._~-]+@/uy;
const MAX_PEER_DEPTH = 8;

const matchAt = (pattern: RegExp, text: string, at: number): number => {
  pattern.lastIndex = at;
  return pattern.test(text) ? pattern.lastIndex : -1;
};

/**
 * The end of the peer groups that start at `at`, or -1 if they are not well
 * formed.
 */
const peerGroupsEnd = (text: string, at: number, depth: number): number => {
  let position = at;
  while (text[position] === "(") {
    if (depth > MAX_PEER_DEPTH) return -1;
    const afterName = matchAt(PEER_NAME, text, position);
    if (afterName < 0) return -1;
    const afterVersion = matchAt(PLAIN, text, afterName);
    if (afterVersion < 0) return -1;
    const inner = peerGroupsEnd(text, afterVersion, depth + 1);
    if (inner < 0 || text[inner] !== ")") return -1;
    position = inner + 1;
  }
  return position;
};

/** Whether `value` is a plain version with well-formed peer suffixes only. */
export const isPlainVersion = (value: string): boolean => {
  const afterVersion = matchAt(PLAIN, value, 0);
  return (
    afterVersion >= 0 && peerGroupsEnd(value, afterVersion, 0) === value.length
  );
};

export const IMPORTER_BLOCKS: ReadonlySet<string> = new Set([
  "dependencies",
  "devDependencies",
]);
export const OTHER_IMPORTER_BLOCKS: ReadonlySet<string> = new Set([
  "configDependencies",
  "packageManagerDependencies",
]);

/** The dependencies of the root package.json, as the lockfile must restate them. */
export type LockManifest = {
  readonly dependencies?: Readonly<Record<string, string>> | undefined;
  readonly devDependencies?: Readonly<Record<string, string>> | undefined;
};

export const unquote = (value: string): string =>
  value.trim().replaceAll(/^["']|["']$/gu, "");

export type ImporterEntry = {
  readonly block: string;
  readonly name: string;
  readonly line: number;
  specifier?: string;
  version?: string;
};

export type State = {
  readonly importerEntries: ImporterEntry[];
  importerBlock: string;
  importerEntry: ImporterEntry | undefined;
  inSnapshotDependencies: boolean;
};

/**
 * The findings for one line under `importers:` (the root package's
 * dependencies).
 */
export const importerLine = (
  state: State,
  line: string,
  indent: number,
  number: number,
): string[] => {
  if (indent === 4) {
    const block = /^ {4}([A-Za-z]+):/u.exec(line)?.[1] ?? "";
    state.importerBlock = block;
    state.importerEntry = undefined;
    const known =
      block === "" ||
      IMPORTER_BLOCKS.has(block) ||
      OTHER_IMPORTER_BLOCKS.has(block);
    return known
      ? []
      : [
          `importer section "${block}" is not allowed (only dependencies and devDependencies)`,
        ];
  }
  if (indent === 6) {
    const name = /^ {6}'?([^'\s:]+)'?:\s*(?:\{\})?$/u.exec(line)?.[1];
    state.importerEntry =
      name === undefined
        ? undefined
        : { block: state.importerBlock, name, line: number };
    if (state.importerEntry !== undefined) {
      state.importerEntries.push(state.importerEntry);
    }
    return [];
  }
  const entry = state.importerEntry;
  if (indent !== 8 || entry === undefined) return [];
  const field = /^ {8}(specifier|version):\s*(.*)$/u.exec(line);
  const value = unquote(field?.[2] ?? "");
  if (field?.[1] === "specifier") entry.specifier = value;
  if (field?.[1] !== "version") return [];
  entry.version = value;
  return isPlainVersion(value)
    ? []
    : [
        `"${entry.name}" resolves to "${value}", not a plain version (an alias for another package, or a source that is not the registry)`,
      ];
};

/** The importer's direct dependencies against package.json, exactly. */
export const compareImporter = (
  entries: readonly ImporterEntry[],
  manifest: LockManifest,
): string[] => {
  const problems: string[] = [];
  const direct = entries.filter(entry => IMPORTER_BLOCKS.has(entry.block));
  for (const block of IMPORTER_BLOCKS) {
    const declared = manifest[block as keyof LockManifest] ?? {};
    const locked = direct.filter(entry => entry.block === block);
    for (const [name, version] of Object.entries(declared)) {
      const entry = locked.find(candidate => candidate.name === name);
      if (entry === undefined) {
        problems.push(
          `${FILE}: ${block} "${name}" is in package.json but not in the lockfile`,
        );
        continue;
      }
      const resolved = entry.version ?? "";
      if (entry.specifier !== version) {
        problems.push(
          `${FILE}:${String(entry.line)}: "${name}" has the specifier "${entry.specifier ?? ""}" in the lockfile and "${version}" in package.json`,
        );
      }
      if (resolved !== version && !resolved.startsWith(`${version}(`)) {
        problems.push(
          `${FILE}:${String(entry.line)}: "${name}" resolves to "${resolved}", not the package.json version "${version}" followed by nothing or peers in parentheses`,
        );
      }
    }
    for (const entry of locked) {
      if (!(entry.name in declared)) {
        problems.push(
          `${FILE}:${String(entry.line)}: ${block} "${entry.name}" is in the lockfile but not in package.json`,
        );
      }
    }
  }
  return problems;
};
