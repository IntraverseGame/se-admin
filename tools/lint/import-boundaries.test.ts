import { describe, expect, it } from "vitest";

import { type Finding, findingsOf, lintFixtures } from "./fixtures.ts";

// ADR-011 draws the layers of every module and the direction of the imports;
// ADR-001 allows only listed packages. The `se-admin/import-boundaries` rule
// enforces both. Each case is a fixture file at a real path with one import (or
// one statement), linted by the repository's own oxlint and configuration. A
// case that is "refused" must raise the rule; an "allowed" one must not.

const RULE = "se-admin(import-boundaries)";

type Case = {
  readonly file: string;
  readonly source: string;
  readonly refused: boolean;
  readonly why: string;
};

const M = "src/modules/orders";
const imports = (
  file: string,
  specifiers: readonly string[],
  refused: boolean,
  why: string,
): Case[] =>
  specifiers.map(specifier => ({
    file,
    source: `import "${specifier.replaceAll("\\", "\\\\")}";\n`,
    refused,
    why,
  }));

const cases: readonly Case[] = [
  // domain: pure TypeScript, inward only
  ...imports(
    `${M}/domain/order.ts`,
    ["./money.ts", "@/shared/kernel/format.ts"],
    false,
    "domain may use itself and shared/kernel",
  ),
  ...imports(
    `${M}/domain/order.ts`,
    ["react", "@tanstack/react-query", "clsx", "lucide-react"],
    true,
    "domain imports no package",
  ),
  ...imports(
    `${M}/domain/order.ts`,
    [
      "../application/ports.ts",
      "../infrastructure/http.ts",
      "../presentation/view.tsx",
      "../wire.ts",
    ],
    true,
    "domain imports no outer layer",
  ),
  ...imports(
    `${M}/domain/order.ts`,
    [
      "@/modules/billing/domain/invoice.ts",
      "../../billing/domain/invoice.ts",
      "../billing/domain/invoice.ts",
      "@/modules/billing/wire.ts",
    ],
    true,
    "modules never import each other",
  ),
  ...imports(
    `${M}/domain/order.ts`,
    [
      "@/shared/ui/button.tsx",
      "@/app/wire.ts",
      "@/main.tsx",
      "../../../app/wire.ts",
      "@/styles/index.css",
    ],
    true,
    "domain imports no UI, no app",
  ),
  // path traversal cannot walk around a rule
  ...imports(
    `${M}/domain/order.ts`,
    [
      "./../application/ports.ts",
      "../domain/../application/ports.ts",
      "./../../billing/domain/invoice.ts",
      "@/shared/kernel/../../modules/billing/domain/invoice.ts",
      "@/shared/kernel/../ui/button.tsx",
      "./a/../b.ts",
      "@/./shared/kernel/format.ts",
    ],
    true,
    "dot segments are refused",
  ),
  // tests are never imported by production code
  ...imports(
    `${M}/domain/order.ts`,
    [
      "./order.test.ts",
      "@/shared/kernel/format.test.ts",
      "./foo.spec.ts",
      "../application/x.test.tsx",
    ],
    true,
    "a test file is never imported",
  ),
  // application: domain and ports
  ...imports(
    `${M}/application/place-order.ts`,
    ["../domain/order.ts", "./ports.ts", "@/shared/kernel/format.ts"],
    false,
    "application imports domain, itself and the kernel",
  ),
  ...imports(
    `${M}/application/place-order.ts`,
    ["react", "@tanstack/react-query"],
    true,
    "application imports no package",
  ),
  ...imports(
    `${M}/application/place-order.ts`,
    ["../infrastructure/http.ts", "../presentation/view.tsx", "../wire.ts"],
    true,
    "application depends on a port, not an outer layer",
  ),
  ...imports(
    `${M}/application/place-order.ts`,
    [
      "@/modules/billing/wire.ts",
      "../../billing/domain/invoice.ts",
      "@/app/wire.ts",
      "@/shared/ui/button.tsx",
    ],
    true,
    "application imports no other module, no app, no UI",
  ),
  // infrastructure: implements ports
  ...imports(
    `${M}/infrastructure/http.ts`,
    [
      "../application/ports.ts",
      "../domain/order.ts",
      "./other.ts",
      "@/shared/kernel/format.ts",
    ],
    false,
    "infrastructure implements application ports",
  ),
  ...imports(
    `${M}/infrastructure/http.ts`,
    ["react", "lucide-react", "@tanstack/react-query", "@base-ui/react/button"],
    true,
    "infrastructure holds no UI and no UI library",
  ),
  ...imports(
    `${M}/infrastructure/http.ts`,
    [
      "../presentation/view.tsx",
      "../wire.ts",
      "@/modules/billing/infrastructure/x.ts",
      "../../billing/infrastructure/x.ts",
      "@/app/wire.ts",
      "@/shared/ui/button.tsx",
    ],
    true,
    "infrastructure imports no outer layer, no other module, no UI",
  ),
  // presentation: UI, through the use cases the app provides
  ...imports(
    `${M}/presentation/view.tsx`,
    [
      "../domain/order.ts",
      "../application/ports.ts",
      "./other.tsx",
      "@/shared/ui/button.tsx",
      "@/shared/kernel/format.ts",
      "react",
      "lucide-react",
      "@tanstack/react-query",
      "@base-ui/react/button",
    ],
    false,
    "presentation may use domain, application, shared and UI libraries",
  ),
  ...imports(
    `${M}/presentation/view.tsx`,
    ["../infrastructure/http.ts", "../wire.ts"],
    true,
    "presentation never reaches an adapter or the wiring",
  ),
  ...imports(
    `${M}/presentation/view.tsx`,
    [
      "@/modules/billing/presentation/x.tsx",
      "../../billing/presentation/x.tsx",
      "@/app/router.tsx",
      "@/app/wire.ts",
      "@/main.tsx",
    ],
    true,
    "presentation never imports another module or the app",
  ),
  // wire.ts: builds use cases from its own layers
  ...imports(
    `${M}/wire.ts`,
    [
      "./domain/order.ts",
      "./application/place-order.ts",
      "./infrastructure/http.ts",
      "@/shared/kernel/format.ts",
    ],
    false,
    "wire builds from its own layers",
  ),
  ...imports(
    `${M}/wire.ts`,
    ["./presentation/view.tsx", "react", "@tanstack/react-query"],
    true,
    "wire builds no UI",
  ),
  ...imports(
    `${M}/wire.ts`,
    [
      "../billing/wire.ts",
      "@/modules/billing/wire.ts",
      "../billing/domain/invoice.ts",
      "@/modules/billing/infrastructure/x.ts",
      "@/app/wire.ts",
      "./wire.ts",
    ],
    true,
    "wire reaches no other module, not the app, not itself",
  ),
  // app: composition root
  ...imports(
    "src/app/router.tsx",
    [
      "@/modules/orders/wire.ts",
      "@/modules/orders/presentation/view.tsx",
      "./providers.tsx",
      "@/shared/ui/button.tsx",
      "@/shared/kernel/format.ts",
      "@tanstack/react-router",
      "react",
      "@/styles/index.css",
    ],
    false,
    "the app composes modules through wire.ts and presentation",
  ),
  ...imports(
    "src/app/router.tsx",
    [
      "@/modules/orders/domain/order.ts",
      "@/modules/orders/application/place-order.ts",
      "@/modules/orders/infrastructure/http.ts",
      "../modules/orders/domain/order.ts",
      "../modules/orders/application/place-order.ts",
      "../modules/orders/infrastructure/http.ts",
      "@/modules/orders/loose.ts",
    ],
    true,
    "the app never reaches module internals",
  ),
  ...imports(
    "src/app/router.tsx",
    ["@/main.tsx", "./x.test.tsx", "axios", "node:fs"],
    true,
    "the app imports neither the entry nor tests nor refused packages",
  ),
  ...imports(
    "src/app/pages/home.tsx",
    ["../navigation.ts", "./other.tsx", "@/shared/ui/card.tsx"],
    false,
    "a page imports the app and shared",
  ),
  ...imports(
    "src/app/pages/home.tsx",
    ["../../modules/orders/domain/order.ts", "../../shared/ui/card.tsx"],
    true,
    "deep relative paths use the alias",
  ),
  // shared/kernel is a leaf, shared/ui imports no module and no app
  ...imports(
    "src/shared/kernel/format.ts",
    ["./other.ts", "@/shared/kernel/other.ts"],
    false,
    "the kernel imports itself",
  ),
  ...imports(
    "src/shared/kernel/format.ts",
    [
      "../ui/button.tsx",
      "@/shared/ui/button.tsx",
      "../../app/wire.ts",
      "@/app/wire.ts",
      "../../modules/orders/domain/order.ts",
      "@/modules/orders/domain/order.ts",
      "@/shared/kernel/../ui/button.tsx",
      "react",
      "clsx",
      "./format.test.ts",
    ],
    true,
    "the kernel is a leaf and pure",
  ),
  ...imports(
    "src/shared/ui/button.tsx",
    [
      "./cn.ts",
      "@/shared/ui/cn.ts",
      "@/shared/kernel/format.ts",
      "react",
      "@base-ui/react/button",
      "clsx",
      "tailwind-merge",
      "class-variance-authority",
    ],
    false,
    "ui uses itself, the kernel and the UI libraries",
  ),
  ...imports(
    "src/shared/ui/button.tsx",
    [
      "@/app/wire.ts",
      "../../app/wire.ts",
      "@/modules/orders/presentation/view.tsx",
      "../../modules/orders/wire.ts",
      "@/shared/kernel/../../app/wire.ts",
      "@tanstack/react-query",
      "@tanstack/react-router",
    ],
    true,
    "ui imports no app, no module, no data library",
  ),
  // the entry point
  {
    file: "src/main.tsx",
    source: [
      "@/app/router.tsx",
      "@/styles/index.css",
      "@fontsource-variable/geist/index.css",
      "react-dom/client",
      "react",
    ]
      .map(specifier => `import "${specifier}";`)
      .join("\n"),
    refused: false,
    why: "main starts the app",
  },
  ...imports(
    "src/main.tsx",
    ["@/modules/orders/wire.ts", "@/shared/ui/button.tsx", "@/main.tsx"],
    true,
    "main reaches the app only",
  ),
  // tests: their own module, no other
  ...imports(
    `${M}/domain/order.test.ts`,
    [
      "vitest",
      "./order.ts",
      "../infrastructure/http.ts",
      "../wire.ts",
      "node:fs",
      "node:path",
      "@/shared/kernel/format.ts",
    ],
    false,
    "a test may reach its own module",
  ),
  ...imports(
    `${M}/presentation/view.test.tsx`,
    [
      "@testing-library/react",
      "@testing-library/user-event",
      "../wire.ts",
      "../infrastructure/http.ts",
      "@/shared/ui/button.tsx",
    ],
    false,
    "a presentation test may use the module and the UI",
  ),
  ...imports(
    `${M}/domain/order.test.ts`,
    [
      "@/modules/billing/domain/invoice.ts",
      "../../billing/wire.ts",
      "@/app/wire.ts",
      "axios",
      "left-pad",
      "https://x.test/y.js",
    ],
    true,
    "a test imports no other module and no unlisted package",
  ),
  ...imports(
    "src/app/app.test.tsx",
    [
      "@/modules/orders/infrastructure/http.ts",
      "@testing-library/react",
      "vitest",
      "@/app/wire.ts",
    ],
    false,
    "an app test composes modules",
  ),
  ...imports(
    "src/app/app.test.tsx",
    ["@/main.tsx", "node-fetch"],
    true,
    "an app test still refuses the entry and denied packages",
  ),
  ...imports(
    "src/shared/ui/button.test.tsx",
    ["@testing-library/react", "./button.tsx", "vitest"],
    false,
    "a ui test",
  ),
  ...imports(
    "src/shared/ui/button.test.tsx",
    ["@/app/wire.ts", "@/modules/orders/wire.ts"],
    true,
    "a ui test imports no app, no module",
  ),
  // packages: allow-list and deny-list
  ...imports(
    `${M}/presentation/view.tsx`,
    [
      "axios",
      "node-fetch",
      "moment",
      "lodash",
      "jquery",
      "marked",
      "@mui/material",
      "@radix-ui/react-dialog",
      "@emotion/react",
      "styled-components",
      "crypto-js",
      "buffer",
      "core-js",
      "requirejs",
    ],
    true,
    "a denied package",
  ),
  ...imports(
    `${M}/presentation/view.tsx`,
    [
      "left-pad",
      "zod",
      "vitest",
      "@testing-library/react",
      "@tanstack/react-virtual",
    ],
    true,
    "an unlisted package, or a dev package in production code",
  ),
  ...imports(
    `${M}/presentation/view.tsx`,
    [
      "node:fs",
      "fs",
      "fs/promises",
      "child_process",
      "node:child_process",
      "http",
      "https",
      "net",
      "vm",
      "node:vm",
      "worker_threads",
      "crypto",
      "node:crypto",
      "os",
      "path",
    ],
    true,
    "a Node built-in in the browser bundle",
  ),
  ...imports(
    `${M}/presentation/view.tsx`,
    [
      "https://cdn.test/x.js",
      "http://cdn.test/x.js",
      "//cdn.test/x.js",
      "data:text/javascript,1",
      "blob:https://x",
      "file:///etc/passwd",
      "/abs/path.ts",
      "~/x.ts",
      "C:\\x.ts",
    ],
    true,
    "a remote, data, blob or absolute specifier",
  ),
  ...imports(
    "tools/x.ts",
    [
      "node:fs",
      "node:child_process",
      "vitest",
      "typescript",
      "./y.ts",
      "../headers.ts",
    ],
    false,
    "tooling may use Node, dev packages, and relative files",
  ),
  ...imports(
    "tools/x.ts",
    [
      "axios",
      "left-pad",
      "https://x.test/y.js",
      "./../x.ts",
      "./a/../b.ts",
      "lodash",
      "data:text/javascript,1",
    ],
    true,
    "tooling refuses unlisted and denied packages",
  ),
  ...imports(
    "vite.config.ts",
    ["vite", "@vitejs/plugin-react", "@tailwindcss/vite", "node:path"],
    false,
    "config files use dev tools",
  ),
  // forms other than `import "x"`
  {
    file: `${M}/domain/order.ts`,
    source: 'export * from "../infrastructure/http.ts";\n',
    refused: true,
    why: "export * is an import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'export { a } from "../application/ports.ts";\n',
    refused: true,
    why: "a re-export is an import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'export type { A } from "../application/ports.ts";\n',
    refused: true,
    why: "a type re-export is an import",
  },
  {
    file: `${M}/domain/order.ts`,
    source:
      'import type { A } from "../application/ports.ts";\nexport type B = A;\n',
    refused: true,
    why: "a type import is an import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'export type T = import("../infrastructure/http.ts").Http;\n',
    refused: true,
    why: "an import type is an import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'export const load = () => import("../infrastructure/http.ts");\n',
    refused: true,
    why: "a dynamic import is an import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'export const load = () => import("https://cdn.test/x.js");\n',
    refused: true,
    why: "no remote dynamic import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: "export const load = (name: string) => import(name);\n",
    refused: true,
    why: "no computed dynamic import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: "export const load = (name: string) => import(`./${name}.ts`);\n",
    refused: true,
    why: "no template dynamic import",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'export const load = () => import("./money.ts");\n',
    refused: false,
    why: "a literal dynamic import within the rules",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'export const x = require("./money.ts");\n',
    refused: true,
    why: "require is CommonJS",
  },
  {
    file: `${M}/domain/order.ts`,
    source: 'import money = require("./money.ts");\nexport const x = money;\n',
    refused: true,
    why: "import = require is CommonJS",
  },
  {
    file: "src/app/router.tsx",
    source: 'export const files = import.meta.glob("./pages/*.tsx");\n',
    refused: true,
    why: "no import.meta.glob",
  },
  {
    file: "src/app/router.tsx",
    source:
      'export const files = import.meta.glob("../../../node_modules/**");\n',
    refused: true,
    why: "no import.meta.glob outside src",
  },
  {
    file: "src/app/router.tsx",
    source: "export const dev = import.meta.env.DEV;\n",
    refused: false,
    why: "import.meta.env is not an import",
  },
  // placement: layers are flat and the tree is closed
  {
    file: `${M}/domain/sub/order.ts`,
    source: "export const x = 1;\n",
    refused: true,
    why: "layers are flat",
  },
  {
    file: `${M}/presentation/sub/deeper/view.tsx`,
    source: "export const x = 1;\n",
    refused: true,
    why: "layers are flat",
  },
  {
    file: `${M}/loose.ts`,
    source: "export const x = 1;\n",
    refused: true,
    why: "a module root holds wire.ts and tests",
  },
  {
    file: `${M}/utils/x.ts`,
    source: "export const x = 1;\n",
    refused: true,
    why: "a module holds the four layers and wire.ts",
  },
  {
    file: `${M}/domain/order.test.ts`,
    source: "export const x = 1;\n",
    refused: false,
    why: "a test in a layer",
  },
  {
    file: `${M}/module.test.ts`,
    source: "export const x = 1;\n",
    refused: false,
    why: "a test at the module root",
  },
  {
    file: "src/shared/other/x.ts",
    source: "export const x = 1;\n",
    refused: true,
    why: "shared holds kernel and ui",
  },
  {
    file: "src/stray.ts",
    source: "export const x = 1;\n",
    refused: true,
    why: "src holds main.tsx and four folders",
  },
  {
    file: "src/lib/x.ts",
    source: "export const x = 1;\n",
    refused: true,
    why: "src holds main.tsx and four folders",
  },
];

// One file per case, with its own module names so cases never meet.
const rename = (text: string, index: number): string =>
  text
    .replaceAll("orders", `orders${String(index)}`)
    .replaceAll("billing", `billing${String(index)}`);
const pathOf = (item: Case, index: number): string => {
  const renamed = rename(item.file, index);
  return item.file.startsWith("src/modules/") || item.file === "src/main.tsx"
    ? renamed
    : renamed.replace(
        /(\.(?:test|spec))?(\.[a-z]+)$/u,
        `-${String(index)}$1$2`,
      );
};

// src/main.tsx is one exact path, so each case that uses it runs on its own.
const lintAll = (): ReadonlyMap<string, readonly Finding[]> => {
  const entries = cases.map((item, index) => ({ item, index }));
  const batches = [
    entries.filter(({ item }) => item.file !== "src/main.tsx"),
    ...entries
      .filter(({ item }) => item.file === "src/main.tsx")
      .map(entry => [entry]),
  ];
  const merged = new Map<string, readonly Finding[]>();
  for (const batch of batches) {
    const found = lintFixtures(
      batch.map(({ item, index }) => ({
        path: pathOf(item, index),
        source: rename(item.source, index),
      })),
    );
    if (batch.length === 1) {
      // The exact same path in every batch: key it by case.
      const [only] = batch;
      if (only !== undefined) {
        merged.set(
          `${pathOf(only.item, only.index)}#${String(only.index)}`,
          found.get(pathOf(only.item, only.index)) ?? [],
        );
      }
    } else {
      for (const [path, list] of found) merged.set(path, list);
    }
  }
  return merged;
};

const keyOf = (item: Case, index: number): string =>
  item.file === "src/main.tsx"
    ? `${pathOf(item, index)}#${String(index)}`
    : pathOf(item, index);

describe("import boundaries (ADR-011, ADR-001)", () => {
  const found = lintAll();

  it.each(cases.map((item, index) => ({ index, ...item })))(
    "$file: $source ($why)",
    item => {
      const raised = findingsOf(found, keyOf(item, item.index), RULE);
      expect({ refused: raised.length > 0, raised }).toMatchObject({
        refused: item.refused,
      });
    },
  );

  it("raises the rule for both outcomes, so it is not vacuous", () => {
    const refusedCases = cases.filter(item => item.refused).length;
    const raised = [...found.values()].filter(list =>
      list.some(finding => finding.rule === RULE),
    ).length;
    expect(refusedCases).toBeGreaterThan(150);
    expect(raised).toBe(refusedCases);
  });

  it("names the cause in the message", () => {
    const index = cases.findIndex(
      item =>
        item.why === "modules never import each other" &&
        item.source.includes("@/modules/billing/domain/invoice.ts"),
    );
    const item = cases[index] as Case;
    const messages = findingsOf(found, keyOf(item, index), RULE).map(
      finding => finding.message,
    );
    expect(messages.join("\n")).toMatch(/modules never import each other/u);
  });
});
