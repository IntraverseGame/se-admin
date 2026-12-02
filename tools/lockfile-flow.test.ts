import { describe, expect, it } from "vitest";

import { isPlainVersion } from "./lockfile-importers.ts";
import { checkLockfile } from "./lockfile-policy.ts";

// A lockfile in the shape pnpm writes, with the flow collections it writes
// (`resolution`, `cpu`, `os`, `libc`, `engines`, an empty snapshot) and nested
// peer suffixes.
const HASH =
  "sha512-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";
const LOCK = `lockfileVersion: '9.0'

settings:
  autoInstallPeers: true
  excludeLinksFromLockfile: false

importers:

  .:
    dependencies:
      react:
        specifier: 19.0.0
        version: 19.0.0

packages:

  native@1.0.0:
    resolution: {integrity: ${HASH}}
    engines: {node: '>=18.*'}
    cpu: [arm64, x64]
    os: [linux]
    libc: [glibc]

  react@19.0.0:
    resolution: {integrity: ${HASH}}
    engines: {node: ^20.19.0 || >=22.12.0, npm: '>=10'}

snapshots:

  native@1.0.0: {}

  react@19.0.0:
    dependencies:
      native: 1.0.0

  wrapper@2.0.0(react@19.0.0)(plug@3.0.0(react@19.0.0)):
    dependencies:
      react: 19.0.0
`;
const MANIFEST = { dependencies: { react: "19.0.0" } };

const mutate = (from: string, to: string): string => {
  expect(LOCK).toContain(from);
  return LOCK.replace(from, to);
};

describe("lockfile policy: flow collections", () => {
  it("accepts every flow collection pnpm writes", () => {
    expect(checkLockfile(LOCK, MANIFEST)).toEqual([]);
  });

  it.each([
    [
      "a dependency map in a snapshot",
      "    dependencies:\n      native: 1.0.0\n",
      "    dependencies: {native: other@1.0.0}\n",
    ],
    [
      "an alias in a flow map",
      "    dependencies:\n      native: 1.0.0\n",
      "    optionalDependencies: {react: left-pad@1.3.0}\n",
    ],
    [
      "a flow list of dependencies",
      "    dependencies:\n      native: 1.0.0\n",
      "    dependencies: [native]\n",
    ],
    [
      "a non-empty map in place of an empty snapshot",
      "  native@1.0.0: {}\n",
      "  native@1.0.0: {native: x@1.0.0}\n",
    ],
    [
      "a flow map holding a block entry",
      "    cpu: [arm64, x64]\n",
      "    cpu: {x: 1}\n",
    ],
    [
      "a list with a path in cpu",
      "    cpu: [arm64, x64]\n",
      "    cpu: [../x]\n",
    ],
    [
      "an engines map with a nested map",
      "    engines: {node: '>=18.*'}\n",
      "    engines: {node: {a: b}}\n",
    ],
    [
      "an engines map with a URL-ish value",
      "    engines: {node: '>=18.*'}\n",
      "    engines: {node: $(x)}\n",
    ],
    [
      "a resolution with a tarball",
      `    resolution: {integrity: ${HASH}}\n    engines: {node: '>=18.*'}`,
      `    resolution: {tarball: x}\n    engines: {node: '>=18.*'}`,
    ],
    [
      "a resolution with an extra key",
      `  react@19.0.0:\n    resolution: {integrity: ${HASH}}`,
      `  react@19.0.0:\n    resolution: {integrity: ${HASH}, tarball: x}`,
    ],
  ])("refuses %s", (_name, from, to) => {
    expect(checkLockfile(mutate(from, to), MANIFEST)).not.toEqual([]);
  });

  it("refuses a flow collection under a settings key and under an importer", () => {
    expect(
      checkLockfile(
        mutate("  autoInstallPeers: true\n", "  autoInstallPeers: {a: b}\n"),
        MANIFEST,
      ),
    ).not.toEqual([]);
    expect(
      checkLockfile(
        mutate(
          "      react:\n        specifier: 19.0.0\n",
          "      react:\n        specifier: [19.0.0]\n",
        ),
        MANIFEST,
      ),
    ).not.toEqual([]);
  });
});

describe("lockfile policy: peer suffixes", () => {
  it.each([
    "1.2.3",
    "1.2.3-rc.1",
    "1.2.3+build.5",
    "1.2.3(react@19.0.0)",
    "1.2.3(@types/react@19.0.0)(react@19.0.0)",
    "1.2.3(react-dom@19.0.0(react@19.0.0))(react@19.0.0)",
    "1.2.3(a@1.0.0(b@2.0.0(c@3.0.0)))",
  ])("accepts %s", value => {
    expect(isPlainVersion(value)).toBe(true);
  });

  it.each([
    "",
    "left-pad@1.3.0",
    "1.2.3(react)",
    "1.2.3(react@latest)",
    "1.2.3(react@19.0.0",
    "1.2.3(react@19.0.0))",
    "1.2.3()",
    "1.2.3(left-pad@1.3.0:x)",
    "1.2.3(react@19.0.0)tail",
    "1.2.3(npm:other@1.0.0)",
    "1.2.3(react@link:../x)",
    "1.2.3(react@19.0.0)(file:../x)",
    "1.2.3(react@19.0.0 )",
    "1.2.3(/x@1.0.0)",
    "1.2.3(react@19.0.0)(a@1.0.0(b@1.0.0(c@1.0.0(d@1.0.0(e@1.0.0(f@1.0.0(g@1.0.0(h@1.0.0(i@1.0.0(j@1.0.0)))))))))))",
  ])("refuses %s", value => {
    expect(isPlainVersion(value)).toBe(false);
  });

  it("refuses text in a snapshot key's suffix and in an importer version", () => {
    expect(
      checkLockfile(
        mutate(
          "  wrapper@2.0.0(react@19.0.0)(plug@3.0.0(react@19.0.0)):",
          "  wrapper@2.0.0(react@19.0.0)(some text):",
        ),
        MANIFEST,
      ),
    ).not.toEqual([]);
    expect(
      checkLockfile(
        mutate(
          "        version: 19.0.0\n",
          "        version: 19.0.0(left-pad)\n",
        ),
        MANIFEST,
      ),
    ).not.toEqual([]);
  });

  it("refuses a dependency value with text in its suffix", () => {
    expect(
      checkLockfile(
        mutate("      native: 1.0.0\n", "      native: 1.0.0(any text)\n"),
        MANIFEST,
      ),
    ).not.toEqual([]);
  });
});
