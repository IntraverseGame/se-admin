// What tools/lint-config-policy.ts pins in .oxlintrc.json: the plugins, the
// categories, the security rules, the restricted globals and every override.
// Relaxing one is an edit of this file, with the reason, in a reviewed change.

export const PLUGIN_PATH = "./tools/lint/plugin.ts";
export const TOP_LEVEL_KEYS: ReadonlySet<string> = new Set([
  "$schema",
  "plugins",
  "categories",
  "ignorePatterns",
  "options",
  "rules",
  "overrides",
  "jsPlugins",
]);
export const PLUGINS: readonly string[] = [
  "typescript",
  "import",
  "oxc",
  "unicorn",
  "promise",
  "node",
  "vitest",
  "react",
  "jsx-a11y",
];
export const CATEGORIES: readonly string[] = [
  "correctness",
  "suspicious",
  "pedantic",
  "perf",
];

/** The rules that carry the security model: each must stay at "error". */
export const SECURITY_RULES: readonly string[] = [
  "se-admin/import-boundaries",
  "se-admin/browser-escapes",
  "se-admin/html-sinks",
  "se-admin/embedding-elements",
  "se-admin/remote-urls",
  "eslint/no-eval",
  "eslint/no-new-func",
  "eslint/no-implied-eval",
  "eslint/no-script-url",
  "eslint/no-alert",
  "eslint/no-console",
  "eslint/no-debugger",
  "eslint/no-proto",
  "eslint/no-caller",
  "eslint/no-extend-native",
  "eslint/no-new-wrappers",
  "eslint/no-restricted-globals",
  "typescript/ban-ts-comment",
  "typescript/no-explicit-any",
  "typescript/no-implied-eval",
  "typescript/no-non-null-assertion",
  "typescript/no-require-imports",
  "typescript/no-var-requires",
  "import/no-cycle",
  "import/no-commonjs",
  "import/no-dynamic-require",
  "import/no-amd",
  "import/no-webpack-loader-syntax",
  "import/no-absolute-path",
  "import/no-self-import",
  "import/no-unassigned-import",
  "node/no-process-env",
  "oxc/no-barrel-file",
  "react/no-danger",
  "react/no-danger-with-children",
  "react/jsx-no-target-blank",
  "react/jsx-no-script-url",
  "react/iframe-missing-sandbox",
  "react/no-unsafe",
  "react/rules-of-hooks",
  "react/exhaustive-deps",
  "vitest/no-focused-tests",
  "vitest/no-disabled-tests",
];

/** Rules whose whole value (severity and options) is pinned. */
export const EXACT_RULES: Readonly<Record<string, unknown>> = {
  "typescript/ban-ts-comment": [
    "error",
    {
      "ts-expect-error": true,
      "ts-ignore": true,
      "ts-nocheck": true,
      "ts-check": false,
    },
  ],
  "import/no-unassigned-import": [
    "error",
    { allow: ["**/*.css", "@testing-library/jest-dom/vitest"] },
  ],
  "oxc/no-barrel-file": ["error", { threshold: 0 }],
};

/** The globals the app may not touch (specs/security/browser-and-data.md). */
export const RESTRICTED_GLOBALS: readonly string[] = [
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "fetch",
  "location",
  "open",
  "require",
  "caches",
  "cookieStore",
  "Worker",
  "SharedWorker",
];
export const GLOBALS_RULE = "eslint/no-restricted-globals";

export type ExpectedOverride = {
  readonly files: readonly string[];
  /** Rules switched off for these files. */
  readonly off?: readonly string[];
  /** The restricted-globals list for these files: all but these names. */
  readonly globalsWithout?: readonly string[];
};

/**
 * Every override, in order, and nothing else: where the rules are relaxed, for
 * which files, and which rules. A new override, or a rule added to one, is a
 * reviewed change here.
 */
export const EXPECTED_OVERRIDES: readonly ExpectedOverride[] = [
  { files: ["src/modules/*/infrastructure/**"], globalsWithout: ["fetch"] },
  { files: ["public/theme-init.js"], globalsWithout: ["localStorage"] },
  {
    files: [
      "src/app/wire.ts",
      "vitest.setup.ts",
      "**/*.test.ts",
      "**/*.test.tsx",
    ],
    off: [GLOBALS_RULE],
  },
  {
    files: ["tools/**", "vite.config.ts", "vitest.config.ts", "headers.ts"],
    off: ["eslint/no-console"],
  },
  {
    files: ["**/*.test.ts", "**/*.test.tsx"],
    off: [
      "eslint/no-console",
      "no-restricted-imports",
      "typescript/no-non-null-assertion",
      "eslint/require-unicode-regexp",
      "vitest/no-conditional-in-test",
      "unicorn/no-useless-undefined",
      "eslint/no-useless-concat",
    ],
  },
  {
    files: ["vitest.setup.ts"],
    off: ["eslint/require-unicode-regexp", "unicorn/no-useless-undefined"],
  },
  { files: ["src/main.tsx"], off: ["eslint/no-duplicate-imports"] },
  { files: ["tools/**"], off: ["node/no-process-env"] },
  {
    files: ["tools/commit-msg-hook.test.ts"],
    off: ["vitest/expect-expect", "vitest/no-conditional-expect"],
  },
  { files: ["src/shared/ui/card.tsx"], off: ["jsx-a11y/heading-has-content"] },
  { files: ["tools/lint/*.test.ts"], off: ["eslint/max-lines"] },
];
