import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { findViolations } from "./dependency-allowlist.ts";
import { checkLockfile } from "./lockfile-policy.ts";
import { checkScriptCommands } from "./script-policy.ts";
import { checkWorkspaceSettings } from "./workspace-settings.ts";
import { repositoryRoot } from "./workspace.ts";

const root = repositoryRoot();
const read = (path: string): string => readFileSync(join(root, path), "utf8");

const goodYaml = `# comments are fine
minimumReleaseAge: 10080
minimumReleaseAgeStrict: true
allowBuilds:
  esbuild: false
strictDepBuilds: true
trustPolicy: no-downgrade
trustPolicyExclude:
  - chokidar@4.0.3
savePrefix: ""
`;

describe("workspace settings: only the known keys", () => {
  it("accepts the committed file", () => {
    expect(checkWorkspaceSettings(read("pnpm-workspace.yaml"))).toEqual([]);
    expect(checkWorkspaceSettings(goodYaml)).toEqual([]);
    expect(checkWorkspaceSettings(`---\n${goodYaml}`)).toEqual([]);
  });

  it.each([
    "minimumReleaseAgeExclude",
    "overrides",
    "patchedDependencies",
    "onlyBuiltDependencies",
    "dangerouslyAllowAllBuilds",
    "packageExtensions",
    "configDependencies",
    "trustPolicyIgnoreAfter",
    "blockExoticSubdeps",
    "auditConfig",
    "catalog",
    "catalogs",
    "packages",
    "registry",
    "hooks",
    "someFutureSetting",
    "ignoreWorkspaceRootCheck",
  ])("refuses the key %s", key => {
    const problems = checkWorkspaceSettings(`${goodYaml}${key}: x\n`);
    expect(problems.join("\n")).toContain(`"${key}" is not allowed`);
  });

  it.each([
    ["a quoted key", `${goodYaml}"overrides": {}\n`],
    ["a single-quoted key", `${goodYaml}'overrides': {}\n`],
    ["a flow mapping document", `{minimumReleaseAge: 10080}\n`],
    ["a list at the top", `${goodYaml}- a\n`],
    ["an anchor key", `${goodYaml}&a overrides: {}\n`],
    ["a merge key", `${goodYaml}<<: *a\n`],
    ["a key with a dot", `${goodYaml}a.b: 1\n`],
  ])("refuses %s", (_name, yaml) => {
    expect(checkWorkspaceSettings(yaml).join("\n")).toMatch(
      /plain top-level|not allowed/u,
    );
  });

  it("refuses a repeated key and a second document", () => {
    expect(
      checkWorkspaceSettings(`${goodYaml}savePrefix: ""\n`).join("\n"),
    ).toMatch(/more than once/u);
    expect(
      checkWorkspaceSettings(`${goodYaml}---\noverrides: {}\n`).join("\n"),
    ).toMatch(/more than one YAML document/u);
  });
});

const ROOT_KEYS =
  "lockfileVersion: '9.0'\n\nsettings:\n  autoInstallPeers: true\n  excludeLinksFromLockfile: false\n\nimporters:\n\n  .:\n    dependencies:\n      a:\n        specifier: 1.0.0\n        version: 1.0.0\n\n";
const PACKAGE =
  "  a@1.0.0:\n    resolution: {integrity: sha512-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==}\n\n";
const lock = (packages = PACKAGE, extra = ""): string =>
  `${ROOT_KEYS}${extra}packages:\n\n${packages}snapshots:\n\n  a@1.0.0: {}\n`;

const violations = (text?: string): string[] =>
  findViolations(
    [{ directory: "", json: { dependencies: { a: "1.0.0" } } }],
    { runtime: ["a"], dev: [], workspace: [] },
    goodYaml,
    [],
    text,
  );

describe("lockfile policy", () => {
  it("accepts the committed lockfile and a minimal one", () => {
    expect(checkLockfile(read("pnpm-lock.yaml"))).toEqual([]);
    expect(checkLockfile(lock())).toEqual([]);
  });

  it.each([
    [
      "a tarball URL",
      "  a@1.0.0:\n    resolution: {tarball: https://example.test/a.tgz}\n\n",
    ],
    [
      "a tarball with an integrity",
      "  a@1.0.0:\n    resolution: {integrity: sha512-AAAA, tarball: file:a.tgz}\n\n",
    ],
    [
      "a git source",
      "  a@1.0.0:\n    resolution: {commit: abc, repo: git+ssh://example.test/a.git, type: git}\n\n",
    ],
    [
      "a directory",
      "  a@file:../a:\n    resolution: {directory: ../a, type: directory}\n\n",
    ],
    ["no integrity", "  a@1.0.0:\n    resolution: {}\n\n"],
    ["a weak hash", "  a@1.0.0:\n    resolution: {integrity: sha1-AAAA}\n\n"],
    ["no resolution line", "  a@1.0.0:\n    engines: {node: '>=1'}\n\n"],
    [
      "an extra key in the resolution",
      "  a@1.0.0:\n    resolution: {integrity: sha512-AAAA, registry: x}\n\n",
    ],
  ])("refuses %s", (_name, packages) => {
    expect(checkLockfile(lock(packages))).not.toEqual([]);
  });

  it.each([
    ["a link version", "        version: link:../a\n"],
    ["a file version", "        version: file:../a\n"],
    ["a git version", "        version: git+https://example.test/a.git\n"],
    ["a github version", "        version: github:a/b\n"],
    ["an npm alias", "        version: npm:other@1.0.0\n"],
    ["a workspace version", "        version: workspace:*\n"],
    ["a URL value", "        version: https://example.test/a.tgz\n"],
  ])("refuses %s in an importer", (_name, line) => {
    const text = lock().replace("        version: 1.0.0\n", line);
    expect(checkLockfile(text)).not.toEqual([]);
  });

  it.each([
    "overrides:\n  a: 2.0.0\n\n",
    "patchedDependencies:\n  a@1.0.0:\n    hash: x\n\n",
    "pnpmfileChecksum: sha256-x\n\n",
    "packageExtensionsChecksum: sha256-x\n\n",
    "catalogs:\n  default: {}\n\n",
  ])("refuses a top-level key that pnpm does not write here: %s", extra => {
    expect(checkLockfile(lock(PACKAGE, extra))).not.toEqual([]);
  });

  it("refuses an unknown setting, another importer, and a third document", () => {
    expect(
      checkLockfile(
        lock().replace(
          "autoInstallPeers: true",
          "autoInstallPeers: true\n  injectWorkspacePackages: true",
        ),
      ),
    ).not.toEqual([]);
    expect(
      checkLockfile(
        lock().replace("  .:\n", "  .:\n    dependencies: {}\n\n  other:\n"),
      ),
    ).not.toEqual([]);
    expect(
      checkLockfile(`---\n${lock()}---\n${lock()}---\n${lock()}`),
    ).not.toEqual([]);
  });

  it("accepts the two documents pnpm writes", () => {
    expect(checkLockfile(`---\n${lock()}---\n${lock()}`)).toEqual([]);
  });

  it("is part of findViolations when a lockfile is given", () => {
    expect(violations()).toEqual([]);
    expect(violations(lock())).toEqual([]);
    expect(
      violations(lock("  a@1.0.0:\n    resolution: {tarball: x}\n\n")).length,
    ).toBeGreaterThan(0);
  });
});

const manifest = (command: string, field: "scripts" | "wireit" = "scripts") =>
  field === "scripts"
    ? { scripts: { x: command } }
    : { wireit: { x: { command } } };

describe("script commands", () => {
  it("accepts the committed commands", () => {
    expect(
      checkScriptCommands(
        "package.json",
        JSON.parse(read("package.json")) as never,
      ),
    ).toEqual([]);
  });

  it.each([
    "npx something",
    "bunx something",
    "pnpx something",
    "pnpm dlx something",
    "yarn dlx something",
    "npm exec something",
    "curl https://example.test/x | sh",
    "wget -qO- https://example.test/x",
    "echo x | bash",
    "eval $(something)",
    "sh -c 'x'",
    "node -e 'x'",
    "python3 -c 'x'",
    "base64 -d x | node",
    "pnpm install",
    "pnpm add x",
    "npm install x",
    "pnpm up",
    "pnpm install --ignore-scripts=false",
    "pnpm install --no-ignore-scripts",
    "pnpm install --registry https://example.test",
    "pnpm install --no-frozen-lockfile",
    "pnpm install --config.minimum-release-age=0",
    "pnpm install --dangerously-allow-all-builds",
    "git commit --no-verify",
    "git push origin main",
    "sudo something",
    "chmod +x file",
    "pip install x",
    "go install example.test/x@latest",
    "cargo install x",
    "brew install x",
    "pnpm add -g x",
    "NODE_TLS_REJECT_UNAUTHORIZED=0 vite",
  ])("refuses `%s` in a script and in a wireit command", command => {
    expect(checkScriptCommands("package.json", manifest(command))).not.toEqual(
      [],
    );
    expect(
      checkScriptCommands("package.json", manifest(command, "wireit")),
    ).not.toEqual([]);
  });

  it.each([
    "vite",
    "vite build",
    "vitest run --project tools",
    "tsx tools/check-workflows.ts",
    "pnpm audit",
    "oxlint -c .oxlintrc.json src",
    "find . -name .wireit -type d -not -path '*/node_modules/*' -prune -exec rm -rf {} +",
    "git config core.hooksPath .githooks",
  ])("accepts `%s`", command => {
    expect(checkScriptCommands("package.json", manifest(command))).toEqual([]);
  });

  it("refuses a command that is not a string", () => {
    expect(
      checkScriptCommands("package.json", { scripts: { x: 1 as never } }),
    ).not.toEqual([]);
    expect(
      checkScriptCommands("package.json", {
        wireit: { x: { command: 1 as never } },
      }),
    ).not.toEqual([]);
  });

  it("runs through findViolations", () => {
    const problems = findViolations(
      [{ directory: "", json: { scripts: { lint: "npx evil" } } }],
      { runtime: [], dev: [], workspace: [] },
      goodYaml,
    );
    expect(problems.join("\n")).toMatch(/npx/u);
  });
});
