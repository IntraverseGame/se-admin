// Stylelint checks correctness and the project's constraints only. oxfmt owns
// formatting. No shared config package: every rule is explicit (ADR-001 keeps
// the dependency list small). The colour rules are the design-system gate:
// colour literals live in tokens.css only (specs/design-system/tokens.md).

/** @type {import("stylelint").Config} */
export default {
  ignoreFiles: ["**/dist/**", "**/.wireit/**", "**/node_modules/**"],
  reportInvalidScopeDisables: true,
  reportNeedlessDisables: true,
  rules: {
    // Unknown or invalid things. Tailwind v4's at-rules are allowed by name.
    "property-no-unknown": true,
    "at-rule-no-unknown": [
      true,
      {
        ignoreAtRules: [
          "theme",
          "custom-variant",
          "source",
          "utility",
          "variant",
          "plugin",
          "config",
          "apply",
        ],
      },
    ],
    "selector-pseudo-class-no-unknown": true,
    "selector-pseudo-element-no-unknown": true,
    "selector-type-no-unknown": true,
    "unit-no-unknown": true,
    "function-no-unknown": true,
    "media-feature-name-no-unknown": true,
    "media-query-no-invalid": true,
    "color-no-invalid-hex": true,
    "custom-property-no-missing-var-function": true,
    "function-calc-no-unspaced-operator": true,
    "named-grid-areas-no-invalid": true,
    "string-no-newline": true,
    "no-invalid-double-slash-comments": true,
    "no-invalid-position-at-import-rule": true,
    "no-irregular-whitespace": true,

    // Duplicates and dead code.
    "no-duplicate-selectors": true,
    "no-duplicate-at-import-rules": true,
    "no-descending-specificity": true,
    "declaration-block-no-duplicate-properties": true,
    "declaration-block-no-duplicate-custom-properties": true,
    "declaration-block-no-shorthand-property-overrides": true,
    "keyframe-block-no-duplicate-selectors": true,
    "font-family-no-duplicate-names": true,
    "font-family-no-missing-generic-family-keyword": true,
    "block-no-empty": true,
    "comment-no-empty": true,

    // Project constraints.
    "declaration-no-important": true,
    "keyframe-declaration-no-important": true,
    // No remote stylesheet, font, or image: the CSP forbids them. Relative URLs
    // and data: URLs only. `tools/check-design-rules.ts` also checks @import.
    "function-url-scheme-allowed-list": [
      ["data"],
      {
        message:
          "Only same-origin relative URLs and data: URLs are allowed; the CSP forbids remote resources.",
      },
    ],
    "function-url-no-scheme-relative": true,
    // Colour lives in tokens.css only: no hex literal and no colour function
    // anywhere else (the override below lifts it for that one file).
    "color-no-hex": [
      true,
      {
        message:
          "Use a design token, not a colour literal (specs/design-system/tokens.md).",
      },
    ],
    "function-disallowed-list": [
      [
        "rgb",
        "rgba",
        "hsl",
        "hsla",
        "hwb",
        "lab",
        "lch",
        "oklab",
        "oklch",
        "color",
      ],
      {
        message:
          "Use a design token, not a colour function (specs/design-system/tokens.md).",
      },
    ],
    "property-no-vendor-prefix": true,
    "value-no-vendor-prefix": true,
    "selector-no-vendor-prefix": true,
    "at-rule-no-vendor-prefix": true,
    "media-feature-name-no-vendor-prefix": true,
  },
  overrides: [
    {
      files: ["**/styles/tokens.css"],
      rules: { "color-no-hex": null, "function-disallowed-list": null },
    },
  ],
};
