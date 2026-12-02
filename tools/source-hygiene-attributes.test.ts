import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  PINNED_ATTRIBUTES,
  checkAttributeFiles,
  checkCodeownersCovers,
  checkRootAttributes,
} from "./source-hygiene-attributes.ts";
import { listRepositoryFiles, repositoryRoot } from "./workspace.ts";

const PINNED = "* text=auto eol=lf\n";

describe("nested attribute files", () => {
  it.each([
    "src/.gitattributes",
    "tools/.gitattributes",
    "src/app/deep/er/.gitattributes",
    ".github/.gitattributes",
    "src/.GitAttributes",
    "src/.GITATTRIBUTES",
    ".GitAttributes",
    ".GITATTRIBUTES",
  ])("refuses %s", path => {
    expect(checkAttributeFiles([path, "README.md"])).toHaveLength(1);
  });

  it("accepts the root file and unrelated names", () => {
    expect(
      checkAttributeFiles([
        ".gitattributes",
        "src/gitattributes.ts",
        "docs/.gitattributes.md",
        "src/x.gitattributes",
      ]),
    ).toEqual([]);
  });
});

describe("the root attribute file is pinned", () => {
  it("accepts exactly the pinned lines, with comments and blank lines", () => {
    expect(checkRootAttributes(PINNED)).toEqual([]);
    expect(checkRootAttributes(`# why\n\n${PINNED}\n# and so on\n`)).toEqual(
      [],
    );
  });

  it.each([
    "*.ts -diff",
    "*.ts binary",
    "src/** linguist-generated",
    "src/** linguist-generated=true",
    "vendor/** linguist-vendored",
    "*.md -text",
    "* filter=lfs",
    "* merge=ours",
    "*.ts diff=none",
    "*.ts export-ignore",
    "*.ts eol=crlf",
    "* text=auto eol=lf -diff",
    "*  text=auto eol=lf",
    "* text=auto eol=lf ",
    "[attr]hide -diff",
    "* text=auto eol=lf\r",
  ])("refuses an added line: %s", line => {
    const findings = checkRootAttributes(`${PINNED}${line}\n`);
    expect(findings.length).toBeGreaterThan(0);
  });

  it("refuses a line that replaces the pinned one", () => {
    expect(
      checkRootAttributes("* text=auto eol=crlf\n").length,
    ).toBeGreaterThan(0);
  });

  it("refuses a missing or emptied file and a repeated line", () => {
    expect(checkRootAttributes(undefined)).toHaveLength(1);
    expect(checkRootAttributes("# only a comment\n")).toHaveLength(1);
    expect(checkRootAttributes(`${PINNED}${PINNED}`)).toHaveLength(1);
  });

  it("cannot be neutered through a comment that looks like a line", () => {
    expect(checkRootAttributes("#* text=auto eol=lf\n")).toHaveLength(1);
    expect(
      checkRootAttributes(` #*.ts -diff\n${PINNED}`).length,
    ).toBeGreaterThan(0);
  });

  it("gives every pin a reason", () => {
    for (const pin of PINNED_ATTRIBUTES) {
      expect(pin.reason.length).toBeGreaterThan(20);
    }
  });
});

describe("CODEOWNERS covers the root attribute file", () => {
  it("accepts a line that names it with an owner", () => {
    expect(checkCodeownersCovers("/.gitattributes   @someone\n")).toEqual([]);
  });

  it.each([
    undefined,
    "",
    "/.gitignore @someone\n",
    "/.gitattributes\n",
    "# /.gitattributes @someone\n",
    "/src/.gitattributes @someone\n",
  ])("refuses %j", text => {
    expect(checkCodeownersCovers(text)).toHaveLength(1);
  });

  it("holds for the real CODEOWNERS", () => {
    const text = readFileSync(
      join(repositoryRoot(), ".github", "CODEOWNERS"),
      "utf8",
    );
    expect(checkCodeownersCovers(text)).toEqual([]);
  });
});

describe("a throwaway repository", () => {
  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true });
  });

  const repository = (files: Record<string, string>): string => {
    const root = mkdtempSync(join(tmpdir(), "attributes-"));
    roots.push(root);
    execFileSync("git", ["init", "--quiet"], { cwd: root });
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    return root;
  };

  it("finds a nested attribute file that hides a diff", () => {
    const root = repository({
      ".gitattributes": PINNED,
      "src/.gitattributes": "* -diff\n",
      "src/app/x.ts": "export {};\n",
    });
    const paths = listRepositoryFiles(root);
    expect(checkAttributeFiles(paths).map(finding => finding.path)).toEqual([
      "src/.gitattributes",
    ]);
    expect(
      checkRootAttributes(readFileSync(join(root, ".gitattributes"), "utf8")),
    ).toEqual([]);
  });

  it("finds an added attribute line in the root file", () => {
    const root = repository({
      ".gitattributes": `${PINNED}src/** linguist-generated\n`,
    });
    const findings = checkRootAttributes(
      readFileSync(join(root, ".gitattributes"), "utf8"),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]?.line).toBe(2);
  });

  it("accepts a clean repository", () => {
    const root = repository({
      ".gitattributes": PINNED,
      "src/app/x.ts": "export {};\n",
    });
    expect(checkAttributeFiles(listRepositoryFiles(root))).toEqual([]);
  });
});

describe("the real repository", () => {
  const root = repositoryRoot();

  it("has no nested attribute file", () => {
    expect(checkAttributeFiles(listRepositoryFiles(root))).toEqual([]);
  });

  it("holds exactly the pinned lines at the root", () => {
    expect(
      checkRootAttributes(readFileSync(join(root, ".gitattributes"), "utf8")),
    ).toEqual([]);
  });
});
