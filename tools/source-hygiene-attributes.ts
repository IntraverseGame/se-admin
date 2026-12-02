// Git attributes can hide a change from a reviewer without touching a byte of
// the file: `-diff` or `binary` collapses a file's diff, `linguist-generated`
// and `linguist-vendored` fold it away in the pull request view, `filter=` and
// `merge=` run drivers, `-text` and `eol=` change what is checked out. So:
//
//   1. the only `.gitattributes` in the repository is the one at the root (git
//      reads one in every folder, and on a case-insensitive disk under any
//      capitalisation, so a name that differs only in case counts too);
//   2. the root file holds exactly the pinned lines and nothing else (blank
//      lines and comments carry no attribute and are free);
//   3. CODEOWNERS names the root file, so a change to it needs its owner.
//
// There is no allow-list entry for a nested file: the way to change what an
// attribute does is a reviewed edit of the pin below.

import type { HygieneFinding } from "./source-hygiene.ts";

/** The pinned lines of the root `.gitattributes`, and why each is there. */
export const PINNED_ATTRIBUTES: readonly { line: string; reason: string }[] = [
  {
    line: "* text=auto eol=lf",
    reason:
      "every text file is checked out with LF endings on every platform, so the line-ending check in tools/source-characters.ts holds on a Windows checkout",
  },
];

const ROOT_FILE = ".gitattributes";
const BASENAME = /(?:^|\/)\.gitattributes$/iu;

/** Nested or oddly capitalised attribute files anywhere in the repository. */
export const checkAttributeFiles = (
  paths: readonly string[],
): HygieneFinding[] =>
  paths
    .filter(path => BASENAME.test(path) && path !== ROOT_FILE)
    .map(path => ({
      path,
      line: 1,
      message:
        "a git attributes file other than the root .gitattributes can hide a diff from review (-diff, binary, linguist-generated) or run a filter or merge driver: delete it; the root file is pinned in tools/source-hygiene-attributes.ts",
    }));

const effectiveLines = (text: string): string[] =>
  text.split("\n").filter(line => line.trim() !== "" && !line.startsWith("#"));

/** The root file must hold exactly the pinned lines, in order. */
export const checkRootAttributes = (
  text: string | undefined,
): HygieneFinding[] => {
  if (text === undefined) {
    return [
      {
        path: ROOT_FILE,
        line: 1,
        message:
          "the root .gitattributes is missing: it pins line endings (tools/source-hygiene-attributes.ts)",
      },
    ];
  }
  const expected = PINNED_ATTRIBUTES.map(pin => pin.line);
  const lines = text.split("\n");
  const findings: HygieneFinding[] = [];
  lines.forEach((line, index) => {
    if (line.trim() === "" || line.startsWith("#")) return;
    if (!expected.includes(line)) {
      findings.push({
        path: ROOT_FILE,
        line: index + 1,
        message: `an attribute line that is not pinned (${JSON.stringify(line)}): an attribute can hide a diff or run a driver; changing the file is a reviewed edit of PINNED_ATTRIBUTES in tools/source-hygiene-attributes.ts, with a reason`,
      });
    }
  });
  const actual = effectiveLines(text);
  if (findings.length === 0 && actual.join("\n") !== expected.join("\n")) {
    findings.push({
      path: ROOT_FILE,
      line: 1,
      message:
        "the pinned attribute lines are missing, repeated or out of order (tools/source-hygiene-attributes.ts)",
    });
  }
  return findings;
};

/** CODEOWNERS must name the file at the root, with at least one owner. */
export const checkCodeownersCovers = (
  codeowners: string | undefined,
): HygieneFinding[] => {
  const covered = (codeowners ?? "")
    .split("\n")
    .some(line =>
      new RegExp(`^/${ROOT_FILE.replace(".", "\\.")}\\s+@\\S+`, "u").test(line),
    );
  return covered
    ? []
    : [
        {
          path: ".github/CODEOWNERS",
          line: 1,
          message:
            "CODEOWNERS must name /.gitattributes with an owner: a change to a git attribute needs its owner's review",
        },
      ];
};
