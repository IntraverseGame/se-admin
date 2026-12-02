import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  child,
  children,
  classifyFile,
  identifierName,
  memberName,
  type Node,
  type Rule,
  stringValue,
  unwrap,
} from "./ast.ts";
import { checkSpecifier } from "./boundaries.ts";
import {
  aliasHandlers,
  isImportMeta,
  merge,
  newAliases,
  patternKeys,
} from "./browser-globals.ts";
import {
  browserEscapes,
  embeddingElements,
  remoteUrls,
} from "./browser-rules.ts";
import { htmlSinks } from "./html-sinks.ts";
import type { Policy } from "./packages.ts";

// The `se-admin` oxlint plugin. oxlint's own rules cannot express the layering
// of ADR-011, an allow-list read from a file, or "no innerHTML", so the rules
// that carry the repository's security model live here, as ordinary lint rules
// that fail `pnpm lint`. tools/lint/*.test.ts proves each one against fixtures
// through the repository's own oxlint and configuration.
//
// The plugin API is alpha (not covered by oxlint's semver); oxlint is pinned to
// an exact version and the tests fail when a rule stops firing.

const root = join(import.meta.dirname, "..", "..");

type AllowList = { runtime: string[]; dev: string[] };
type PackageJson = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const loadPolicy = (): Policy => {
  const allowed = JSON.parse(
    readFileSync(join(root, "tools", "allowed-dependencies.json"), "utf8"),
  ) as AllowList;
  const manifest = JSON.parse(
    readFileSync(join(root, "package.json"), "utf8"),
  ) as PackageJson;
  return {
    runtime: new Set(allowed.runtime),
    dev: new Set(allowed.dev),
    dependencies: new Set(Object.keys(manifest.dependencies ?? {})),
    devDependencies: new Set(Object.keys(manifest.devDependencies ?? {})),
  };
};

let cachedPolicy: Policy | undefined;
const policy = (): Policy => {
  cachedPolicy ??= loadPolicy();
  return cachedPolicy;
};

// ---------------------------------------------------------------------------
// se-admin/import-boundaries: layers, modules, packages (ADR-011, ADR-001)
// ---------------------------------------------------------------------------

const importBoundaries: Rule = {
  meta: { type: "problem" },
  create(context) {
    const file = classifyFile(context);
    const refuse = (node: Node, message: string): void => {
      context.report({ node, message });
    };
    const check = (node: Node, specifier: string | undefined): void => {
      if (specifier === undefined) return;
      const message = checkSpecifier(file, specifier, policy());
      if (message !== undefined) refuse(node, message);
    };
    const fromSource = (node: Node): void => {
      const source = child(node, "source");
      if (source !== undefined) check(source, stringValue(source));
    };
    const aliases = newAliases();
    const refuseGlob = (node: Node, name: string): void => {
      refuse(node, `import.meta.${name} is refused: import files by name`);
    };
    return merge(aliasHandlers(aliases), {
      Program(node) {
        if (file.place.kind === "misplaced") {
          refuse(node, `${file.path}: ${file.place.reason}`);
        }
      },
      ImportDeclaration: fromSource,
      ExportAllDeclaration: fromSource,
      ExportNamedDeclaration: fromSource,
      ImportExpression(node) {
        const source = child(node, "source");
        const specifier = stringValue(source);
        if (specifier === undefined) {
          refuse(
            node,
            "import() takes a string literal: no computed specifier",
          );
        } else if (source !== undefined) {
          check(source, specifier);
        }
      },
      TSImportType(node) {
        const source = child(node, "source");
        check(node, stringValue(source));
      },
      TSImportEqualsDeclaration(node) {
        const reference = child(node, "moduleReference");
        if (reference?.type === "TSExternalModuleReference") {
          refuse(node, "import x = require() is CommonJS: use import");
        }
      },
      CallExpression(node) {
        if (identifierName(unwrap(child(node, "callee"))) === "require") {
          refuse(node, "require() is CommonJS: use import");
        }
      },
      MemberExpression(node) {
        const name = memberName(node);
        if (
          isImportMeta(child(node, "object"), aliases) &&
          (name === "glob" || name === "globEager")
        ) {
          refuseGlob(node, name);
        }
      },
      VariableDeclarator(node) {
        const id = child(node, "id");
        if (
          id?.type === "ObjectPattern" &&
          isImportMeta(child(node, "init"), aliases)
        ) {
          for (const { node: property, name } of patternKeys(id)) {
            if (name === "glob" || name === "globEager") {
              refuseGlob(property, name);
            }
          }
        }
      },
      NewExpression(node) {
        // `new URL("./x", import.meta.url)` is Vite's asset import by another
        // name: it bundles a file chosen by a path this plugin never judges.
        const [, base] = children(node, "arguments");
        if (
          file.place.kind !== "tooling" &&
          identifierName(unwrap(child(node, "callee"))) === "URL" &&
          base !== undefined &&
          unwrap(base)?.type === "MemberExpression" &&
          isImportMeta(child(unwrap(base) ?? base, "object"), aliases)
        ) {
          refuse(
            node,
            "new URL(..., import.meta.url) bundles a file by a path nothing judges: import the file by name",
          );
        }
      },
    });
  },
};

export default {
  meta: { name: "se-admin" },
  rules: {
    "import-boundaries": importBoundaries,
    "browser-escapes": browserEscapes,
    "html-sinks": htmlSinks,
    "embedding-elements": embeddingElements,
    "remote-urls": remoteUrls,
  },
};
