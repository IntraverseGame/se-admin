import { describe, expect, it } from "vitest";

import {
  type Allowlist,
  checkConfigFile,
  checkWorkspaceSettings,
  findViolations,
} from "./dependency-allowlist.ts";

const allowlist: Allowlist = {
  runtime: ["react"],
  dev: ["vitest"],
  workspace: ["@x/app"],
};
const goodYaml = `minimumReleaseAge: 10080
minimumReleaseAgeStrict: true
allowBuilds:
  esbuild: false
strictDepBuilds: true
trustPolicy: no-downgrade
savePrefix: ""
trustPolicyExclude:
  - chokidar@4.0.3
`;
const run = (json: unknown, yaml = goodYaml): string[] =>
  findViolations([{ directory: "", json }], allowlist, yaml);

describe("findViolations", () => {
  it("accepts an allowed, exact manifest", () => {
    expect(
      run({
        dependencies: { react: "19.3.1" },
        devDependencies: {
          vitest: "5.1.1",
          react: "19.3.1",
          "@x/app": "workspace:*",
        },
      }),
    ).toEqual([]);
  });

  it("refuses a dependency off the list, runtime or development", () => {
    expect(run({ dependencies: { lodash: "4.17.21" } })).toHaveLength(1);
    expect(run({ devDependencies: { lodash: "4.17.21" } })).toHaveLength(1);
    expect(run({ dependencies: { vitest: "5.1.1" } })).toHaveLength(1);
  });

  it.each([
    "^19.3.1",
    "~19.3.1",
    "*",
    "latest",
    "19",
    "github:a/b",
    "file:../x",
    "https://example.com/x.tgz",
    "npm:other@1.0.0",
  ])("refuses the version %s", version => {
    expect(run({ dependencies: { react: version } })).toHaveLength(1);
  });

  it("refuses a workspace package that is not on the list", () => {
    expect(
      run({ dependencies: { react: "19.3.1", "@x/other": "workspace:*" } })
        .length,
    ).toBeGreaterThan(0);
  });

  it("refuses peer and optional dependencies and lifecycle scripts", () => {
    expect(run({ peerDependencies: { react: "19.3.1" } })).toHaveLength(1);
    expect(run({ optionalDependencies: { react: "19.3.1" } })).toHaveLength(1);
    for (const script of ["preinstall", "install", "postinstall", "prepare"]) {
      expect(run({ scripts: { [script]: "vite" } })).toHaveLength(1);
    }
  });
});

describe("checkWorkspaceSettings", () => {
  it("accepts the committed settings", () => {
    expect(checkWorkspaceSettings(goodYaml)).toEqual([]);
  });

  it.each([
    ["a short release age", goodYaml.replace("10080", "1440")],
    [
      "a non-strict release age",
      goodYaml.replace(
        "minimumReleaseAgeStrict: true",
        "minimumReleaseAgeStrict: false",
      ),
    ],
    [
      "lax dependency builds",
      goodYaml.replace("strictDepBuilds: true", "strictDepBuilds: false"),
    ],
    ["a lenient trust policy", goodYaml.replace("no-downgrade", "off")],
    [
      "a caret save prefix",
      goodYaml.replace('savePrefix: ""', 'savePrefix: "^"'),
    ],
    [
      "an enabled build script",
      goodYaml.replace("esbuild: false", "esbuild: true"),
    ],
    [
      "no release age at all",
      goodYaml.replace(/minimumReleaseAge: 10080\n/u, ""),
    ],
  ])("refuses %s", (_name, yaml) => {
    expect(checkWorkspaceSettings(yaml).length).toBeGreaterThan(0);
  });
});

describe("settings that step around the gates", () => {
  it.each([
    ["a release-age exclusion", "minimumReleaseAgeExclude:\n  - left-pad\n"],
    ["overrides", "overrides:\n  react: 18.0.0\n"],
    [
      "a patched dependency",
      "patchedDependencies:\n  react@19.3.1: patches/x.patch\n",
    ],
    ["a build allow-list", "onlyBuiltDependencies:\n  - esbuild\n"],
    ["allow all builds", "dangerouslyAllowAllBuilds: true\n"],
    [
      "a package extension",
      "packageExtensions:\n  x:\n    dependencies:\n      y: 1.0.0\n",
    ],
    ["a registry", "registry: https://registry.example.com/\n"],
    ["a pnpmfile", "pnpmfile: .pnpmfile.cjs\n"],
    ["a scripts switch", "ignoreScripts: false\n"],
    [
      "a second trust exclusion",
      "trustPolicyExclude:\n  - chokidar@4.0.3\n  - left-pad@1.3.0\n",
    ],
    ["a wider trust exclusion", "trustPolicyExclude:\n  - chokidar\n"],
    ["a flow trust exclusion", "trustPolicyExclude: [left-pad@1.3.0]\n"],
    ["a quoted key", '"overrides":\n  react: 18.0.0\n'],
  ])("refuses %s in the workspace file", (_name, extra) => {
    const yaml = goodYaml.replace(
      /trustPolicyExclude:\n {2}- chokidar@4\.0\.3\n/u,
      /^trustPolicyExclude/mu.test(extra)
        ? ""
        : "trustPolicyExclude:\n  - chokidar@4.0.3\n",
    );
    expect(checkWorkspaceSettings(`${yaml}${extra}`).length).toBeGreaterThan(0);
  });

  it("accepts the one documented trust exception, and no exception at all", () => {
    expect(checkWorkspaceSettings(goodYaml)).toEqual([]);
    expect(
      checkWorkspaceSettings(
        goodYaml.replace("trustPolicyExclude:\n  - chokidar@4.0.3\n", ""),
      ),
    ).toEqual([]);
  });

  it.each(["pnpm", "overrides", "resolutions", "bundleDependencies"])(
    "refuses the package.json field %s",
    field => {
      expect(run({ [field]: {} })).toHaveLength(1);
    },
  );

  it("refuses a tracked .npmrc setting, anywhere, and a pnpmfile", () => {
    expect(
      checkConfigFile({
        path: ".npmrc",
        text: "registry=https://x.example/\n",
      }),
    ).toHaveLength(1);
    expect(
      checkConfigFile({ path: "a/.npmrc", text: "ignore-scripts=false" }),
    ).toHaveLength(1);
    expect(
      checkConfigFile({
        path: ".npmrc",
        text: "# nothing here\n\n; nor here\n",
      }),
    ).toEqual([]);
    expect(checkConfigFile({ path: ".pnpmfile.cjs", text: "" })).toHaveLength(
      1,
    );
    expect(checkConfigFile({ path: "src/a.ts", text: "x" })).toEqual([]);
    expect(
      findViolations([{ directory: "", json: {} }], allowlist, goodYaml, [
        { path: ".npmrc", text: "registry=https://x.example/" },
      ]),
    ).toHaveLength(1);
  });
});

describe("the committed files", () => {
  it("pass the check", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { findFiles, readText, repositoryRoot } =
      await import("./workspace.ts");
    const root = repositoryRoot();
    const list = JSON.parse(
      readFileSync(join(root, "tools/allowed-dependencies.json"), "utf8"),
    ) as Allowlist;
    const manifests = findFiles(root, path =>
      path.endsWith("package.json"),
    ).map(path => ({
      directory:
        path === "package.json" ? "" : path.slice(0, -"/package.json".length),
      json: JSON.parse(readText(root, path)) as unknown,
    }));
    const configFiles = findFiles(root, path =>
      /(?:^|\/)(?:\.npmrc|\.pnpmfile\.[cm]?js)$/u.test(path),
    ).map(path => ({ path, text: readText(root, path) }));
    expect(
      findViolations(
        manifests,
        list,
        readText(root, "pnpm-workspace.yaml"),
        configFiles,
      ),
    ).toEqual([]);
  });
});
