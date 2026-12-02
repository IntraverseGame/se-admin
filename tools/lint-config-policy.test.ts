import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  EXPECTED_OVERRIDES,
  PLUGIN_PATH,
  RESTRICTED_GLOBALS,
  SECURITY_RULES,
} from "./lint-config-pins.ts";
import { checkLintPolicy } from "./lint-config-policy.ts";
import { checkLintConfig } from "./source-hygiene-files.ts";
import { repositoryRoot } from "./workspace.ts";

type Json = Record<string, unknown>;
const committed = JSON.parse(
  readFileSync(join(repositoryRoot(), ".oxlintrc.json"), "utf8"),
) as Json;
const copy = (): Json => structuredClone(committed);
const rulesOf = (config: Json): Record<string, unknown> =>
  config["rules"] as Record<string, unknown>;
const overridesOf = (config: Json): Json[] => config["overrides"] as Json[];
const firstTestOverride = (config: Json): Json =>
  overridesOf(config).find(
    override =>
      JSON.stringify(override["files"]) ===
      JSON.stringify(["**/*.test.ts", "**/*.test.tsx"]),
  ) as Json;

describe("the committed lint configuration", () => {
  it("meets the pinned policy", () => {
    expect(checkLintPolicy(committed)).toEqual([]);
    expect(checkLintConfig(JSON.stringify(committed))).toEqual([]);
  });

  it("is what the pin describes: every pinned rule exists, in order", () => {
    for (const name of SECURITY_RULES)
      expect(rulesOf(committed)).toHaveProperty(name);
    expect(overridesOf(committed)).toHaveLength(EXPECTED_OVERRIDES.length);
    expect(committed["jsPlugins"]).toEqual([PLUGIN_PATH]);
  });
});

describe("a rule of the security model is relaxed", () => {
  it.each(SECURITY_RULES)(
    "refuses %s turned off, to warn, or removed",
    name => {
      for (const value of ["off", "warn", 0, 1, undefined]) {
        const config = copy();
        if (value === undefined) delete rulesOf(config)[name];
        else rulesOf(config)[name] = value;
        expect(
          checkLintPolicy(config),
          `${name} = ${String(value)}`,
        ).not.toEqual([]);
      }
    },
  );

  it("refuses a security rule that keeps `error` only inside an array of options turned off", () => {
    const config = copy();
    rulesOf(config)["se-admin/import-boundaries"] = ["warn"];
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it.each([
    "typescript/ban-ts-comment",
    "import/no-unassigned-import",
    "oxc/no-barrel-file",
  ])("refuses changed options of %s", name => {
    const config = copy();
    rulesOf(config)[name] = ["error", {}];
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it.each(RESTRICTED_GLOBALS)(
    "refuses %s taken off the restricted globals",
    name => {
      const config = copy();
      const value = rulesOf(config)[
        "eslint/no-restricted-globals"
      ] as unknown[];
      rulesOf(config)["eslint/no-restricted-globals"] = value.filter(
        entry => (entry as { name?: string }).name !== name,
      );
      expect(checkLintPolicy(config)).not.toEqual([]);
    },
  );
});

describe("the settings that make the rules count", () => {
  it("refuses denyWarnings turned off or missing", () => {
    const config = copy();
    (config["options"] as Json)["denyWarnings"] = false;
    expect(checkLintPolicy(config)).not.toEqual([]);
    delete (config["options"] as Json)["denyWarnings"];
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it("refuses reportUnusedDisableDirectives weakened", () => {
    const config = copy();
    (config["options"] as Json)["reportUnusedDisableDirectives"] = "off";
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it.each([
    ["an empty plugin list", []],
    ["another path", ["./tools/lint/other.ts"]],
    ["an added plugin", [PLUGIN_PATH, "./x.ts"]],
    ["an absent list", undefined],
  ])("refuses jsPlugins as %s", (_name, value) => {
    const config = copy();
    if (value === undefined) delete config["jsPlugins"];
    else config["jsPlugins"] = value;
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it.each(["correctness", "suspicious", "pedantic", "perf"])(
    "refuses the category %s turned off",
    category => {
      for (const value of ["off", "warn"]) {
        const config = copy();
        (config["categories"] as Json)[category] = value;
        expect(checkLintPolicy(config)).not.toEqual([]);
      }
      const removed = copy();
      delete (removed["categories"] as Json)[category];
      expect(checkLintPolicy(removed)).not.toEqual([]);
    },
  );

  it("refuses a removed built-in plugin and an added one", () => {
    const config = copy();
    config["plugins"] = (config["plugins"] as string[]).filter(
      name => name !== "react",
    );
    expect(checkLintPolicy(config)).not.toEqual([]);
    const added = copy();
    (added["plugins"] as string[]).push("nextjs");
    expect(checkLintPolicy(added)).not.toEqual([]);
  });

  it.each(["extends", "env", "globals", "settings", "ignorePaths", "root"])(
    "refuses the key %s",
    key => {
      const config = copy();
      config[key] = key === "extends" ? ["./lenient.json"] : {};
      expect(checkLintPolicy(config)).not.toEqual([]);
    },
  );
});

describe("overrides", () => {
  it("refuses an override added, even one that touches no security rule", () => {
    const config = copy();
    overridesOf(config).push({
      files: ["src/x.ts"],
      rules: { "eslint/eqeqeq": "off" },
    });
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it.each(SECURITY_RULES.filter(name => name.startsWith("se-admin/")))(
    "refuses a subtree override that disables %s",
    name => {
      for (const files of [
        ["src/app/**"],
        ["**/*"],
        ["src/modules/*/domain/**"],
      ]) {
        const config = copy();
        overridesOf(config).push({ files, rules: { [name]: "off" } });
        expect(checkLintPolicy(config)).not.toEqual([]);
      }
    },
  );

  it("refuses a pinned override that gains a rule", () => {
    const config = copy();
    (firstTestOverride(config)["rules"] as Json)["se-admin/html-sinks"] = "off";
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it("refuses a pinned override that changes its files", () => {
    const config = copy();
    firstTestOverride(config)["files"] = ["**/*.test.ts", "src/**"];
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it("refuses a pinned override that sets a plugin list or ignore patterns", () => {
    for (const [key, value] of [
      ["jsPlugins", []],
      ["ignorePatterns", ["src/**"]],
      ["plugins", []],
    ] as const) {
      const config = copy();
      firstTestOverride(config)[key] = value;
      expect(checkLintPolicy(config)).not.toEqual([]);
    }
  });

  it("refuses an override removed, reordered, or with a value other than off", () => {
    const removed = copy();
    overridesOf(removed).pop();
    expect(checkLintPolicy(removed)).not.toEqual([]);
    const reordered = copy();
    overridesOf(reordered).reverse();
    expect(checkLintPolicy(reordered)).not.toEqual([]);
    const warned = copy();
    (firstTestOverride(warned)["rules"] as Json)["eslint/no-console"] = "warn";
    expect(checkLintPolicy(warned)).not.toEqual([]);
  });

  it("refuses the restricted-globals override of infrastructure widened", () => {
    const config = copy();
    const infrastructure = overridesOf(config)[0] as Json;
    (infrastructure["rules"] as Json)["eslint/no-restricted-globals"] = "off";
    expect(checkLintPolicy(config)).not.toEqual([]);
    const widened = copy();
    ((overridesOf(widened)[0] as Json)["rules"] as Json)[
      "eslint/no-restricted-globals"
    ] = ["error", { name: "XMLHttpRequest" }];
    expect(checkLintPolicy(widened)).not.toEqual([]);
  });
});

describe("a configuration that cannot be read", () => {
  it("still reports the policy when ignorePatterns is not a list", () => {
    const config = copy();
    config["ignorePatterns"] = "src/**";
    config["jsPlugins"] = [];
    expect(checkLintConfig(JSON.stringify(config)).length).toBeGreaterThan(1);
  });
});
