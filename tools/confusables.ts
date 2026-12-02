// Letters of other scripts that a reader takes for a Latin letter. A name or a
// phrase spelled with one ("Cl" + a Cyrillic "a" + "ude") reads the same and
// matches no pattern written in ASCII, so the text is folded before the
// attribution and credential patterns see it. Only lookalikes of letters are
// listed (not every confusable), written as code points so this file stays
// ASCII. Folding is one character for one character: offsets and line numbers
// stay right. Accents are removed first (NFKD, then the combining marks), so
// an accented letter ("Cl" + a with an acute accent + "ude") folds too.

const PAIRS: readonly (readonly [string, string])[] = [
  // Cyrillic, lower case.
  ["\u0430", "a"],
  ["\u0441", "c"],
  ["\u0435", "e"],
  ["\u043E", "o"],
  ["\u0440", "p"],
  ["\u0445", "x"],
  ["\u0443", "y"],
  ["\u0456", "i"],
  ["\u0458", "j"],
  ["\u0455", "s"],
  ["\u0501", "d"],
  ["\u04BB", "h"],
  ["\u051B", "q"],
  ["\u051D", "w"],
  ["\u04CF", "l"],
  ["\u043A", "k"],
  // Cyrillic, upper case.
  ["\u0410", "A"],
  ["\u0412", "B"],
  ["\u0421", "C"],
  ["\u0415", "E"],
  ["\u041D", "H"],
  ["\u0406", "I"],
  ["\u0408", "J"],
  ["\u041A", "K"],
  ["\u041C", "M"],
  ["\u041E", "O"],
  ["\u0420", "P"],
  ["\u0405", "S"],
  ["\u0422", "T"],
  ["\u0425", "X"],
  ["\u0423", "Y"],
  // Greek, lower case.
  ["\u03B1", "a"],
  ["\u03B2", "b"],
  ["\u03B9", "i"],
  ["\u03BA", "k"],
  ["\u03BD", "v"],
  ["\u03BF", "o"],
  ["\u03C1", "p"],
  ["\u03C4", "t"],
  ["\u03C5", "u"],
  ["\u03C7", "x"],
  // Greek, upper case.
  ["\u0391", "A"],
  ["\u0392", "B"],
  ["\u0395", "E"],
  ["\u0396", "Z"],
  ["\u0397", "H"],
  ["\u0399", "I"],
  ["\u039A", "K"],
  ["\u039C", "M"],
  ["\u039D", "N"],
  ["\u039F", "O"],
  ["\u03A1", "P"],
  ["\u03A4", "T"],
  ["\u03A5", "Y"],
  ["\u03A7", "X"],
  // Latin letters that are not ASCII (dotless i, script a and g, small capitals).
  ["\u0131", "i"],
  ["\u0251", "a"],
  ["\u0261", "g"],
  ["\u026A", "i"],
  ["\u1D00", "a"],
  ["\u1D04", "c"],
  ["\u1D07", "e"],
  ["\u1D0F", "o"],
  ["\u1D1C", "u"],
  ["\u1D20", "v"],
  ["\u1D21", "w"],
  ["\u1D22", "z"],
  ["\u029F", "l"],
  ["\u0274", "n"],
  ["\u0280", "r"],
  // Greek letters that stand for a Latin one in a name.
  ["\u03B3", "y"],
  ["\u03B5", "e"],
  ["\u03B7", "n"],
  ["\u03BC", "u"],
  ["\u03C3", "o"],
  ["\u03C9", "w"],
  // Cyrillic and Armenian letters of the same shape.
  ["\u0461", "w"],
  ["\u050D", "g"],
  ["\u057D", "u"],
  ["\u0585", "o"],
  ["\u0578", "n"],
  ["\u0581", "g"],
  // Latin letters crossed or barred, and more small capitals.
  ["\u00F8", "o"],
  ["\u00D8", "O"],
  ["\u0111", "d"],
  ["\u0127", "h"],
  ["\u0142", "l"],
  ["\u0141", "L"],
  ["\u0167", "t"],
  ["\u0299", "b"],
  ["\u0262", "g"],
  ["\u029C", "h"],
  ["\u028F", "y"],
  ["\u1D05", "d"],
  ["\u1D0A", "j"],
  ["\u1D0B", "k"],
  ["\u1D0D", "m"],
  ["\u1D18", "p"],
  ["\u1D1B", "t"],
  ["\uA730", "f"],
];

const MAP: ReadonlyMap<string, string> = new Map(PAIRS);
const PATTERN = new RegExp(`[${PAIRS.map(([from]) => from).join("")}]`, "gu");

/** The text with the lookalike letters of other scripts folded to Latin. */
export const foldConfusables = (text: string): string =>
  text.replaceAll(PATTERN, char => MAP.get(char) ?? char);

/**
 * The text as a reader sees it, for matching: compatibility forms folded,
 * accents and other combining marks and invisible format characters removed,
 * and lookalike letters folded to Latin. Newlines are untouched, so line
 * numbers stay right.
 */
export const normalizeForMatching = (text: string): string =>
  foldConfusables(text.normalize("NFKD").replaceAll(/[\p{M}\p{Cf}]/gu, ""));

const LEET = /[013457@$]/u;
const LEET_BASE: Readonly<Record<string, string>> = {
  "0": "o",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
};

/**
 * The text with digits and symbols read as the letters they imitate (`Cod3x`,
 * `Cl4ude`, `c0pilot`), for the attribution patterns only: applying it to a
 * credential pattern would break the keys it is meant to find. A `1` is a `l`
 * in one variant and an `i` in the other (`C1aude`, `Gem1ni`). Empty when the
 * text has nothing to fold, so an ordinary text costs one test.
 */
export const leetVariants = (text: string): string[] => {
  if (!LEET.test(text)) return [];
  const base = text.replaceAll(/[03457@$]/gu, char => LEET_BASE[char] ?? char);
  return /1/u.test(base)
    ? [base.replaceAll("1", "l"), base.replaceAll("1", "i")]
    : [base];
};
