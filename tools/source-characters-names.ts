// File names that do not survive every checkout. A name that is printable ASCII
// (source-characters.ts) can still mean different files on different machines:
// two paths that differ only in case are one file on macOS and Windows, a name
// with a colon or a trailing dot cannot be written on Windows, and a reserved
// device name ("con", "nul") opens a device. A reviewer's tree and CI's tree
// must be the same tree, so these are refused at the source.

export type NameFinding = { readonly path: string; readonly message: string };

/**
 * Characters a Windows file name cannot hold (control characters are refused
 * elsewhere).
 */
const ILLEGAL = /[\\:*?"<>|]/u;
/** Names that open a device on Windows, with or without an extension. */
const RESERVED = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/iu;

/**
 * One spelling for every path that a case-insensitive file system treats as the
 * same.
 */
export const foldCase = (path: string): string =>
  path.normalize("NFKC").toUpperCase().toLowerCase();

/** What is wrong with the portability of one path, if anything. */
export const portabilityProblems = (path: string): string[] => {
  const problems: string[] = [];
  for (const component of path.split("/")) {
    const bad = ILLEGAL.exec(component)?.[0];
    if (bad !== undefined) {
      problems.push(
        `"${component}" holds ${JSON.stringify(bad)}, which Windows cannot write in a file name`,
      );
    }
    if (/[ .]$/u.test(component)) {
      problems.push(
        `"${component}" ends with a dot or a space, which Windows drops`,
      );
    }
    if (RESERVED.test(component.split(".")[0] ?? "")) {
      problems.push(`"${component}" is a reserved device name on Windows`);
    }
  }
  return problems;
};

/**
 * Paths, and the folders on the way to them, that differ only in case or
 * Unicode form. Each group is reported once, naming every spelling.
 */
export const checkNameCollisions = (
  paths: readonly string[],
): NameFinding[] => {
  const spellings = new Map<string, Set<string>>();
  for (const path of paths) {
    const parts = path.split("/");
    for (let end = 1; end <= parts.length; end += 1) {
      const prefix = parts.slice(0, end).join("/");
      const key = foldCase(prefix);
      const set = spellings.get(key) ?? new Set<string>();
      set.add(prefix);
      spellings.set(key, set);
    }
  }
  const findings: NameFinding[] = [];
  for (const set of spellings.values()) {
    if (set.size < 2) continue;
    const names = [...set].toSorted();
    findings.push({
      path: JSON.stringify(names[0] ?? ""),
      message: `${names.map(name => JSON.stringify(name)).join(" and ")} differ only in case or Unicode form: they are one file on macOS and Windows, so a checkout there and CI would hold different trees`,
    });
  }
  return findings;
};
