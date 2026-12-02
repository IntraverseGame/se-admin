// Helpers for the places a secret hides from a line-by-line pattern scan
// (public-content.ts): invisible characters inside it, a base64 wrapper around
// it, and a line break in the middle of it. Each is bounded, so a hostile file
// cannot make the check slow.

import { normalizeForMatching } from "./confusables.ts";

/**
 * The text as a reader sees it: compatibility forms folded (full-width letters
 * become ASCII), accents and invisible format characters (zero-width spaces and
 * joiners, soft hyphens, bidirectional marks, the byte order mark) removed, and
 * lookalike letters of other scripts (Cyrillic, Greek) folded to Latin.
 * Newlines are untouched, so line numbers stay right.
 */
export const normalizeText = (text: string): string =>
  normalizeForMatching(text);

const RUN = /[A-Za-z0-9+/_-]{24,}={0,2}/gu;
const MAX_RUN = 200_000;

/** How much base64 one file may make the scanner decode. */
export type Budget = { runs: number; bytes: number };
export const newBudget = (): Budget => ({ runs: 5000, bytes: 8_000_000 });

const printable = (bytes: Uint8Array): boolean => {
  let text = 0;
  for (const byte of bytes) {
    if (
      (byte >= 0x20 && byte < 0x7f) ||
      byte === 9 ||
      byte === 10 ||
      byte === 13
    ) {
      text += 1;
    }
  }
  return text >= bytes.length * 0.9;
};

/**
 * Long base64 (or base64url) runs in a line that decode to mostly printable
 * ASCII text: what a secret wrapped in base64 looks like. A run that decodes to
 * binary (a hash, a key, an image) is not text and is skipped.
 */
export const base64Texts = (line: string, budget: Budget): string[] => {
  const texts: string[] = [];
  for (const match of line.matchAll(RUN)) {
    if (budget.runs <= 0 || budget.bytes <= 0) break;
    budget.runs -= 1;
    const run = match[0].slice(0, MAX_RUN);
    budget.bytes -= run.length;
    const bytes = Buffer.from(run, "base64");
    if (bytes.length >= 16 && printable(bytes)) {
      texts.push(bytes.toString("latin1"));
    }
  }
  return texts;
};

/** A line short enough to join with its neighbour. */
const JOINABLE = 500;

/**
 * The text of two adjacent lines joined, with and without the break turned into
 * a space, for each pair of short non-empty lines: a header or a token split
 * across a line break reads whole there.
 */
export const joinedPairs = (
  lines: readonly string[],
): { index: number; text: string }[] => {
  const pairs: { index: number; text: string }[] = [];
  for (let index = 0; index + 1 < lines.length; index += 1) {
    const a = lines[index]?.trimEnd() ?? "";
    const b = lines[index + 1]?.trimStart() ?? "";
    if (a === "" || b === "" || a.length > JOINABLE || b.length > JOINABLE) {
      continue;
    }
    pairs.push({ index, text: `${a} ${b}` }, { index, text: `${a}${b}` });
  }
  return pairs;
};
