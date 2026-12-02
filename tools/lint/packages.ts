import { builtinModules } from "node:module";

import { type Classified, describe, type Place } from "./places.ts";

export type Policy = {
  /** Packages the browser bundle may use (allow-list `runtime`). */
  readonly runtime: ReadonlySet<string>;
  /** Packages tests and tooling may also use (allow-list `dev`). */
  readonly dev: ReadonlySet<string>;
  /** `dependencies` of package.json. */
  readonly dependencies: ReadonlySet<string>;
  /** `devDependencies` of package.json. */
  readonly devDependencies: ReadonlySet<string>;
};

// Packages that may not enter the repository, whatever the allow-list says,
// with the reason shown to the author. New entries are cheap; removing one is
// a decision (ADR-001).
const DENIED: ReadonlyMap<string, string> = new Map([
  ["axios", "use fetch in an infrastructure adapter"],
  ["node-fetch", "use fetch in an infrastructure adapter"],
  ["cross-fetch", "use fetch in an infrastructure adapter"],
  ["isomorphic-fetch", "use fetch in an infrastructure adapter"],
  ["whatwg-fetch", "use fetch in an infrastructure adapter"],
  ["got", "use fetch in an infrastructure adapter"],
  ["superagent", "use fetch in an infrastructure adapter"],
  ["request", "deprecated, and use fetch in an infrastructure adapter"],
  ["moment", "use Intl and the shared kernel formatters"],
  ["moment-timezone", "use Intl and the shared kernel formatters"],
  ["lodash", "write the few lines, or use the standard library"],
  ["lodash-es", "write the few lines, or use the standard library"],
  ["underscore", "write the few lines, or use the standard library"],
  ["ramda", "write the few lines, or use the standard library"],
  ["jquery", "the DOM is owned by React"],
  ["zepto", "the DOM is owned by React"],
  ["marked", "renders HTML from text: not without a sanitising decision"],
  ["showdown", "renders HTML from text: not without a sanitising decision"],
  ["markdown-it", "renders HTML from text: not without a sanitising decision"],
  [
    "html-react-parser",
    "turns strings into elements: not without a sanitising decision",
  ],
  ["vm2", "sandbox escapes; never evaluate strings"],
  ["safe-eval", "never evaluate strings"],
  ["eval", "never evaluate strings"],
  ["static-eval", "never evaluate strings"],
  ["bootstrap", "the design system is Tailwind and Base UI (DESIGN.md)"],
  ["antd", "the design system is Tailwind and Base UI (DESIGN.md)"],
  ["react-bootstrap", "the design system is Tailwind and Base UI (DESIGN.md)"],
  ["styled-components", "no CSS-in-JS runtime: styles are Tailwind and tokens"],
  ["goober", "no CSS-in-JS runtime: styles are Tailwind and tokens"],
  ["styled-jsx", "no CSS-in-JS runtime: styles are Tailwind and tokens"],
  ["scriptjs", "no remote script loader: the CSP allows 'self' scripts only"],
  [
    "load-script",
    "no remote script loader: the CSP allows 'self' scripts only",
  ],
  ["requirejs", "no remote script loader: the CSP allows 'self' scripts only"],
  ["systemjs", "no remote script loader: the CSP allows 'self' scripts only"],
  ["jsonp", "no remote script loader: the CSP allows 'self' scripts only"],
  ["crypto-js", "use Web Crypto; no crypto polyfill"],
  ["crypto-browserify", "use Web Crypto; no crypto polyfill"],
  ["sjcl", "use Web Crypto; no crypto polyfill"],
  ["buffer", "no Node polyfill in the browser bundle"],
  ["process", "no Node polyfill in the browser bundle"],
  ["util", "no Node polyfill in the browser bundle"],
  ["stream-browserify", "no Node polyfill in the browser bundle"],
  ["core-js", "the target browsers need no polyfill"],
]);

const DENIED_SCOPES: ReadonlyMap<string, string> = new Map([
  ["@mui", "the design system is Tailwind and Base UI (DESIGN.md)"],
  ["@chakra-ui", "the design system is Tailwind and Base UI (DESIGN.md)"],
  ["@mantine", "the design system is Tailwind and Base UI (DESIGN.md)"],
  ["@radix-ui", "Base UI is the headless layer (DESIGN.md)"],
  ["@headlessui", "Base UI is the headless layer (DESIGN.md)"],
  ["@ark-ui", "Base UI is the headless layer (DESIGN.md)"],
  ["@emotion", "no CSS-in-JS runtime: styles are Tailwind and tokens"],
  ["@stitches", "no CSS-in-JS runtime: styles are Tailwind and tokens"],
  ["@linaria", "no CSS-in-JS runtime: styles are Tailwind and tokens"],
  ["@vanilla-extract", "no CSS-in-JS runtime: styles are Tailwind and tokens"],
]);

const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/iu;
const NODE_BUILTINS: ReadonlySet<string> = new Set(builtinModules);

/** `@scope/name/sub/path` becomes `@scope/name`; `name/sub` becomes `name`. */
export const packageName = (specifier: string): string => {
  const parts = specifier.split("/");
  return specifier.startsWith("@")
    ? parts.slice(0, 2).join("/")
    : (parts[0] ?? specifier);
};

// Packages a layer of the browser bundle may use. Everything else in that
// place is refused, however well it is allow-listed: the domain and application
// layers are pure TypeScript, an adapter is plain platform code, and only UI
// code touches the UI libraries (ADR-011). Widening a row is a spec change.
const UI_PACKAGES: ReadonlySet<string> = new Set([
  "react",
  "@base-ui/react",
  "lucide-react",
  "class-variance-authority",
  "clsx",
  "tailwind-merge",
]);

const packagesForPlace = (place: Place): ReadonlySet<string> | "runtime" => {
  switch (place.kind) {
    case "ui": {
      return UI_PACKAGES;
    }
    case "app":
    case "main": {
      return "runtime";
    }
    case "layer": {
      return place.layer === "presentation" ? "runtime" : new Set<string>();
    }
    default: {
      return new Set<string>();
    }
  }
};

/**
 * A package subpath is plain names: `react/x/y`. `.`, `..`, empty segments,
 * backslashes and escapes would let `react/../../modules/a/domain/b.ts` name a
 * file of this repository through the package's name.
 */
const subpathProblem = (bare: string, name: string): boolean => {
  const rest = bare.slice(name.length);
  if (rest === "") return false;
  if (!rest.startsWith("/")) return true;
  return rest
    .slice(1)
    .split("/")
    .some(
      segment =>
        segment === "" ||
        segment === "." ||
        segment === ".." ||
        /[\\%?#]/u.test(segment),
    );
};

export const checkPackage = (
  file: Classified,
  specifier: string,
  policy: Policy,
): string | undefined => {
  const browser = file.place.kind !== "tooling" && !file.test;
  const bare = specifier.startsWith("node:") ? specifier.slice(5) : specifier;
  const name = packageName(bare);
  if (!NODE_BUILTINS.has(name) && !PACKAGE_NAME.test(name)) {
    return `"${specifier}" is not a package: URL, data:, blob: and absolute imports are refused`;
  }
  if (subpathProblem(bare, name)) {
    return `"${specifier}" has a package subpath with dot, empty or escaped segments: name the file the package exports`;
  }
  const denial =
    DENIED.get(name) ?? DENIED_SCOPES.get(name.split("/")[0] ?? name);
  if (denial !== undefined) {
    return `${name} is refused: ${denial}. A dependency needs an ADR (ADR-001, skill add-a-dependency).`;
  }
  if (specifier.startsWith("node:") || NODE_BUILTINS.has(name)) {
    return browser
      ? `${specifier} is a Node built-in: browser code cannot use it`
      : undefined;
  }
  const allowed = browser
    ? policy.runtime
    : new Set([...policy.runtime, ...policy.dev]);
  if (!allowed.has(name)) {
    return `${name} is not on tools/allowed-dependencies.json (ADR-001, skill add-a-dependency)`;
  }
  const declared = browser
    ? policy.dependencies
    : new Set([...policy.dependencies, ...policy.devDependencies]);
  if (!declared.has(name)) {
    return `${name} is on the allow-list but not declared in package.json`;
  }
  if (browser) {
    const permitted = packagesForPlace(file.place);
    if (permitted !== "runtime" && !permitted.has(name)) {
      return `${describe(file.place)} imports no ${name}: this place may use ${permitted.size === 0 ? "no package" : [...permitted].join(", ")} (ADR-011)`;
    }
  }
  return undefined;
};

/** The refusal for importing `specifier` from `path`, or undefined. */
