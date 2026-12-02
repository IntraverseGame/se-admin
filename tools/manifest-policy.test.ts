import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { findViolations } from "./dependency-allowlist.ts";
import { checkManifestShape, PINNED_VALUES } from "./manifest-policy.ts";
import { repositoryRoot } from "./workspace.ts";

type Json = Record<string, unknown>;
const read = (path: string): string =>
  readFileSync(join(repositoryRoot(), path), "utf8");
const manifest = (): Json & { wireit: Record<string, Json> } =>
  JSON.parse(read("package.json")) as never;
const pins = (): unknown => JSON.parse(read("tools/pinned-commands.json"));

const shape = (json: Json, root = true): string[] =>
  checkManifestShape("package.json", json, root);

/** The findings of the whole dependency check that come from the shape rules. */
const viaCheck = (json: unknown, directory = ""): string[] =>
  findViolations(
    [{ directory, json }],
    { runtime: [], dev: [], workspace: [] },
    "",
    [],
    undefined,
    directory === "" ? pins() : undefined,
  ).filter(
    problem =>
      problem.startsWith("package.json:") &&
      /may hold|env that is not|lost its pinned env|sets "|must be/u.test(
        problem,
      ),
  );

describe("the committed package.json", () => {
  it("meets the shape policy, alone and through the dependency check", () => {
    expect(shape(manifest())).toEqual([]);
    expect(viaCheck(manifest())).toEqual([]);
  });

  it("holds the pinned toolchain values", () => {
    const json = manifest();
    for (const [key, value] of Object.entries(PINNED_VALUES)) {
      expect(json[key]).toEqual(value);
    }
  });
});

describe("a top-level key that steers the toolchain", () => {
  it.each([
    ["devEngines", { runtime: { name: "node", onFail: "download" } }],
    ["volta", { node: "99.0.0" }],
    ["config", { registry: "https://registry.invalid" }],
    ["imports", { "#x": "./x.js" }],
    ["exports", "./x.js"],
    ["bin", { x: "./x.js" }],
    ["publishConfig", { registry: "https://registry.invalid" }],
    ["main", "./x.js"],
    ["workspaces", ["packages/*"]],
    ["sideEffects", false],
    ["somethingNew", true],
  ])("refuses %s", (key, value) => {
    const json = manifest();
    json[key] = value;
    expect(shape(json)).not.toEqual([]);
    expect(viaCheck(json)).not.toEqual([]);
    expect(shape(json, false)).not.toEqual([]);
  });

  it("leaves pnpm settings and overrides to the checks that already name them", () => {
    for (const key of ["pnpm", "overrides", "resolutions"]) {
      const json = manifest();
      json[key] = {};
      expect(shape(json)).toEqual([]);
      const all = findViolations(
        [{ directory: "", json }],
        { runtime: [], dev: [], workspace: [] },
        "",
        [],
        undefined,
        pins(),
      );
      expect(
        all.some(problem => problem.includes(`"${key}" is not allowed`)),
      ).toBe(true);
    }
  });
});

describe("the pinned toolchain values", () => {
  it.each([
    ["type", "commonjs"],
    ["type", undefined],
    ["private", false],
    ["private", undefined],
    ["engines", { node: ">=18.0.0" }],
    ["engines", { node: ">=24.20.0", pnpm: "*" }],
    ["engines", undefined],
    ["packageManager", "pnpm@12.10.1"],
    ["packageManager", "pnpm@11.0.0+sha512.00"],
    ["packageManager", "npm@10.0.0"],
    ["packageManager", undefined],
  ])("refuses %s changed to %j", (key, value) => {
    const json = manifest();
    if (value === undefined) delete json[key];
    else json[key] = value;
    expect(shape(json)).not.toEqual([]);
    expect(viaCheck(json)).not.toEqual([]);
  });

  it("does not demand them of a manifest outside the root", () => {
    expect(shape({ name: "x", version: "1.0.0" }, false)).toEqual([]);
  });
});

describe("the fields of a wireit task", () => {
  it.each([
    ["lint:ts", { NODE_OPTIONS: "--require ./tools/x.js" }],
    ["lint:ts", { NODE_ENV: { external: true } }],
    ["test:tools", {}],
    ["check", { X: "1" }],
    ["build", { NODE_ENV: "production" }],
    ["build", { NODE_ENV: { external: true }, NODE_OPTIONS: "--import x" }],
    ["build", { NODE_ENV: { external: true, default: "x" } }],
    ["build", {}],
  ])("refuses env on %s: %j", (name, env) => {
    const json = manifest();
    (json.wireit[name] as Json)["env"] = env;
    expect(shape(json)).not.toEqual([]);
    expect(viaCheck(json)).not.toEqual([]);
  });

  it("refuses the pinned env of build removed (root only)", () => {
    const json = manifest();
    delete (json.wireit["build"] as Json)["env"];
    expect(shape(json)).not.toEqual([]);
    expect(shape(json, false)).toEqual([]);
  });

  it.each([
    ["service", true],
    ["watch", true],
    ["cwd", "../x"],
    ["triggers", ["x"]],
    ["somethingNew", 1],
  ])("refuses the task field %s", (key, value) => {
    const json = manifest();
    (json.wireit["lint:ts"] as Json)[key] = value;
    expect(shape(json)).not.toEqual([]);
    expect(viaCheck(json)).not.toEqual([]);
  });

  it("refuses a wireit section or task that is not an object", () => {
    const section = manifest();
    (section as Json)["wireit"] = [];
    expect(shape(section)).not.toEqual([]);
    const task = manifest();
    task.wireit["lint:ts"] = "wireit" as never;
    expect(shape(task)).not.toEqual([]);
  });

  it("accepts the fields that only affect wireit's cache (CI starts clean)", () => {
    const json = manifest();
    const task = json.wireit["lint:ts"] as Json;
    task["clean"] = false;
    task["output"] = [];
    task["files"] = ["src/**"];
    task["packageLocks"] = ["pnpm-lock.yaml"];
    expect(shape(json)).toEqual([]);
  });
});
