// Where a file sits in the architecture of ADR-011, and which places may import
// which. Pure functions; no I/O.

export type Layer =
  | "domain"
  | "application"
  | "infrastructure"
  | "presentation";

export type Place =
  | {
      readonly kind:
        | "kernel"
        | "ui"
        | "app"
        | "main"
        | "styles"
        | "public"
        | "tooling";
    }
  | { readonly kind: "layer"; readonly module: string; readonly layer: Layer }
  | { readonly kind: "wire"; readonly module: string }
  | { readonly kind: "module-root"; readonly module: string }
  | { readonly kind: "misplaced"; readonly reason: string };

export type Classified = {
  readonly path: string;
  readonly place: Place;
  readonly test: boolean;
};

// Vitest runs `*.test.*` only, so that is the one test name: a `*.spec.*` file
// would get a test's wider privileges and never run.
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/u;
const SPEC_FILE = /\.spec\.[cm]?[jt]sx?$/u;
const LAYERS: ReadonlySet<string> = new Set([
  "domain",
  "application",
  "infrastructure",
  "presentation",
]);

const isLayer = (name: string): name is Layer => LAYERS.has(name);

const misplaced = (reason: string): Place => ({ kind: "misplaced", reason });

const placeInModules = (parts: readonly string[]): Place => {
  const [, , module, second, ...rest] = parts;
  if (module === undefined || second === undefined) {
    return misplaced("src/modules holds one folder per domain module");
  }
  if (parts.length === 4 && second === "wire.ts") {
    return { kind: "wire", module };
  }
  if (parts.length === 4) {
    return TEST_FILE.test(parts.join("/"))
      ? { kind: "module-root", module }
      : misplaced("a module root holds wire.ts and tests only (ADR-011)");
  }
  if (!isLayer(second)) {
    return misplaced(
      `a module holds domain, application, infrastructure, presentation and wire.ts, not "${second}"`,
    );
  }
  if (rest.length !== 1) {
    return misplaced(`the ${second} layer is flat: no subfolders (ADR-011)`);
  }
  return { kind: "layer", module, layer: second };
};

/** Places a repository-relative POSIX path in the architecture of ADR-011. */
export const classify = (path: string): Classified => {
  const test = TEST_FILE.test(path);
  const parts = path.split("/");
  // public/ ships to the browser as it is: it is browser code, with no imports.
  if (parts[0] === "public") return { path, place: { kind: "public" }, test };
  if (parts[0] !== "src") return { path, place: { kind: "tooling" }, test };
  if (SPEC_FILE.test(path)) {
    return {
      path,
      place: misplaced("name a test *.test.ts: Vitest runs no *.spec.* file"),
      test,
    };
  }
  const [, top, second] = parts;
  let place: Place;
  if (parts.length === 2 && top === "main.tsx") {
    place = { kind: "main" };
  } else if (top === "app" && parts.length > 2) {
    place = { kind: "app" };
  } else if (top === "styles" && parts.length > 2) {
    place = { kind: "styles" };
  } else if (top === "shared" && parts.length > 3 && second === "kernel") {
    place = { kind: "kernel" };
  } else if (top === "shared" && parts.length > 3 && second === "ui") {
    place = { kind: "ui" };
  } else if (top === "shared") {
    place = misplaced("src/shared holds only kernel/ and ui/");
  } else if (top === "modules") {
    place = placeInModules(parts);
  } else {
    place = misplaced(
      "src holds main.tsx and the folders app, modules, shared and styles",
    );
  }
  return { path, place, test };
};

export const describe = (place: Place): string => {
  switch (place.kind) {
    case "layer": {
      return `${place.module} ${place.layer}`;
    }
    case "wire": {
      return `${place.module} wire.ts`;
    }
    case "module-root": {
      return `${place.module} module root`;
    }
    case "misplaced": {
      return "a misplaced file";
    }
    default: {
      return place.kind === "kernel" || place.kind === "ui"
        ? `shared/${place.kind}`
        : place.kind;
    }
  }
};

export const moduleOf = (place: Place): string | undefined =>
  "module" in place ? place.module : undefined;

const layerIn = (place: Place): Layer | undefined =>
  place.kind === "layer" ? place.layer : undefined;

// What each layer of a module may import inside the same module.
const INWARD: Readonly<Record<Layer, readonly Layer[]>> = {
  domain: ["domain"],
  application: ["domain", "application"],
  infrastructure: ["domain", "application", "infrastructure"],
  presentation: ["domain", "application", "presentation"],
};

const WIRE_REACHES: ReadonlySet<Layer> = new Set<Layer>([
  "domain",
  "application",
  "infrastructure",
]);

const isImportable = (place: Place): boolean =>
  place.kind !== "misplaced" &&
  place.kind !== "tooling" &&
  place.kind !== "public";

/** The rule for production code: who may import what. */
const productionMayImport = (source: Place, target: Place): boolean => {
  if (!isImportable(source) || !isImportable(target)) return false;
  if (target.kind === "kernel") return true;
  switch (source.kind) {
    case "ui": {
      return target.kind === "ui";
    }
    case "main": {
      return target.kind === "app" || target.kind === "styles";
    }
    case "app": {
      return (
        target.kind === "app" ||
        target.kind === "ui" ||
        target.kind === "styles" ||
        target.kind === "wire" ||
        layerIn(target) === "presentation"
      );
    }
    case "layer": {
      if (target.kind === "ui") return source.layer === "presentation";
      const reached = layerIn(target);
      return (
        moduleOf(source) === moduleOf(target) &&
        reached !== undefined &&
        INWARD[source.layer].includes(reached)
      );
    }
    case "wire": {
      const reached = layerIn(target);
      return (
        moduleOf(source) === moduleOf(target) &&
        reached !== undefined &&
        WIRE_REACHES.has(reached)
      );
    }
    default: {
      return false;
    }
  }
};

/**
 * Tests may also reach everything of their own module and the shared UI; the
 * app's tests may compose every module.
 */
const testMayImport = (source: Place, target: Place): boolean => {
  if (productionMayImport(source, target)) return true;
  if (!isImportable(source) || !isImportable(target)) return false;
  if (source.kind === "app") return target.kind !== "main";
  if (
    source.kind === "layer" ||
    source.kind === "wire" ||
    source.kind === "module-root"
  ) {
    return target.kind === "ui" || moduleOf(source) === moduleOf(target);
  }
  return false;
};

export const placeAllows = (from: Classified, to: Classified): boolean =>
  from.test
    ? testMayImport(from.place, to.place)
    : productionMayImport(from.place, to.place);
