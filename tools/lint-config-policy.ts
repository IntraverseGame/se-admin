// The lint configuration (.oxlintrc.json) is the policy: the layer and browser
// rules, the security rules and the dependency guard only work while it keeps
// them on. A file-level exclusion is guarded in source-hygiene-files.ts; this
// pins the rest, so a rule switched to "off" or "warn", a plugin removed, a
// category dropped, `denyWarnings` turned off, a second plugin list, or an
// override that exempts a subtree is a finding, not a quiet edit. Adding a rule
// or a stricter setting is always allowed; relaxing one is a reviewed change to
// this file together with the reason.

import {
  CATEGORIES,
  EXACT_RULES,
  EXPECTED_OVERRIDES,
  type ExpectedOverride,
  GLOBALS_RULE,
  PLUGIN_PATH,
  PLUGINS,
  RESTRICTED_GLOBALS,
  SECURITY_RULES,
  TOP_LEVEL_KEYS,
} from "./lint-config-pins.ts";
import { canonicalRuleId, canonicalRules } from "./lint-rule-names.ts";

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);
const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.toSorted().join("\n") === b.toSorted().join("\n");

const severityOf = (value: unknown): unknown =>
  Array.isArray(value) ? value[0] : value;

/** "error" or ["error"]: the plugin's own rules take no options. */
const isBareError = (value: unknown): boolean =>
  value === "error" ||
  (Array.isArray(value) && value.length === 1 && value[0] === "error");

const globalNames = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .slice(1)
        .flatMap(entry => (isRecord(entry) ? [String(entry["name"])] : []))
    : [];

const checkOverride = (
  index: number,
  override: unknown,
  expected: ExpectedOverride,
  report: (message: string) => void,
): void => {
  const where = `overrides[${String(index)}] (${expected.files.join(", ")})`;
  if (!isRecord(override)) {
    report(`${where} is not an object`);
    return;
  }
  for (const key of Object.keys(override)) {
    if (key !== "files" && key !== "rules") {
      report(
        `${where} sets "${key}": an override may hold only files and rules`,
      );
    }
  }
  if (!same(override["files"], expected.files)) {
    report(
      `${where}: the files differ from the pinned list (tools/lint-config-policy.ts)`,
    );
  }
  const found = canonicalRules(
    isRecord(override["rules"]) ? override["rules"] : {},
    where,
  );
  for (const finding of found.findings) report(finding);
  const rules = found.byId;
  const names = [...rules.keys()];
  const wanted = [
    ...(expected.off ?? []),
    ...(expected.globalsWithout === undefined ? [] : [GLOBALS_RULE]),
  ].map(name => canonicalRuleId(name) ?? name);
  if (!sameSet(names, wanted)) {
    report(
      `${where} sets the rules ${names.join(", ") || "(none)"}, not the pinned ${wanted.join(", ")}`,
    );
  }
  for (const name of expected.off ?? []) {
    const id = canonicalRuleId(name) ?? name;
    if (rules.get(id) !== "off")
      report(`${where}: "${id}" must be "off", as pinned`);
  }
  if (expected.globalsWithout !== undefined) {
    const value = rules.get(GLOBALS_RULE);
    const left = RESTRICTED_GLOBALS.filter(
      name => !expected.globalsWithout?.includes(name),
    );
    if (severityOf(value) !== "error" || !sameSet(globalNames(value), left)) {
      report(
        `${where}: the restricted globals must be all but ${expected.globalsWithout.join(", ")}`,
      );
    }
  }
};

/** The findings for the parsed .oxlintrc.json beyond its exclusions. */
export const checkLintPolicy = (config: Json): string[] => {
  const findings: string[] = [];
  const report = (message: string): number => findings.push(message);

  for (const key of Object.keys(config)) {
    if (!TOP_LEVEL_KEYS.has(key)) {
      report(
        `"${key}" is not a key this configuration may set (extends, env, settings and the like change what is linted)`,
      );
    }
  }
  if (
    !sameSet(
      Array.isArray(config["plugins"]) ? config["plugins"].map(String) : [],
      PLUGINS,
    )
  ) {
    report(
      `plugins must be exactly ${PLUGINS.join(", ")}: a removed plugin silently drops its rules`,
    );
  }
  if (!same(config["jsPlugins"], [PLUGIN_PATH])) {
    report(
      `jsPlugins must be exactly ["${PLUGIN_PATH}"]: the layer and browser rules live in that plugin`,
    );
  }
  const categories = isRecord(config["categories"]) ? config["categories"] : {};
  for (const category of CATEGORIES) {
    if (categories[category] !== "error")
      report(`categories.${category} must be "error"`);
  }
  const options = isRecord(config["options"]) ? config["options"] : {};
  if (options["denyWarnings"] !== true) {
    report(
      'options.denyWarnings must be true: a rule set to "warn" would otherwise pass',
    );
  }
  if (options["reportUnusedDisableDirectives"] !== "error") {
    report('options.reportUnusedDisableDirectives must be "error"');
  }

  const found = canonicalRules(
    isRecord(config["rules"]) ? config["rules"] : {},
    "rules",
  );
  for (const finding of found.findings) report(finding);
  const rules = found.byId;
  for (const name of SECURITY_RULES) {
    if (severityOf(rules.get(name)) !== "error") {
      report(
        `rule "${name}" must be "error" (it is part of the security model)`,
      );
    }
  }
  for (const [name, value] of Object.entries(EXACT_RULES)) {
    if (!same(rules.get(name), value)) {
      report(`rule "${name}" must keep its pinned options`);
    }
  }
  // An option can weaken a rule as surely as a lower severity (`allowIndirect`
  // on no-eval, `ignoreRestArgs` on no-explicit-any, `allow` on no-console,
  // `ignoreTypes` on no-cycle...). A security rule that is not pinned whole
  // above is written as "error" or ["error"], with no options at all. The
  // restricted-globals rule carries only names and messages, and its names are
  // pinned below.
  for (const name of SECURITY_RULES) {
    if (name === GLOBALS_RULE || name in EXACT_RULES) continue;
    const value = rules.get(name);
    if (severityOf(value) === "error" && !isBareError(value)) {
      report(
        `rule "${name}" takes no options: an option can switch part of it off; write it as "error"`,
      );
    }
  }
  for (const [name, value] of rules) {
    if (name.startsWith("se-admin/") && !isBareError(value)) {
      report(
        `rule "${name}" takes no options and no other severity: write it as "error"`,
      );
    }
  }
  if (!sameSet(globalNames(rules.get(GLOBALS_RULE)), RESTRICTED_GLOBALS)) {
    report(
      `${GLOBALS_RULE} must list exactly the pinned globals: ${RESTRICTED_GLOBALS.join(", ")}`,
    );
  }

  const overrides = Array.isArray(config["overrides"])
    ? config["overrides"]
    : [];
  if (overrides.length !== EXPECTED_OVERRIDES.length) {
    report(
      `overrides lists ${String(overrides.length)} entries, the pinned list has ${String(EXPECTED_OVERRIDES.length)}: an override relaxes rules for a subtree and is a reviewed change to tools/lint-config-policy.ts`,
    );
  }
  for (const [index, expected] of EXPECTED_OVERRIDES.entries()) {
    if (index < overrides.length)
      checkOverride(index, overrides[index], expected, report);
  }
  return findings;
};
