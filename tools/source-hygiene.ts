// The checks that keep the security gates themselves from being switched off or
// walked around, as pure functions (the CLI is check-source-hygiene.ts):
//
//   1. no comment that silences a lint, style or type check (the disable and
//      inline-config comments of the linters, the ts-ignore family of the
//      compiler) unless it is listed, by file and rule, with a reason, in
//      tools/source-hygiene-allowlist.json; a comment that names no rule
//      silences all of them and is refused whatever the list says; the
//      compiler's comments can never be listed;
//   2. no triple-slash reference directive unless listed the same way;
//   3. no symbolic link under src, public or tools: a link lets a file sit in one
//      place for the architecture rules and in another for the bundler;
//   4. no ignore comment of the other tools (the formatter, the coverage
//      tools, the other linters) and no global-declaring comment, unless listed
//      the same way, by file and the name of the tool's comment;
//   5. no file, config or ignore list that would let the linters skip code
//      (tools/source-hygiene-files.ts).
//
// The text is normalised (compatibility forms folded, invisible characters
// removed) and matched without regard to case or to the spacing around the
// hyphens, so a stylistic trick does not hide a directive. Everything is read
// from the raw file, comments and strings alike: a directive named in a string
// is refused too, and the files that must name one build the word from pieces.

export type AllowEntry = {
  readonly file: string;
  readonly rule: string;
  readonly reason: string;
};

export type HygieneFinding = {
  readonly path: string;
  readonly line: number;
  readonly message: string;
};

const DIRECTIVE = new RegExp(
  `(?:(?:${["es", "ox"].join("|")})lint|stylelint)[\\s_-]*(?:disable|enable|env)(?:[\\s_-]*(?:next[\\s_-]*)?line)?`,
  "giu",
);
// An inline configuration comment: a block comment that opens with the linter
// name and a rule setting.
const INLINE_CONFIG = new RegExp(
  `/\\*\\s*(?:(?:${["es", "ox"].join("|")})lint)(?![\\w-])`,
  "giu",
);
// The other tools' comments that exclude code from a check, or declare what a
// check should assume. The words are built from pieces: this file is scanned
// too, and must not contain the words it refuses.
const word = (...parts: string[]): string => parts.join("");
const OTHER_DIRECTIVES: readonly (readonly [string, RegExp])[] = [
  [
    word("bio", "me-ignore"),
    new RegExp(`${word("bio", "me")}[\\s_-]+ignore`, "giu"),
  ],
  [
    word("de", "no-lint-ignore"),
    new RegExp(`${word("de", "no")}[\\s_-]*lint[\\s_-]+ignore`, "giu"),
  ],
  [
    word("pret", "tier-ignore"),
    new RegExp(`${word("pret", "tier")}[\\s_-]+ignore`, "giu"),
  ],
  [
    word("ox", "fmt-ignore"),
    new RegExp(`${word("ox", "fmt")}[\\s_-]+ignore`, "giu"),
  ],
  [word("v", "8 ignore"), /(?<![\w])v8[\s_-]+ignore/giu],
  [word("c", "8 ignore"), /(?<![\w])c8[\s_-]+ignore/giu],
  [
    word("ista", "nbul ignore"),
    new RegExp(`${word("ista", "nbul")}[\\s_-]+ignore`, "giu"),
  ],
  [word("global", " comment"), /\/\*+\s*(?:globals?|exported)(?![\w.-])/giu],
];
const TS_DIRECTIVE = /@\s*ts[\s_-]*(?:nocheck|ignore|expect[\s_-]*error)/giu;
const TRIPLE_SLASH = /^[ \t]*\/\/\/[ \t]*<(?:reference|amd-)/gmu;
const INVISIBLE = /[\p{Cf}\u00AD]/gu;

export const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|css)$/u;

const normalise = (text: string): string =>
  text.normalize("NFKC").replaceAll(INVISIBLE, "");

const lineOf = (text: string, index: number): number => {
  let line = 1;
  for (let at = 0; at < index; at += 1) {
    if (text.codePointAt(at) === 10) line += 1;
  }
  return line;
};

/** Is the directive at `index` inside an unterminated block comment? */
const insideBlockComment = (text: string, index: number): boolean => {
  const open = text.lastIndexOf("/*", index);
  return open !== -1 && text.lastIndexOf("*/", index) < open;
};

// The rule names a directive lists: the text up to a `--` reason, the end of
// the block comment, or the end of the line.
const rulesAfter = (text: string, end: number): string[] => {
  const block = insideBlockComment(text, end);
  let stop = block ? text.indexOf("*/", end) : text.indexOf("\n", end);
  if (stop === -1) stop = text.length;
  let rest = text.slice(end, stop);
  const reason = rest.search(/(?:^|\s)--(?:\s|$)/u);
  if (reason !== -1) rest = rest.slice(0, reason);
  return rest
    .split(/[\s,]+/u)
    .map(name => name.replaceAll(/^\*+|\*+$/gu, ""))
    .filter(name => name !== "" && !name.startsWith("//"));
};

const listed = (
  allow: readonly AllowEntry[],
  path: string,
  rule: string,
): AllowEntry | undefined =>
  allow.find(entry => entry.file === path && entry.rule === rule);

export type Usage = Set<AllowEntry>;

/** Findings for one file; `used` collects the allow-list entries that applied. */
export const checkSourceFile = (
  path: string,
  raw: string,
  allow: readonly AllowEntry[],
  used: Usage = new Set(),
): HygieneFinding[] => {
  const text = normalise(raw);
  const findings: HygieneFinding[] = [];
  const add = (index: number, message: string): void => {
    findings.push({ path, line: lineOf(text, index), message });
  };

  for (const match of text.matchAll(DIRECTIVE)) {
    const rules = rulesAfter(text, match.index + match[0].length);
    if (rules.length === 0) {
      add(
        match.index,
        `a blanket "${match[0].trim()}" silences every rule: name the rule, and list it in tools/source-hygiene-allowlist.json`,
      );
      continue;
    }
    for (const rule of rules) {
      const entry = listed(allow, path, rule);
      if (entry === undefined) {
        add(
          match.index,
          `"${match[0].trim()} ${rule}" switches a rule off: fix the code, or list ${path}:${rule} with a reason in tools/source-hygiene-allowlist.json`,
        );
      } else {
        used.add(entry);
      }
    }
  }
  for (const match of text.matchAll(INLINE_CONFIG)) {
    add(
      match.index,
      "a lint inline-configuration comment changes rules in place",
    );
  }
  for (const [name, pattern] of OTHER_DIRECTIVES) {
    for (const match of text.matchAll(pattern)) {
      const entry = listed(allow, path, name);
      if (entry === undefined) {
        add(
          match.index,
          `a "${name}" excludes code from a check: remove it, or list ${path}:${name} with a reason in tools/source-hygiene-allowlist.json`,
        );
      } else {
        used.add(entry);
      }
    }
  }
  for (const match of text.matchAll(TS_DIRECTIVE)) {
    add(
      match.index,
      `"${match[0]}" switches type checking off: fix the types (no entry can excuse it)`,
    );
  }
  for (const match of text.matchAll(TRIPLE_SLASH)) {
    const entry = listed(allow, path, "triple-slash-reference");
    if (entry === undefined) {
      add(
        match.index,
        "a triple-slash directive pulls in files nothing judged: import them, or list the file with the rule triple-slash-reference",
      );
    } else {
      used.add(entry);
    }
  }
  return findings;
};

/** An allow-list that is stale, malformed or too wide is itself a finding. */
export const checkAllowList = (
  allow: readonly AllowEntry[],
  used: ReadonlySet<AllowEntry>,
  fileExists: (path: string) => boolean,
): HygieneFinding[] => {
  const findings: HygieneFinding[] = [];
  const seen = new Set<string>();
  for (const entry of allow) {
    const key = `${entry.file}:${entry.rule}`;
    const add = (message: string): number =>
      findings.push({
        path: "tools/source-hygiene-allowlist.json",
        line: 1,
        message: `${key}: ${message}`,
      });
    if (entry.reason.trim().length < 10)
      add("give a real reason (10+ characters)");
    if (/[*?]/u.test(entry.file) || /[*?]/u.test(entry.rule)) {
      add("exact file and rule only, no wildcards");
    }
    if (entry.rule.trim() === "") add("name a rule");
    if (seen.has(key)) add("listed twice");
    seen.add(key);
    if (!fileExists(entry.file))
      add("the file does not exist: remove the entry");
    else if (!used.has(entry)) add("no directive uses this entry: remove it");
  }
  return findings;
};

export type Entry = { readonly path: string; readonly symlink: boolean };

const GUARDED_TREE = /^(?:src|public|tools)\//u;

/** Symbolic links under src, public and tools. */
export const checkSymlinks = (entries: readonly Entry[]): HygieneFinding[] =>
  entries
    .filter(entry => entry.symlink && GUARDED_TREE.test(entry.path))
    .map(entry => ({
      path: entry.path,
      line: 1,
      message:
        "a symbolic link: a file sits in one place for the architecture rules and another for the bundler; commit the file itself",
    }));
