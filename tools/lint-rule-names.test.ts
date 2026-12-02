import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { checkLintPolicy } from "./lint-config-policy.ts";
import { canonicalRuleId, canonicalRules } from "./lint-rule-names.ts";
import { repositoryRoot } from "./workspace.ts";

type Json = Record<string, unknown>;
const committed = JSON.parse(
  readFileSync(join(repositoryRoot(), ".oxlintrc.json"), "utf8"),
) as Json;
const copy = (): Json => structuredClone(committed);
const rulesOf = (config: Json): Record<string, unknown> =>
  config["rules"] as Record<string, unknown>;
const overridesOf = (config: Json): Json[] => config["overrides"] as Json[];

/** Rewrite `rules` so `entries` come last, in the given order, after the rest. */
const withEntries = (
  rules: Record<string, unknown>,
  drop: readonly string[],
  entries: readonly (readonly [string, unknown])[],
): Record<string, unknown> => {
  const kept = Object.entries(rules).filter(([name]) => !drop.includes(name));
  return Object.fromEntries([...kept, ...entries]);
};

describe("canonicalRuleId", () => {
  it.each([
    ["eslint/no-eval", "eslint/no-eval"],
    ["no-eval", "eslint/no-eval"],
    ["func-style", "eslint/func-style"],
    ["typescript/no-explicit-any", "typescript/no-explicit-any"],
    ["@typescript-eslint/no-explicit-any", "typescript/no-explicit-any"],
    ["typescript-eslint/no-explicit-any", "typescript/no-explicit-any"],
    ["eslint-plugin-react/no-danger", "react/no-danger"],
    ["eslint-plugin-jsx-a11y/alt-text", "jsx-a11y/alt-text"],
    ["eslint-plugin-node/no-process-env", "node/no-process-env"],
    ["import-x/no-cycle", "import/no-cycle"],
    ["eslint-plugin-se-admin/html-sinks", "se-admin/html-sinks"],
    ["se-admin/html-sinks", "se-admin/html-sinks"],
  ])("names %s as %s", (key, id) => {
    expect(canonicalRuleId(key)).toBe(id);
  });

  it.each([
    // Each of these switched a rule off in the pinned oxlint, or is padded.
    "ESLINT/no-eval",
    "SE-ADMIN/html-sinks",
    "/no-eval",
    "eslint//no-eval",
    "eslint/ no-eval",
    "eslint/no-eval ",
    " no-eval",
    "core/no-eval",
    "n/no-process-env",
    "eslint-plugin-n/no-process-env",
    "@se-admin/html-sinks",
    "react/No-Danger",
    "a/b/c",
    "unknown-plugin/no-eval",
    "@scope/pkg/rule",
    "",
    "eslint/",
  ])("cannot name %j", key => {
    expect(canonicalRuleId(key)).toBeUndefined();
  });
});

describe("canonicalRules", () => {
  it("keeps one entry per rule and reports an unnameable key", () => {
    const { byId, findings } = canonicalRules(
      { "eslint/no-eval": "error", "no-console": "off", "x/y": "off" },
      "rules",
    );
    expect([...byId.keys()]).toEqual(["eslint/no-eval", "eslint/no-console"]);
    expect(findings).toHaveLength(1);
  });

  it("reports two spellings of one rule, in either order", () => {
    for (const rules of [
      { "eslint/no-eval": "error", "no-eval": "off" },
      { "no-eval": "off", "eslint/no-eval": "error" },
    ]) {
      const { findings } = canonicalRules(rules, "rules");
      expect(findings).toHaveLength(1);
      expect(findings[0]).toContain("name the same rule");
    }
  });
});

describe("a rule is relaxed through a second spelling", () => {
  it.each([
    ["eslint/no-eval", "no-eval"],
    ["eslint/no-new-func", "no-new-func"],
    ["eslint/no-restricted-globals", "no-restricted-globals"],
    ["typescript/no-explicit-any", "@typescript-eslint/no-explicit-any"],
    ["typescript/no-explicit-any", "typescript-eslint/no-explicit-any"],
    ["react/no-danger", "eslint-plugin-react/no-danger"],
    ["import/no-commonjs", "import-x/no-commonjs"],
    ["se-admin/html-sinks", "eslint-plugin-se-admin/html-sinks"],
  ])(
    "refuses %s followed by an `off` for %s, in both orders",
    (name, alias) => {
      const first = copy();
      const original = rulesOf(first)[name];
      rulesOf(first)[name] = original;
      first["rules"] = withEntries(rulesOf(first), [], [[alias, "off"]]);
      expect(checkLintPolicy(first)).not.toEqual([]);

      const second = copy();
      second["rules"] = withEntries(
        rulesOf(second),
        [name],
        [
          [alias, "off"],
          [name, original],
        ],
      );
      expect(checkLintPolicy(second)).not.toEqual([]);
    },
  );

  it("refuses the alias as the only entry when it is the wrong plugin", () => {
    const config = copy();
    config["rules"] = withEntries(
      rulesOf(config),
      ["eslint/no-eval"],
      [["core/no-eval", "error"]],
    );
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it("accepts an alias spelling used on its own for a pinned rule", () => {
    const config = copy();
    const value = rulesOf(config)["react/no-danger"];
    config["rules"] = withEntries(
      rulesOf(config),
      ["react/no-danger"],
      [["eslint-plugin-react/no-danger", value]],
    );
    expect(checkLintPolicy(config)).toEqual([]);
  });

  it("refuses an upper-case or padded spelling of a rule", () => {
    for (const key of ["ESLINT/no-eval", "eslint/no-eval ", "/no-eval"]) {
      const config = copy();
      rulesOf(config)[key] = "off";
      expect(checkLintPolicy(config)).not.toEqual([]);
    }
  });

  it("refuses a second spelling inside an override", () => {
    const config = copy();
    const override = overridesOf(config).find(entry =>
      Object.keys(entry["rules"] as Json).includes("no-restricted-imports"),
    ) as Json;
    (override["rules"] as Json)["eslint/no-restricted-imports"] = "off";
    expect(checkLintPolicy(config)).not.toEqual([]);
  });

  it("refuses an override that relaxes a security rule through an alias", () => {
    for (const key of ["no-eval", "@typescript-eslint/no-explicit-any"]) {
      const config = copy();
      const override = overridesOf(config).find(
        entry =>
          JSON.stringify(entry["files"]) === JSON.stringify(["tools/**"]),
      ) as Json;
      (override["rules"] as Json)[key] = "off";
      expect(checkLintPolicy(config)).not.toEqual([]);
    }
  });

  it("keeps the pinned override names when they are written as aliases", () => {
    // The committed override writes the bare `no-restricted-imports`; the
    // canonical spelling of the same rule is the same override.
    const config = copy();
    const override = overridesOf(config).find(entry =>
      Object.keys(entry["rules"] as Json).includes("no-restricted-imports"),
    ) as Json;
    const rules = override["rules"] as Json;
    const value = rules["no-restricted-imports"];
    delete rules["no-restricted-imports"];
    rules["eslint/no-restricted-imports"] = value;
    expect(checkLintPolicy(config)).toEqual([]);
  });
});

describe("the plugin's own rules take no options", () => {
  const names = [
    "se-admin/import-boundaries",
    "se-admin/browser-escapes",
    "se-admin/html-sinks",
    "se-admin/embedding-elements",
    "se-admin/remote-urls",
  ];

  it.each(names)("refuses options on %s", name => {
    for (const value of [
      ["error", {}],
      ["error", { x: 1 }],
      ["error", "x"],
    ]) {
      const config = copy();
      rulesOf(config)[name] = value;
      expect(checkLintPolicy(config)).not.toEqual([]);
    }
  });

  it.each(names)("accepts %s written as an array of one", name => {
    const config = copy();
    rulesOf(config)[name] = ["error"];
    expect(checkLintPolicy(config)).toEqual([]);
  });

  it("refuses an extra se-admin rule that is not bare", () => {
    const config = copy();
    rulesOf(config)["se-admin/not-a-real-rule"] = ["warn"];
    expect(checkLintPolicy(config)).not.toEqual([]);
  });
});

const diagnostics = (rules: Record<string, unknown>): string => {
  const directory = mkdtempSync(join(tmpdir(), "se-admin-alias-"));
  try {
    writeFileSync(
      join(directory, "x.ts"),
      'eval("1");\nconst x: any = 1;\nexport { x };\n',
    );
    writeFileSync(
      join(directory, "c.json"),
      JSON.stringify({ categories: { correctness: "off" }, rules }),
    );
    const result = spawnSync(
      join(repositoryRoot(), "node_modules", ".bin", "oxlint"),
      ["-c", "c.json", "--no-ignore", "-f", "unix", "x.ts"],
      { cwd: directory, encoding: "utf8" },
    );
    return result.stdout;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

// The reason for all of the above, proved with the pinned oxlint: an entry for
// the same rule under another spelling silences a rule that the canonical
// entry switched on. If a later oxlint stops doing this, this test fails and
// the alias table in lint-rule-names.ts is worth re-reading.
describe("oxlint reads a second spelling of a rule (why the pin refuses them)", () => {
  it.each([
    ["eslint/no-eval", "no-eval", "no-eval"],
    ["eslint/no-eval", "ESLINT/no-eval", "no-eval"],
    ["eslint/no-eval", "/no-eval", "no-eval"],
    ["eslint/no-eval", "core/no-eval", "no-eval"],
    [
      "typescript/no-explicit-any",
      "@typescript-eslint/no-explicit-any",
      "no-explicit-any",
    ],
    [
      "typescript/no-explicit-any",
      "eslint-plugin-typescript/no-explicit-any",
      "no-explicit-any",
    ],
  ])("%s on, then %s off: %s goes quiet", (canonical, alias, short) => {
    expect(diagnostics({ [canonical]: "error" })).toContain(short);
    expect(diagnostics({ [canonical]: "error", [alias]: "off" })).not.toContain(
      short,
    );
  });
});
