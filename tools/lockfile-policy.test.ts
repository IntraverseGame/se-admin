import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { checkLockfile } from "./lockfile-policy.ts";
import { repositoryRoot } from "./workspace.ts";

// A small lockfile in the shape pnpm writes: an importer with a direct
// dependency and a dev dependency, and snapshots whose dependencies are plain
// versions (with peers in parentheses where pnpm writes them).
const HASH =
  "sha512-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";
const REALISTIC = `lockfileVersion: '9.0'

settings:
  autoInstallPeers: true
  excludeLinksFromLockfile: false

importers:

  .:
    dependencies:
      '@scope/app':
        specifier: 2.0.0
        version: 2.0.0(react@19.0.0)
      react:
        specifier: 19.0.0
        version: 19.0.0
    devDependencies:
      tool:
        specifier: 1.2.3
        version: 1.2.3

packages:

  '@scope/app@2.0.0':
    resolution: {integrity: ${HASH}}

  react@19.0.0:
    resolution: {integrity: ${HASH}}

  string-width@4.2.3:
    resolution: {integrity: ${HASH}}

  tool@1.2.3:
    resolution: {integrity: ${HASH}}

snapshots:

  '@scope/app@2.0.0(react@19.0.0)':
    dependencies:
      react: 19.0.0
      string-width: 4.2.3
    optionalDependencies:
      tool: 1.2.3

  react@19.0.0: {}

  string-width@4.2.3: {}

  tool@1.2.3: {}
`;

const MANIFEST = {
  dependencies: { "@scope/app": "2.0.0", react: "19.0.0" },
  devDependencies: { tool: "1.2.3" },
};

const mutate = (from: string, to: string): string => {
  expect(REALISTIC).toContain(from);
  return REALISTIC.replace(from, to);
};

describe("lockfile policy: a name is never an alias", () => {
  it("accepts a realistic lockfile that restates package.json", () => {
    expect(checkLockfile(REALISTIC, MANIFEST)).toEqual([]);
    expect(checkLockfile(REALISTIC)).toEqual([]);
  });

  it("accepts the committed lockfile against the committed package.json", () => {
    const root = repositoryRoot();
    const json = JSON.parse(
      readFileSync(join(root, "package.json"), "utf8"),
    ) as typeof MANIFEST;
    expect(
      checkLockfile(readFileSync(join(root, "pnpm-lock.yaml"), "utf8"), json),
    ).toEqual([]);
  });

  it.each([
    ["a bare alias", "left-pad@1.3.0"],
    ["a scoped alias", "'@evil/pad@1.3.0'"],
    ["the npm: form", "npm:left-pad@1.3.0"],
    ["a link", "link:../x"],
  ])(
    "refuses %s in an importer, with no manifest to compare",
    (_n, version) => {
      const text = mutate(
        "        version: 19.0.0\n    devDependencies:",
        `        version: ${version}\n    devDependencies:`,
      );
      expect(checkLockfile(text)).not.toEqual([]);
    },
  );

  it("refuses an importer version that is another package (alias), even with the manifest", () => {
    const text = mutate(
      "      react:\n        specifier: 19.0.0\n        version: 19.0.0\n",
      "      react:\n        specifier: 19.0.0\n        version: left-pad@1.3.0\n",
    );
    expect(checkLockfile(text, MANIFEST).join("\n")).toMatch(
      /"react" resolves to "left-pad@1.3.0"/u,
    );
  });

  it("refuses an importer version that is a different plain version than package.json", () => {
    const text = mutate(
      "      react:\n        specifier: 19.0.0\n        version: 19.0.0\n",
      "      react:\n        specifier: 19.0.0\n        version: 19.0.1\n",
    );
    expect(checkLockfile(text, MANIFEST).join("\n")).toMatch(
      /"react" resolves to "19.0.1"/u,
    );
  });

  it("refuses a version that only starts with the manifest version", () => {
    const text = mutate(
      "      react:\n        specifier: 19.0.0\n        version: 19.0.0\n",
      "      react:\n        specifier: 19.0.0\n        version: 19.0.01\n",
    );
    expect(checkLockfile(text, MANIFEST)).not.toEqual([]);
  });

  it("refuses a specifier that differs from package.json", () => {
    const text = mutate(
      "        specifier: 1.2.3\n",
      "        specifier: ^1.2.3\n",
    );
    expect(checkLockfile(text, MANIFEST).join("\n")).toMatch(/specifier/u);
  });

  it("refuses a dependency in the lockfile that package.json lacks, and the reverse", () => {
    expect(
      checkLockfile(REALISTIC, {
        ...MANIFEST,
        devDependencies: {},
      }).join("\n"),
    ).toMatch(/"tool" is in the lockfile but not in package.json/u);
    expect(
      checkLockfile(REALISTIC, {
        ...MANIFEST,
        dependencies: { ...MANIFEST.dependencies, extra: "1.0.0" },
      }).join("\n"),
    ).toMatch(/"extra" is in package.json but not in the lockfile/u);
  });

  it("refuses a dependency moved to the other block", () => {
    const text = mutate(
      "    devDependencies:\n      tool:",
      "    optionalDependencies:\n      tool:",
    );
    expect(checkLockfile(text, MANIFEST)).not.toEqual([]);
  });

  it.each([
    ["a bare alias", "      string-width: left-pad@1.3.0\n"],
    ["a scoped alias", "      string-width: '@evil/pad@1.3.0'\n"],
    ["the npm: form", "      string-width: npm:left-pad@1.3.0\n"],
    [
      "a version from another package with peers",
      "      string-width: x@1.0.0(y@1.0.0)\n",
    ],
    ["a git source", "      string-width: github:evil/pad\n"],
    ["a link", "      string-width: link:../x\n"],
    ["a non-version word", "      string-width: latest\n"],
  ])("refuses %s as a snapshot dependency", (_n, line) => {
    const text = mutate("      string-width: 4.2.3\n", line);
    expect(checkLockfile(text, MANIFEST)).not.toEqual([]);
  });

  it("refuses a snapshot optional dependency that is an alias", () => {
    const text = mutate("      tool: 1.2.3\n", "      tool: left-pad@1.3.0\n");
    expect(checkLockfile(text, MANIFEST)).not.toEqual([]);
  });

  it.each([
    [
      "a file key",
      "  string-width@4.2.3:\n    resolution:",
      "  string-width@file:../x:\n    resolution:",
    ],
    [
      "a URL key",
      "  string-width@4.2.3:\n    resolution:",
      ["  string-width@x", ".tgz:\n    resolution:"].join(""),
    ],
  ])("refuses %s in packages", (_n, from, to) => {
    expect(checkLockfile(mutate(from, to), MANIFEST)).not.toEqual([]);
  });

  it("accepts a prerelease and a build suffix as pnpm writes them", () => {
    const text = REALISTIC.replaceAll("19.0.0", "19.0.0-rc.1+build.5");
    expect(
      checkLockfile(text, {
        dependencies: {
          "@scope/app": "2.0.0",
          react: "19.0.0-rc.1+build.5",
        },
        devDependencies: MANIFEST.devDependencies,
      }),
    ).toEqual([]);
  });
});
