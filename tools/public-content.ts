import { leetVariants } from "./confusables.ts";
import {
  BINARY_EXTENSION,
  TEXT_EXTENSION,
  decodeUtf16,
  hasNul,
} from "./public-content-encoding.ts";
import {
  base64Texts,
  joinedPairs,
  newBudget,
  normalizeText,
} from "./public-content-hidden.ts";
import { MAX_FILE_BYTES, pathRules } from "./public-content-path-rules.ts";
import {
  type ContentRule,
  NEVER_ALLOWED,
  contentRules,
} from "./public-content-rules.ts";

export type Finding = {
  readonly path: string;
  /** 0 when the finding is about the file, not a line. */
  readonly line: number;
  readonly rule: string;
  readonly description: string;
};

export type AllowEntry = {
  readonly rule: string;
  /** An exact path, or a prefix ending in `/`. */
  readonly path: string;
  readonly reason: string;
};

const INLINE_MARKER = /public-content:\s*allow\s+([a-z0-9-]+)\s+--\s+\S/u;
// A regular expression is never run on more than this many characters at once,
// so a pathological line cannot stall the check; longer lines are scanned in
// overlapping windows, so nothing is skipped.
const WINDOW = 20_000;
const OVERLAP = 512;

/** A rule that may be excused: not one of the credential shapes (NEVER_ALLOWED). */
const allowed = (
  allowlist: readonly AllowEntry[],
  path: string,
  rule: string,
): boolean =>
  !NEVER_ALLOWED.has(rule) &&
  allowlist.some(
    entry =>
      entry.rule === rule &&
      (entry.path === path ||
        (entry.path.endsWith("/") && path.startsWith(entry.path))),
  );

const windows = (line: string): string[] => {
  if (line.length <= WINDOW) return [line];
  const parts: string[] = [];
  for (let start = 0; start < line.length; start += WINDOW - OVERLAP) {
    parts.push(line.slice(start, start + WINDOW));
  }
  return parts;
};

/** The rules that are credential shapes and can run on joined or decoded text. */
const CREDENTIAL_SHAPES: readonly ContentRule[] = contentRules.filter(rule =>
  NEVER_ALLOWED.has(rule.id),
);

const matches = (rule: ContentRule, text: string): boolean =>
  windows(text).some(window => {
    const match = window.match(rule.pattern);
    return match !== null && rule.ignore?.(match) !== true;
  });

/** The rule-by-rule, line-by-line scan of text that is already normalized. */
const scanLines = (
  path: string,
  text: string,
  allowlist: readonly AllowEntry[],
  only?: ReadonlySet<string>,
): Finding[] => {
  const findings: Finding[] = [];
  const lines = text.split("\n");
  for (const rule of contentRules) {
    if (only !== undefined && !only.has(rule.id)) continue;
    if (allowed(allowlist, path, rule.id)) continue;
    for (const [index, line] of lines.entries()) {
      if (!matches(rule, line)) continue;
      if (!NEVER_ALLOWED.has(rule.id)) {
        const previous = lines[index - 1] ?? "";
        const marker = INLINE_MARKER.exec(line) ?? INLINE_MARKER.exec(previous);
        if (marker?.[1] === rule.id) continue;
      }
      findings.push({
        path,
        line: index + 1,
        rule: rule.id,
        description: rule.description,
      });
    }
  }
  return findings;
};

/**
 * Credential shapes that a plain scan of the lines does not see: wrapped in
 * base64 (twice at most), or split across a line break. Never excusable, like
 * the shapes themselves.
 */
const scanHidden = (path: string, lines: readonly string[]): Finding[] => {
  const findings: Finding[] = [];
  const budget = newBudget();
  const decode = (text: string, depth: number, line: number): void => {
    for (const decoded of base64Texts(text, budget)) {
      const normal = normalizeText(decoded);
      for (const rule of CREDENTIAL_SHAPES) {
        if (normal.split("\n").some(part => matches(rule, part))) {
          findings.push({
            path,
            line,
            rule: rule.id,
            description: `${rule.description} (hidden in base64)`,
          });
        }
      }
      if (depth < 2) decode(normal, depth + 1, line);
    }
  };
  for (const [index, line] of lines.entries()) decode(line, 1, index + 1);
  for (const { index, text } of joinedPairs(lines)) {
    for (const rule of CREDENTIAL_SHAPES) {
      if (rule.heuristic === true) continue;
      if (
        matches(rule, text) &&
        !matches(rule, lines[index] ?? "") &&
        !matches(rule, lines[index + 1] ?? "")
      ) {
        findings.push({
          path,
          line: index + 1,
          rule: rule.id,
          description: `${rule.description} (split across a line break)`,
        });
      }
    }
  }
  return findings;
};

const ATTRIBUTION_RULE = "ai-attribution";
const ATTRIBUTION_ONLY: ReadonlySet<string> = new Set([ATTRIBUTION_RULE]);

/**
 * Scans the text of one file. The text is normalized first (compatibility forms
 * folded, invisible characters removed), and the unmodified text is scanned
 * too. A line may carry `public-content: allow <rule> -- <reason>`, except for
 * a rule in NEVER_ALLOWED. `only` limits the rules run (and skips the hidden
 * scans, which are for text, not for binary content).
 */
export const scanText = (
  path: string,
  text: string,
  allowlist: readonly AllowEntry[] = [],
  only?: ReadonlySet<string>,
): Finding[] => {
  const normal = normalizeText(text);
  const found = scanLines(path, normal, allowlist, only);
  if (normal !== text) found.push(...scanLines(path, text, allowlist, only));
  // A tool named with digits or symbols (`Cod3x`, `C1aude`): only the
  // attribution rule reads this, since the same fold would break a key.
  if (only === undefined || only.has(ATTRIBUTION_RULE)) {
    for (const variant of leetVariants(normal)) {
      for (const finding of scanLines(
        path,
        variant,
        allowlist,
        ATTRIBUTION_ONLY,
      )) {
        found.push({
          ...finding,
          description: `${finding.description} (spelled with digits or symbols)`,
        });
      }
    }
  }
  if (only === undefined) found.push(...scanHidden(path, normal.split("\n")));
  const seen = new Set<string>();
  return found.filter(finding => {
    const key = `${finding.rule}:${String(finding.line)}:${finding.description}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** Scans a path (and, when given, its size) against the file rules. */
export const scanPath = (
  path: string,
  size: number | undefined,
  allowlist: readonly AllowEntry[] = [],
): Finding[] => {
  const findings: Finding[] = [];
  for (const rule of pathRules) {
    if (rule.ignore?.(path) === true || allowed(allowlist, path, rule.id)) {
      continue;
    }
    if (rule.pattern.test(path)) {
      findings.push({
        path,
        line: 0,
        rule: rule.id,
        description: rule.description,
      });
    }
  }
  if (
    size !== undefined &&
    size > MAX_FILE_BYTES &&
    !allowed(allowlist, path, "large-file")
  ) {
    findings.push({
      path,
      line: 0,
      rule: "large-file",
      description: `a file over ${String(MAX_FILE_BYTES)} bytes (a dump hides in a large file)`,
    });
  }
  return findings;
};

/**
 * The ids of the rules that are credential shapes: all that run on a binary
 * file.
 */
const CREDENTIAL_RULES: ReadonlySet<string> = new Set(
  contentRules
    .filter(rule => NEVER_ALLOWED.has(rule.id) && rule.heuristic !== true)
    .map(rule => rule.id),
);

/**
 * Scans one file. A file with a NUL byte is never skipped: UTF-16 text (with or
 * without a byte order mark) is decoded and scanned in full; any other binary
 * content is scanned for credential shapes as Latin-1 text; and a NUL in a file
 * that is not of a known binary type is itself a finding, since it is how a
 * secret is hidden from a scanner.
 */
export const scanFile = (
  path: string,
  bytes: Uint8Array,
  allowlist: readonly AllowEntry[] = [],
): Finding[] => {
  const findings = scanPath(path, bytes.byteLength, allowlist);
  if (!hasNul(bytes)) {
    return [
      ...findings,
      ...scanText(path, new TextDecoder().decode(bytes), allowlist),
    ];
  }
  const utf16 = decodeUtf16(bytes);
  const notBinary = TEXT_EXTENSION.test(path) || !BINARY_EXTENSION.test(path);
  if (utf16 !== undefined) {
    // A BOM-less UTF-16 file is hidden by design; with a BOM it is ordinary
    // text from a Windows tool, scanned in full and not itself a finding.
    const bom = bytes[0] === 0xff || bytes[0] === 0xfe;
    if (!bom && notBinary && !allowed(allowlist, path, "text-file-with-nul")) {
      findings.push({
        path,
        line: 0,
        rule: "text-file-with-nul",
        description:
          "a text file with a NUL byte (it hides content from scanners)",
      });
    }
    return [...findings, ...scanText(path, utf16, allowlist)];
  }
  if (notBinary && !allowed(allowlist, path, "text-file-with-nul")) {
    findings.push({
      path,
      line: 0,
      rule: "text-file-with-nul",
      description:
        "a text file with a NUL byte (it hides content from scanners)",
    });
  }
  return [
    ...findings,
    ...scanText(
      path,
      new TextDecoder("latin1").decode(bytes).replaceAll("\0", "\n"),
      allowlist,
      CREDENTIAL_RULES,
    ),
  ];
};
