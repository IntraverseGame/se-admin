// CLI: the source-hygiene gate (directives that switch checks off, triple-slash
// references, symbolic links, ignore files and ignored files that would let the
// linters skip code, git attributes that would hide a diff, and invisible, bidirectional or lookalike characters in
// any text file or file name, line endings, and file names that collide or
// cannot be written on another platform). Runs as part of `pnpm lint:ts`.

import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { checkNameCollisions } from "./source-characters-names.ts";
import {
  type CharacterAllow,
  checkCharacterAllowList,
  checkFileCharacters,
  type CharacterUsage,
} from "./source-characters.ts";
import {
  checkAttributeFiles,
  checkCodeownersCovers,
  checkRootAttributes,
} from "./source-hygiene-attributes.ts";
import {
  checkExcludedFolders,
  checkIgnoreAndConfigFiles,
  checkIgnoredFiles,
  checkLintConfig,
  listIgnoredFiles,
} from "./source-hygiene-files.ts";
import {
  type AllowEntry,
  checkAllowList,
  checkSourceFile,
  checkSymlinks,
  type Entry,
  type HygieneFinding,
  SOURCE_FILE,
  type Usage,
} from "./source-hygiene.ts";
import { listRepositoryFiles, repositoryRoot } from "./workspace.ts";

const root = repositoryRoot();
const allow = JSON.parse(
  readFileSync(join(root, "tools", "source-hygiene-allowlist.json"), "utf8"),
) as AllowEntry[];

const characterAllow = JSON.parse(
  readFileSync(join(root, "tools", "source-characters-allowlist.json"), "utf8"),
) as CharacterAllow[];

const files = listRepositoryFiles(root);

// Tracked links are visible to git as mode 120000; untracked ones to lstat.
const tracked = new Set(
  execFileSync("git", ["ls-files", "-s", "-z"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter(line => line.startsWith("120000 "))
    .map(line => line.slice(line.indexOf("\t") + 1)),
);
const entries: Entry[] = files.map(path => ({
  path,
  symlink:
    tracked.has(path) ||
    (existsSync(join(root, path)) &&
      lstatSync(join(root, path)).isSymbolicLink()),
}));

const readIfPresent = (path: string): string | undefined =>
  existsSync(join(root, path))
    ? readFileSync(join(root, path), "utf8")
    : undefined;

const used: Usage = new Set();
const findings: HygieneFinding[] = [
  ...checkSymlinks(entries),
  ...checkIgnoreAndConfigFiles(files, allow, used),
  ...checkIgnoredFiles(listIgnoredFiles(root)),
  ...checkExcludedFolders(files),
  ...checkLintConfig(readFileSync(join(root, ".oxlintrc.json"), "utf8")),
  ...checkAttributeFiles(files),
  ...checkRootAttributes(readIfPresent(".gitattributes")),
  ...checkCodeownersCovers(readIfPresent(".github/CODEOWNERS")),
];
const scanned = files.filter(
  path =>
    SOURCE_FILE.test(path) &&
    !entries.some(entry => entry.path === path && entry.symlink),
);
for (const path of scanned) {
  findings.push(
    ...checkSourceFile(
      path,
      readFileSync(join(root, path), "utf8"),
      allow,
      used,
    ),
  );
}
findings.push(
  ...checkAllowList(allow, used, path => existsSync(join(root, path))),
);

for (const collision of checkNameCollisions(files)) {
  findings.push({ path: collision.path, line: 1, message: collision.message });
}

const charactersUsed: CharacterUsage = new Set();
for (const path of files) {
  findings.push(
    ...checkFileCharacters(root, path, characterAllow, charactersUsed),
  );
}
findings.push(
  ...checkCharacterAllowList(characterAllow, charactersUsed, path =>
    existsSync(join(root, path)),
  ),
);

for (const finding of findings) {
  console.error(`${finding.path}:${String(finding.line)}: ${finding.message}`);
}
if (findings.length > 0) {
  console.error("\nsource hygiene: see specs/security/browser-and-data.md.");
  process.exitCode = 1;
} else {
  console.log(`source hygiene: ${String(scanned.length)} files ok`);
}
