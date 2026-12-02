// Invisible, bidirectional and lookalike characters in the repository.
//
// A reviewer reads what a diff shows, and a diff shows the same pixels for
// text that behaves differently: a right-to-left override that reorders a line
// ("Trojan Source"), a zero-width character inside an identifier or an import
// path, a Cyrillic letter that looks like a Latin one, a no-break space, a tag
// character, a variation selector, a byte-order mark in the middle of a file.
// The scanner and the other hygiene checks fold these away so their patterns
// still match; none said the character was there. This check does, for every
// tracked text file and every file name:
//
// 1. Control, format, private-use, separator (every space but a plain one),
//    variation-selector and tag characters, and a few invisible letters, are
//    refused with no exception. A leading byte-order mark is refused unless
//    the file is listed exactly (tools/source-characters-allowlist.json).
// 2. Outside Markdown, any non-ASCII character is refused unless it is listed
//    by file and code point, with a reason. The list is empty: such a
//    character is written as an escape (\u2026), which a reviewer can read.
// 3. Markdown allows a fixed typographic set (dashes, arrows, the middle dot,
//    the multiplication sign, the ellipsis, box drawing, two triangles) and
//    refuses the rest, in particular Cyrillic, Greek and Armenian letters.
// 4. A file name is printable ASCII, holds nothing Windows cannot write, and
//    differs from every other name by more than case (source-characters-names.ts).
// 5. Line endings are LF. A carriage return is refused, alone or in CRLF: a bare
//    one rewinds a terminal line, so `cat` and a terminal diff show different
//    text than the file holds (.editorconfig says LF; .gitattributes enforces it
//    on checkout).
//
// A file that is not valid UTF-8 is refused too (a hidden encoding such as
// UTF-16). A name that says "binary format" does not exempt a file: a file with
// that name is checked as text when its bytes are valid UTF-8 with no NUL, which
// no real image, font, archive or module is.

import { join } from "node:path";

import { readRegularFile } from "./read-regular-file.ts";
import { portabilityProblems } from "./source-characters-names.ts";
import {
  BOM,
  CR,
  DEL,
  hex,
  inRanges,
  isHidden,
  LF,
  MARKDOWN_TYPOGRAPHY,
  SPACE,
  TAB,
} from "./source-characters-ranges.ts";

export type CharacterAllow = {
  readonly file: string;
  /** `U+2026`: the code point a non-ASCII character is allowed for. */
  readonly codepoint: string;
  readonly reason: string;
};

export type CharacterFinding = {
  readonly path: string;
  readonly line: number;
  readonly message: string;
};

export type CharacterUsage = Set<CharacterAllow>;

/**
 * Names of binary formats: skipped only when the bytes are not text (see
 * checkFileCharacters).
 */
const BINARY =
  /\.(?:png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|eot|pdf|zip|gz|wasm)$/iu;
const MARKDOWN = /\.md$/iu;

const named = (code: number): string => {
  if (code === BOM) return `${hex(code)} (a byte-order mark)`;
  if (isHidden(code)) return `${hex(code)} (an invisible or control character)`;
  return `${hex(code)} (the character ${JSON.stringify(String.fromCodePoint(code))})`;
};

/** Findings for the name of a file: printable ASCII only. */
export const checkFileName = (path: string): CharacterFinding[] => {
  const bad = [...path].filter(
    character =>
      (character.codePointAt(0) ?? 0) < SPACE ||
      (character.codePointAt(0) ?? 0) > 0x7e,
  );
  const findings: CharacterFinding[] = [];
  if (bad.length > 0) {
    const codes = [
      ...new Set(bad.map(character => hex(character.codePointAt(0) ?? 0))),
    ];
    findings.push({
      path: JSON.stringify(path),
      line: 1,
      message: `the file name holds ${codes.join(", ")}: a name is printable ASCII, so a lookalike or invisible character cannot pass for another file`,
    });
  }
  if (path !== path.trim()) {
    findings.push({
      path: JSON.stringify(path),
      line: 1,
      message: "the file name starts or ends with a space",
    });
  }
  for (const problem of portabilityProblems(path)) {
    findings.push({ path: JSON.stringify(path), line: 1, message: problem });
  }
  return findings;
};

const allowedFor = (
  allow: readonly CharacterAllow[],
  path: string,
  code: number,
): CharacterAllow | undefined =>
  allow.find(entry => entry.file === path && entry.codepoint === hex(code));

type Seen = { line: number; count: number };

/**
 * Findings for the text of one file. `used` collects the allow-list entries
 * that applied, so a stale entry can be refused.
 */
export const checkCharacters = (
  path: string,
  text: string,
  allow: readonly CharacterAllow[] = [],
  used: CharacterUsage = new Set(),
): CharacterFinding[] => {
  const markdown = MARKDOWN.test(path);
  const hidden = new Map<number, Seen>();
  const outside = new Map<number, Seen>();
  let carriage: Seen | undefined;
  let line = 1;
  let index = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    const here = line;
    if (code === LF) line += 1;
    const start = index === 0;
    index += character.length;
    if (code < DEL && code >= SPACE) continue;
    if (code === TAB || code === LF) continue;
    if (code === CR) {
      carriage = carriage ?? { line: here, count: 0 };
      carriage.count += 1;
      continue;
    }
    if (isHidden(code)) {
      const entry =
        code === BOM && start ? allowedFor(allow, path, code) : undefined;
      if (entry === undefined) {
        const seen = hidden.get(code) ?? { line: here, count: 0 };
        seen.count += 1;
        hidden.set(code, seen);
      } else {
        used.add(entry);
      }
      continue;
    }
    if (markdown && inRanges(code, MARKDOWN_TYPOGRAPHY)) continue;
    const entry = allowedFor(allow, path, code);
    if (entry === undefined) {
      const seen = outside.get(code) ?? { line: here, count: 0 };
      seen.count += 1;
      outside.set(code, seen);
    } else {
      used.add(entry);
    }
  }
  const findings: CharacterFinding[] = [];
  if (carriage !== undefined) {
    findings.push({
      path,
      line: carriage.line,
      message: `${String(carriage.count)} carriage return${carriage.count === 1 ? "" : "s"} (U+000D): files use LF line endings; a bare carriage return rewinds a terminal line so the file reads differently from what a diff or \`cat\` shows (CRLF is refused too)`,
    });
  }
  for (const [code, seen] of hidden) {
    findings.push({
      path,
      line: seen.line,
      message: `${named(code)}, ${String(seen.count)} time${seen.count === 1 ? "" : "s"}: invisible and control characters change what code does or says without showing in a diff, and no exception is possible${code === BOM ? " (a leading byte-order mark needs an exact entry in tools/source-characters-allowlist.json)" : ""}`,
    });
  }
  for (const [code, seen] of outside) {
    findings.push({
      path,
      line: seen.line,
      message: markdown
        ? `${named(code)}, ${String(seen.count)} time${seen.count === 1 ? "" : "s"}: Markdown may use only the typographic set in tools/source-characters.ts (a letter from another script can pass for a Latin one)`
        : `${named(code)}, ${String(seen.count)} time${seen.count === 1 ? "" : "s"}: write a character outside ASCII as an escape such as \\u2026 (or list the file and code point in tools/source-characters-allowlist.json with a reason)`,
    });
  }
  return findings;
};

/** The findings for the file at `root/path`, read as bytes. */
export const checkFileCharacters = (
  root: string,
  path: string,
  allow: readonly CharacterAllow[],
  used: CharacterUsage,
): CharacterFinding[] => {
  const findings = checkFileName(path);
  // One open, one fstat, one read, and a symlink is not followed: a path that is
  // not a regular file (missing, a directory, a link) holds no text of its own.
  const bytes = readRegularFile(join(root, path), { followSymlinks: false });
  if (bytes === undefined) return findings;
  // A binary name is a claim, not a fact: a file with that name whose bytes are
  // valid UTF-8 with no NUL is text, so it is checked as text. A real image,
  // font, archive or module has a NUL or bytes no UTF-8 text holds.
  const binaryName = BINARY.test(path);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
    if (binaryName && bytes.includes(0)) return findings;
  } catch {
    if (binaryName) return findings;
    return [
      ...findings,
      {
        path,
        line: 1,
        message:
          "the file is not valid UTF-8 (UTF-16 or another encoding hides text from every other check); save it as UTF-8",
      },
    ];
  }
  return [...findings, ...checkCharacters(path, text, allow, used)];
};

const CODEPOINT = /^U\+[0-9A-F]{4,6}$/u;

/** What is wrong with the code point of an allow-list entry, if anything. */
const codepointProblems = (entry: CharacterAllow): string[] => {
  if (!CODEPOINT.test(entry.codepoint)) {
    return ['write the code point as "U+XXXX" in capitals'];
  }
  const code = Number.parseInt(entry.codepoint.slice(2), 16);
  const problems: string[] = [];
  if (isHidden(code) && code !== BOM)
    problems.push("an invisible or control character cannot be listed");
  if (code < DEL) problems.push("ASCII needs no entry");
  if (MARKDOWN.test(entry.file) && inRanges(code, MARKDOWN_TYPOGRAPHY)) {
    problems.push("this typographic character is already allowed in Markdown");
  }
  return problems;
};

/** An allow-list that is stale, malformed or too wide is itself a finding. */
export const checkCharacterAllowList = (
  allow: readonly CharacterAllow[],
  used: ReadonlySet<CharacterAllow>,
  fileExists: (path: string) => boolean,
): CharacterFinding[] => {
  const findings: CharacterFinding[] = [];
  const seen = new Set<string>();
  for (const entry of allow) {
    const key = `${entry.file} ${entry.codepoint}`;
    const add = (message: string): number =>
      findings.push({
        path: "tools/source-characters-allowlist.json",
        line: 1,
        message: `${key}: ${message}`,
      });
    if (entry.reason.trim().length < 10)
      add("give a real reason (10+ characters)");
    if (/[*?]/u.test(entry.file)) add("an exact file, no wildcards");
    for (const problem of codepointProblems(entry)) add(problem);
    if (seen.has(key)) add("listed twice");
    seen.add(key);
    if (!fileExists(entry.file))
      add("the file does not exist: remove the entry");
    else if (!used.has(entry)) add("nothing uses this entry: remove it");
  }
  return findings;
};
