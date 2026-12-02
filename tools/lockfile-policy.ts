// The lockfile check (ADR-001, specs/security): `pnpm install --frozen-lockfile`
// trusts pnpm-lock.yaml, so the lockfile itself is checked. Every package comes
// from the registry with an integrity hash; nothing resolves to a tarball URL,
// a git repository, a directory, or a link; and the file holds only the
// sections pnpm writes for a single package. A name is never an alias for
// another package: an importer's version must be the version package.json
// states, and every dependency a snapshot lists must be a version, not
// `other-name@1.2.3`. Read by lines, like the workflow lint: a shape not
// understood is a finding.

import {
  type LockManifest,
  isPlainVersion,
  type State,
  compareImporter,
  importerLine,
  unquote,
} from "./lockfile-importers.ts";

export type { LockManifest };

const FILE = "pnpm-lock.yaml";
const TOP_LEVEL: ReadonlySet<string> = new Set([
  "lockfileVersion",
  "settings",
  "importers",
  "packages",
  "snapshots",
]);
const SETTINGS: ReadonlySet<string> = new Set([
  "autoInstallPeers",
  "excludeLinksFromLockfile",
]);
const INTEGRITY =
  /^\s+resolution: \{integrity: sha(?:256|384|512)-[A-Za-z0-9+/]+={0,2}\}$/u;
// A value that names where a package comes from, instead of a version.
const SOURCE_VALUE =
  /:\s+['"]?(?:npm|file|link|portal|workspace|git|git\+[a-z]+|github|gitlab|bitbucket|https?|ssh|tarball):/iu;
const SOURCE_KEY = /^\s+(?:tarball|directory|repo|commit|path|type):/u;
// The flow collections pnpm writes, and nothing else: a `{` or `[` in any other
// shape (`dependencies: {react: evil@1.0.0}`) would carry a dependency the
// line-by-line block checks never read.
const ENGINE = "[a-z]+: [A-Za-z0-9.^~<>=| *'-]+";
const FLOW_SHAPES: ReadonlyMap<string, readonly RegExp[]> = new Map([
  [
    "packages",
    [
      /^ {4}(?:cpu|os|libc): \[[a-z0-9_]+(?:, [a-z0-9_]+)*\]$/u,
      new RegExp(`^ {4}engines: \\{${ENGINE}(?:, ${ENGINE})*\\}$`, "u"),
    ],
  ],
  ["snapshots", [/^ {2}'?[^'\s:]+'?: \{\}$/u]],
  ["importers", [/^ {2,6}'?[^'\s:]+'?: \{\}$/u]],
]);

/** The finding for a flow collection that is not one of the shapes pnpm writes. */
const flowLine = (section: string, line: string): string | undefined => {
  if (!/[{[]/u.test(line)) return undefined;
  // A package's `resolution` is judged, exactly, by the integrity check below.
  if (section === "packages" && /^\s+resolution:/u.test(line)) return undefined;
  return FLOW_SHAPES.get(section)?.some(shape => shape.test(line)) === true
    ? undefined
    : "a `{` or `[` collection that is not a shape pnpm writes (only `resolution: {integrity: ...}`, `cpu`, `os`, `libc`, `engines`, and an empty `{}`); a dependency written this way is never read";
};
// A package key (`name@1.2.3` or `'@scope/name@1.2.3(peers)'`), in `packages`
// and `snapshots`: the part after the last `@` outside the name is a version.
const PACKAGE_KEY = /^ {2}'?((?:@[^@/'\s]+\/)?[^@/'\s]+)@(\S+?)'?:(?:\s.*)?$/u;
/**
 * The finding for a key in `packages` or `snapshots`: `name@version`, a plain
 * version.
 */
const packageLine = (line: string, indent: number): string | undefined => {
  if (indent !== 2) return undefined;
  const key = PACKAGE_KEY.exec(line);
  if (key === null) return "a package key that is not `name@version`";
  if (isPlainVersion(key[2] ?? "")) return undefined;
  return `package "${key[1] ?? ""}" is keyed by "${key[2] ?? ""}", not a plain version`;
};

/**
 * The finding for a dependency a snapshot lists: a plain version, never another
 * name.
 */
const snapshotLine = (
  state: State,
  line: string,
  indent: number,
): string | undefined => {
  if (indent === 4) {
    state.inSnapshotDependencies =
      /^ {4}(?:dependencies|optionalDependencies):\s*$/u.test(line);
    return undefined;
  }
  if (indent !== 6 || !state.inSnapshotDependencies) return undefined;
  const dep = /^ {6}'?([^'\s:]+)'?:\s+(\S.*)$/u.exec(line);
  const value = unquote(dep?.[2] ?? "");
  return dep !== null && isPlainVersion(value)
    ? undefined
    : `a dependency "${dep?.[1] ?? line.trim()}" that is "${value}", not a plain version (an alias for another package is not allowed)`;
};

/**
 * The findings for the text of pnpm-lock.yaml. With the root manifest, every
 * importer dependency must restate package.json exactly (the specifier and the
 * resolved version), so a name cannot resolve to another package.
 */
export const checkLockfile = (
  text: string,
  manifest?: LockManifest,
): string[] => {
  const problems: string[] = [];
  const add = (line: number, message: string): number =>
    problems.push(`${FILE}:${String(line)}: ${message}`);
  const lines = text.replaceAll("\r", "").split("\n");
  let section = "";
  let documents = 1;
  let hasContent = false;
  let entryAt = 0;
  let entryHasResolution = true;
  const state: State = {
    importerEntries: [],
    importerBlock: "",
    importerEntry: undefined,
    inSnapshotDependencies: false,
  };
  const closeEntry = (): void => {
    if (section === "packages" && !entryHasResolution) {
      add(entryAt, "a package with no resolution (so no integrity hash)");
    }
    entryHasResolution = true;
  };
  for (const [index, line] of lines.entries()) {
    const number = index + 1;
    if (line === "---") {
      closeEntry();
      if (hasContent) documents += 1;
      section = "";
      if (documents > 2) add(number, "more than two YAML documents");
      continue;
    }
    if (line.trim() === "") {
      closeEntry();
      continue;
    }
    hasContent = true;
    if (line.includes("://")) {
      add(
        number,
        "a URL (a package comes from the registry, never from an address)",
      );
    }
    if (SOURCE_VALUE.test(line) || SOURCE_KEY.test(line)) {
      add(
        number,
        "a package source that is not the registry (tarball, git, directory, link, alias, or workspace)",
      );
    }
    if (/^\S/u.test(line)) {
      closeEntry();
      const key = /^([A-Za-z][A-Za-z0-9]*):/u.exec(line)?.[1];
      if (key === undefined || !TOP_LEVEL.has(key)) {
        add(
          number,
          `top-level key "${key ?? line.slice(0, 20)}" is not one pnpm writes for this repository (overrides, patches and hooks are not allowed)`,
        );
      }
      section = key ?? "";
      continue;
    }
    const indent = /^ */u.exec(line)?.[0].length ?? 0;
    const flow = flowLine(section, line);
    if (flow !== undefined) add(number, flow);
    if (section === "importers") {
      for (const message of importerLine(state, line, indent, number)) {
        add(number, message);
      }
    }
    if (section === "packages" || section === "snapshots") {
      if (indent === 2) state.inSnapshotDependencies = false;
      const message = packageLine(line, indent);
      if (message !== undefined) add(number, message);
    }
    if (section === "snapshots") {
      const message = snapshotLine(state, line, indent);
      if (message !== undefined) add(number, message);
    }
    if (section === "settings" && indent === 2) {
      const key = /^\s+([A-Za-z]+):/u.exec(line)?.[1] ?? "";
      if (!SETTINGS.has(key))
        add(number, `lockfile setting "${key}" is not allowed`);
    }
    if (section === "importers" && indent === 2 && line !== "  .:") {
      add(number, "an importer other than the root package");
    }
    if (section === "packages" && indent === 2) {
      closeEntry();
      entryAt = number;
      entryHasResolution = false;
    }
    if (section === "packages" && /^\s+resolution:/u.test(line)) {
      entryHasResolution = true;
      if (!INTEGRITY.test(line)) {
        add(
          number,
          "a resolution that is not exactly `{integrity: sha...}` (a tarball URL, a git source, or a missing hash)",
        );
      }
    }
  }
  closeEntry();
  if (!lines.some(line => line.startsWith("lockfileVersion:"))) {
    add(1, "no lockfileVersion: not a pnpm lockfile");
  }
  if (manifest !== undefined) {
    problems.push(...compareImporter(state.importerEntries, manifest));
  }
  return problems;
};
