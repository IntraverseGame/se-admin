import { posix } from "node:path";

import { checkPackage, type Policy } from "./packages.ts";
import {
  classify,
  type Classified,
  describe,
  moduleOf,
  placeAllows,
} from "./places.ts";

// The rules behind the `se-admin/import-boundaries` lint rule (ADR-011,
// ADR-001). Pure functions: a file path and an import specifier in, a refusal
// message or nothing out. The oxlint plugin in plugin.ts only feeds them.
//
// Every relative and alias specifier is resolved to a real path under src/
// before it is judged, so `../..`, `./..` and `@/a/../b` cannot be used to
// walk around a layer rule. Every bare specifier must be a package that is
// both on tools/allowed-dependencies.json and declared in package.json.

const segmentsAreCanonical = (rest: string): boolean =>
  rest.split("/").every(segment => segment !== "." && segment !== "..");

type Resolution = { readonly target: string } | { readonly problem: string };

const resolveAlias = (specifier: string): Resolution => {
  const rest = specifier.slice(2);
  if (rest === "" || !segmentsAreCanonical(rest)) {
    return {
      problem: `"${specifier}" has dot segments: write the path without . or ..`,
    };
  }
  return { target: posix.join("src", rest) };
};

const resolveRelative = (
  file: string,
  specifier: string,
  inSource: boolean,
): Resolution => {
  let rest = specifier;
  let climbs = 0;
  if (rest === "." || rest === "..") {
    return { problem: `"${specifier}" names a folder: import a file` };
  }
  if (rest.startsWith("./")) {
    rest = rest.slice(2);
    if (rest.startsWith("..")) {
      return {
        problem: `"${specifier}" has dot segments after its first step: write the path without them`,
      };
    }
  }
  while (rest.startsWith("../")) {
    rest = rest.slice(3);
    climbs += 1;
  }
  if (rest === "" || !segmentsAreCanonical(rest)) {
    return {
      problem: `"${specifier}" has dot segments after its first step: write the path without them`,
    };
  }
  if (inSource && climbs > 1) {
    return {
      problem: `"${specifier}" climbs more than one folder: use the @/ alias`,
    };
  }
  const target = posix.join(posix.dirname(file), specifier);
  if (target.startsWith("..") || posix.isAbsolute(target)) {
    return { problem: `"${specifier}" leaves the repository` };
  }
  return { target };
};

const checkLocal = (
  file: Classified,
  specifier: string,
  kind: "alias" | "relative",
): string | undefined => {
  const inSource = file.place.kind !== "tooling";
  const resolved =
    kind === "alias"
      ? resolveAlias(specifier)
      : resolveRelative(file.path, specifier, inSource);
  if ("problem" in resolved) return resolved.problem;
  if (!inSource) return undefined;
  const target = classify(resolved.target);
  if (target.place.kind === "tooling") {
    return `"${specifier}" resolves outside src/`;
  }
  if (target.place.kind === "misplaced") {
    return `"${specifier}": ${target.place.reason}`;
  }
  if (target.test && !file.test) {
    return `"${specifier}" is a test file: production code never imports one`;
  }
  if (placeAllows(file, target)) return undefined;
  if (
    moduleOf(file.place) !== undefined &&
    moduleOf(target.place) !== undefined &&
    moduleOf(file.place) !== moduleOf(target.place)
  ) {
    return `modules never import each other: ${describe(file.place)} cannot import ${describe(target.place)} (ADR-011)`;
  }
  return `${describe(file.place)} must not import ${describe(target.place)} (ADR-011)`;
};

export const checkSpecifier = (
  file: Classified,
  specifier: string,
  policy: Policy,
): string | undefined => {
  if (specifier === "") return "an empty import specifier";
  // Vite treats `?raw`, `?url`, `?worker` and `?inline` as instructions to turn
  // a file into a string, a URL or a worker. No suffix is allowed anywhere:
  // import the file itself (ADR-011).
  if (specifier.includes("?") || specifier.includes("#")) {
    return `"${specifier}" has a query or fragment suffix (?raw, ?url, ?worker, ?inline): import the file itself`;
  }
  if (
    specifier === "." ||
    specifier.startsWith("./") ||
    specifier.startsWith("../") ||
    specifier === ".."
  ) {
    return checkLocal(file, specifier, "relative");
  }
  if (specifier.startsWith("@/")) return checkLocal(file, specifier, "alias");
  return checkPackage(file, specifier, policy);
};
