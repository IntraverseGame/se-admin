// oxlint reads one rule under many spellings and lets a later or an alias
// entry override the canonical one. Probed with the pinned oxlint: a bare
// `no-eval`, `@typescript-eslint/...`, `eslint-plugin-react/...`, `n/...`, `core/...`,
// an upper-case plugin name and even an empty plugin name (`/no-eval`) all
// switch off the rule that `eslint/no-eval: "error"` switched on. So the pin
// cannot judge a key by its text: this module gives every `rules` key one
// canonical id, and refuses a key it cannot name and two keys that name the
// same rule.

/** The plugin names (as oxlint prints them) the configuration may use. */
export const CANONICAL_PLUGINS: ReadonlySet<string> = new Set([
  "eslint",
  "typescript",
  "import",
  "oxc",
  "unicorn",
  "promise",
  "node",
  "vitest",
  "react",
  "jsx-a11y",
  "se-admin",
]);

/**
 * Spellings oxlint maps onto a canonical plugin, each verified by running the
 * pinned oxlint with the alias as the only entry for a rule (the rule fired).
 * `n`, `eslint-plugin-n`, `core` and `@se-admin` are left out on purpose: they
 * switch a rule off but do not switch one on, so a policy that read them as the
 * canonical rule would pass a rule oxlint never runs. They are refused as
 * unknown.
 */
const PREFIX_ALIASES: Readonly<Record<string, string>> = {
  "@typescript-eslint": "typescript",
  "typescript-eslint": "typescript",
  "eslint-plugin-typescript": "typescript",
  "import-x": "import",
  "eslint-plugin-import": "import",
  "eslint-plugin-import-x": "import",
  "eslint-plugin-oxc": "oxc",
  "eslint-plugin-unicorn": "unicorn",
  "eslint-plugin-promise": "promise",
  "eslint-plugin-node": "node",
  "eslint-plugin-vitest": "vitest",
  "eslint-plugin-react": "react",
  "eslint-plugin-jsx-a11y": "jsx-a11y",
  "eslint-plugin-eslint": "eslint",
  "eslint-plugin-se-admin": "se-admin",
};

/** The rule name part: lower-case words, digits and hyphens only. */
const RULE_NAME = /^[a-z][a-z0-9-]*$/u;

/**
 * The canonical id (`plugin/rule`) for a `rules` key, or undefined when the key
 * is not a spelling the policy can name: an unknown plugin, an upper-case or
 * padded name, an empty plugin, a nested path.
 */
export const canonicalRuleId = (key: string): string | undefined => {
  const slash = key.lastIndexOf("/");
  const prefix = slash === -1 ? "eslint" : key.slice(0, slash);
  const rule = slash === -1 ? key : key.slice(slash + 1);
  if (!RULE_NAME.test(rule)) return undefined;
  if (CANONICAL_PLUGINS.has(prefix)) return `${prefix}/${rule}`;
  const plugin = PREFIX_ALIASES[prefix];
  return plugin === undefined ? undefined : `${plugin}/${rule}`;
};

export type CanonicalRules = {
  readonly byId: ReadonlyMap<string, unknown>;
  readonly findings: readonly string[];
};

/**
 * Every rule of a `rules` object under its canonical id. A key that cannot be
 * named, and two keys for one rule, are findings: the entry that wins in oxlint
 * is not the one the pin would read.
 */
export const canonicalRules = (
  rules: Record<string, unknown>,
  where: string,
): CanonicalRules => {
  const byId = new Map<string, unknown>();
  const owner = new Map<string, string>();
  const findings: string[] = [];
  for (const [key, value] of Object.entries(rules)) {
    const id = canonicalRuleId(key);
    if (id === undefined) {
      findings.push(
        `${where}: the rule key ${JSON.stringify(key)} is not a spelling the policy can name (unknown plugin or padded, upper-case or nested name); oxlint may still read it as another rule`,
      );
      continue;
    }
    const earlier = owner.get(id);
    if (earlier !== undefined) {
      findings.push(
        `${where}: ${JSON.stringify(earlier)} and ${JSON.stringify(key)} name the same rule (${id}); one of them overrides the other in oxlint, so only one spelling may be present`,
      );
      continue;
    }
    owner.set(id, key);
    byId.set(id, value);
  }
  return { byId, findings };
};
