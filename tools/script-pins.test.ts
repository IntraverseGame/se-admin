import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { findViolations } from "./dependency-allowlist.ts";
import { commandAllowFindings } from "./script-allowlist.ts";
import { checkPinnedCommands } from "./script-pins.ts";
import { checkScriptCommands } from "./script-policy.ts";
import { repositoryRoot } from "./workspace.ts";

type Json = Record<string, unknown>;
const read = (path: string): string =>
  readFileSync(join(repositoryRoot(), path), "utf8");
const manifest = (): Json & {
  scripts: Record<string, string>;
  wireit: Record<string, Json>;
} => JSON.parse(read("package.json")) as never;
const pins = (): Record<string, Json> =>
  JSON.parse(read("tools/pinned-commands.json")) as Record<string, Json>;

const problems = (json: Json, pinned: unknown = pins()): string[] =>
  checkScriptCommands("package.json", json as never, pinned);

const runViolations = (json: unknown, directory = ""): string[] =>
  findViolations(
    [{ directory, json }],
    { runtime: [], dev: [], workspace: [] },
    "",
    [],
    undefined,
    pins(),
  ).filter(problem => /pinned|differs from its pin/u.test(problem));

describe("the committed commands and their pins", () => {
  it("agree: every script, task command and task chain is pinned exactly", () => {
    expect(problems(manifest())).toEqual([]);
  });

  it("pin every wireit command and every script, each with a reason", () => {
    const json = manifest();
    const labels = Object.keys(pins());
    expect(labels).toEqual(
      expect.arrayContaining(
        Object.keys(json.scripts).map(name => `script:${name}`),
      ),
    );
    expect(labels).toEqual(
      expect.arrayContaining(
        Object.entries(json.wireit)
          .filter(([, task]) => "command" in task)
          .map(([name]) => `wireit:${name}`),
      ),
    );
    expect(
      Object.values(pins()).every(pin => String(pin["reason"]).length > 11),
    ).toBe(true);
  });

  it("run through findViolations, which loads the pins for the root manifest only", () => {
    expect(runViolations(manifest())).toEqual([]);
    expect(runViolations({ scripts: { x: "vite" } }).length).toBeGreaterThan(0);
    expect(
      runViolations({ scripts: { x: "vite" } }, "packages/x").length,
    ).toBeGreaterThan(0);
  });
});

describe("a flag edited in a gate script is refused by the pin", () => {
  it.each([
    [
      "lint:ts",
      "oxlint -c tools/lenient.json --no-ignore src && tsx tools/check-source-hygiene.ts",
    ],
    [
      "lint:ts",
      "oxlint -c .oxlintrc.json src && tsx tools/check-source-hygiene.ts",
    ],
    ["lint:ts", "oxlint -c .oxlintrc.json --no-ignore src"],
    ["test:app", "vitest run --config=tools/evil.ts --project app"],
    ["test:tools", "vitest run --project tools --reporter=./x.js"],
    ["build", "vite build --config evil.ts"],
    ["build", "vite build --mode development"],
    ["typecheck:app", "tsc -p tsconfig.json --outDir x"],
    ["typecheck:tools", "tsc -p tsconfig.tools.json --noCheck"],
    ["format:check", "oxfmt --write ."],
    ["check:deps", "tsx tools/check-dependency-allowlist.ts --skip"],
    ["lint:css", 'stylelint --allow-empty-input "**/*.css"'],
  ])("%s as `%s`", (name, command) => {
    const json = manifest();
    (json.wireit[name] as { command: string }).command = command;
    expect(problems(json).join("\n")).toMatch(/differs from its pin/u);
  });

  it("the shape-only judge would let some of these through: the pin is what refuses them", () => {
    for (const command of [
      "vite build --config evil.ts",
      "tsc -p tsconfig.json --noCheck",
      "vitest run --project tools --silent",
    ]) {
      expect(commandAllowFindings(command)).toEqual([]);
    }
  });

  it("a script edited to something else", () => {
    const json = manifest();
    json.scripts["audit"] = "pnpm audit --prod";
    expect(problems(json).join("\n")).toMatch(/differs from its pin/u);
  });
});

describe("the chains of gates are pinned", () => {
  it.each(["check", "lint", "typecheck", "test"])(
    "refuses a gate dropped from the %s task",
    name => {
      const json = manifest();
      (json.wireit[name] as Json)["dependencies"] = (
        (json.wireit[name] as Json)["dependencies"] as string[]
      ).slice(0, -1);
      expect(problems(json).join("\n")).toMatch(
        new RegExp(`deps:${name} differs`, "u"),
      );
    },
  );

  it("refuses a gate added in another place of the chain", () => {
    const json = manifest();
    (json.wireit["check"] as Json)["dependencies"] = (
      (json.wireit["check"] as Json)["dependencies"] as string[]
    ).toReversed();
    expect(problems(json).length).toBeGreaterThan(0);
  });

  it("refuses a chain that appears on an unpinned task", () => {
    const json = manifest();
    json.wireit["build"] = { ...json.wireit["build"], dependencies: ["lint"] };
    expect(problems(json).join("\n")).toMatch(/deps:build is not pinned/u);
  });
});

describe("additions, removals and bad pins", () => {
  it("refuses a new script and a new task command that are not pinned", () => {
    const json = manifest();
    json.scripts["extra"] = "vite";
    json.wireit["extra"] = { command: "vitest run" };
    const text = problems(json).join("\n");
    expect(text).toMatch(/script:extra is not pinned/u);
    expect(text).toMatch(/wireit:extra is not pinned/u);
  });

  it("refuses a stale pin for a script that was removed", () => {
    const json = manifest();
    delete json.scripts["hooks"];
    expect(problems(json).join("\n")).toMatch(
      /script:hooks is pinned but not in/u,
    );
  });

  it.each([
    ["no reason", { command: "vite" }],
    ["a short reason", { command: "vite", reason: "x" }],
    ["no command", { reason: "a reason that is long enough" }],
    [
      "a command that is not text",
      { command: 1, reason: "a reason that is long enough" },
    ],
  ])("refuses a pin with %s", (_name, pin) => {
    const pinned = pins();
    pinned["script:dev"] = pin;
    expect(problems(manifest(), pinned).length).toBeGreaterThan(0);
  });

  it("refuses pins that are not an object", () => {
    expect(checkPinnedCommands("package.json", manifest(), [])).not.toEqual([]);
    expect(checkPinnedCommands("package.json", manifest(), null)).not.toEqual(
      [],
    );
  });
});

describe("the judge refuses a path that leaves the checkout", () => {
  it.each([
    "oxlint -c ../x.json src",
    "oxlint -c .oxlintrc.json ../src",
    "tsc -p ../../tsconfig.json",
    "tsc -p tsconfig.json --outDir=../../x",
    "vitest run --root /tmp",
    "vitest run --root=/tmp",
    "vite build --outDir ../../x",
    "stylelint --config ~/x.json src",
    "stylelint --config=~/x.json src",
    "tsx tools/check-x.ts ../x",
    "oxfmt --check ../",
    "find . -delete",
    "find . -type f -exec rm -rf {} +",
    "find . -name x -type d -not -path '*/node_modules/*' -prune -exec rm -rf {} +",
    "find . -name .wireit -type d -not -path '*/node_modules/*' -prune -exec rm -rf {} + -delete",
    "find .. -name .wireit -type d -not -path '*/node_modules/*' -prune -exec rm -rf {} +",
    "find . -name .wireit -type d -prune -exec rm -rf {} +",
  ])("refuses `%s`", command => {
    expect(commandAllowFindings(command)).not.toEqual([]);
  });

  it.each([
    "oxlint -c .oxlintrc.json --no-ignore src tools public headers.ts",
    "tsc -p tsconfig.tools.json",
    "find . -name .wireit -type d -not -path '*/node_modules/*' -prune -exec rm -rf {} +",
    'stylelint --allow-empty-input --ignore-path .gitignore "**/*.css"',
    "vitest run --project app",
  ])("accepts `%s`", command => {
    expect(commandAllowFindings(command)).toEqual([]);
  });
});
