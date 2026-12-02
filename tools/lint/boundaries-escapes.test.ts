import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { repositoryRoot } from "../workspace.ts";
import { findingsOf, lintFixtures, type Start } from "./fixtures.ts";

// Ways around the layer rules that the first version of the plugin missed:
// a package name used to walk out of the package, Vite's import suffixes,
// `new URL(..., import.meta.url)`, aliases of `import.meta`, and linting from
// another directory. Each case is a fixture linted by the repository's own
// oxlint and configuration.

const RULE = "se-admin(import-boundaries)";
const M = "src/modules/orders";

type Case = {
  readonly file: string;
  readonly source: string;
  readonly refused: boolean;
  readonly why: string;
};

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
const statements = (
  file: string,
  sources: readonly string[],
  refused: boolean,
  why: string,
): Case[] =>
  sources.map(source => ({ file, source: `${source}\n`, refused, why }));

const cases: readonly Case[] = [
  ...imports(
    "src/shared/ui/a.ts",
    [
      "react/../../modules/orders/domain/a.ts",
      "react/../../../modules/orders/domain/a.ts",
      "react/./x",
      "react//x",
      "react/x/../y",
      "clsx/..",
      "react/x\\..\\y",
      "react/x%2e%2e/y",
    ],
    true,
    "a package subpath cannot walk out of its package",
  ),
  ...imports(
    `${M}/presentation/a.tsx`,
    [
      "react/../../modules/orders/infrastructure/a.ts",
      "@tanstack/react-query/../../../modules/orders/infrastructure/a.ts",
      "@tanstack/react-query/./x",
      "@base-ui/react/../x",
    ],
    true,
    "the same, from presentation and from a scoped package",
  ),
  ...imports(
    "tools/a.ts",
    [
      "vitest/../../src/modules/orders/domain/a.ts",
      "node:fs/../x",
      "fs/../../x",
    ],
    true,
    "tooling cannot walk out of a package or a built-in either",
  ),
  ...imports(
    "tools/a.ts",
    ["vitest/config", "node:fs/promises", "fs/promises", "@tailwindcss/vite"],
    false,
    "an ordinary package subpath is fine",
  ),
  ...imports(
    `${M}/presentation/a.tsx`,
    ["react/jsx-runtime", "@base-ui/react/button"],
    false,
    "an ordinary package subpath is fine in the browser",
  ),
  // Vite suffixes turn a file into a string, a URL or a worker.
  ...imports(
    `${M}/presentation/a.tsx`,
    [
      "./b.ts?raw",
      "./b.ts?url",
      "./b.ts?worker",
      "./b.css?inline",
      "./b.ts?worker&inline",
      "./b.ts#x",
      "@/shared/kernel/format.ts?raw",
      "../domain/a.ts?raw",
    ],
    true,
    "no query or fragment suffix on any import",
  ),
  ...imports(
    "tools/a.ts",
    ["./b.ts?raw", "./b.ts#x"],
    true,
    "not in tooling either",
  ),
  ...statements(
    `${M}/presentation/a.tsx`,
    [
      'export const x = import("./b.ts?raw");',
      'export * from "./b.ts?url";',
      'export type T = import("./b.ts?raw").T;',
    ],
    true,
    "the same through import(), export and import types",
  ),
  // files Vite bundles by a path nothing judged
  ...statements(
    `${M}/presentation/a.tsx`,
    [
      'export const u = new URL("../x.png", import.meta.url);',
      'export const u = new URL("./x.png", import.meta.url).href;',
      'export const u = new URL("./x.png", (import.meta as ImportMeta).url);',
      'const m = import.meta; export const u = new URL("./x.png", m.url);',
    ],
    true,
    "new URL(..., import.meta.url) is an asset import by another name",
  ),
  ...statements(
    "src/shared/ui/a.tsx",
    ['export const u = new URL("../x.png", import.meta.url);'],
    true,
    "also in the shared UI",
  ),
  ...statements(
    `${M}/presentation/a.tsx`,
    [
      'export const u = new URL("https://x.test", "https://y.test");',
      'export const u = new URL("/x", window.location.origin);',
    ],
    false,
    "a URL built from a plain base is not this rule's business",
  ),
  ...statements(
    "tools/a.ts",
    ['export const u = new URL("../x", import.meta.url);'],
    false,
    "tooling reads its own files",
  ),
  ...statements(
    `${M}/presentation/a.tsx`,
    [
      'const g = import.meta; export const f = g.glob("./*.ts");',
      'const g = import.meta; const h = g; export const f = h.glob("./*.ts");',
      'export const f = (import.meta as ImportMeta).glob("./*.ts");',
      'export const f = (import.meta as ImportMeta)["globEager"]("./*.ts");',
      "export const { glob } = import.meta;",
      "const g = import.meta; export const { glob: x } = g;",
      'export const f = import.meta.glob("./*.ts");',
    ],
    true,
    "import.meta.glob under any spelling",
  ),
  ...statements(
    `${M}/presentation/a.tsx`,
    [
      "export const e = import.meta.env;",
      "const g = import.meta; export const e = g.env;",
    ],
    false,
    "other import.meta members are not this rule's business",
  ),
  ...statements(
    "src/app/a.spec.ts",
    ["export const a = 1;"],
    true,
    "a *.spec.* file is misplaced: Vitest runs only *.test.*",
  ),
  ...statements(
    "src/app/a.test.ts",
    ["export const a = 1;"],
    false,
    "a *.test.* file is a test",
  ),
  // public/ imports nothing
  ...imports(
    "public/a.js",
    ["./b.js", "react", "@/shared/kernel/format.ts"],
    true,
    "public/ is a classic script",
  ),
];

const pathOf = (item: Case, index: number): string =>
  item.file.replace(/([^/]+)$/u, `c${String(index)}-$1`);

describe("import boundaries: escapes (ADR-011, ADR-001)", () => {
  const found = lintFixtures(
    cases.map((item, index) => ({
      path: item.file.replace(/([^/]+)$/u, `c${String(index)}-$1`),
      source: item.source,
    })),
  );
  it.each(cases.map((item, index) => ({ index, ...item })))(
    "$file: $source ($why)",
    item => {
      const raised = findingsOf(found, pathOf(item, item.index), RULE);
      expect({ refused: raised.length > 0, raised }).toMatchObject({
        refused: item.refused,
      });
    },
  );

  it("is not vacuous", () => {
    expect(cases.filter(item => item.refused).length).toBeGreaterThan(40);
    expect(cases.filter(item => !item.refused).length).toBeGreaterThan(8);
  });
});

describe("the plugin judges a file by where it sits in the repository", () => {
  const VIOLATIONS = [
    {
      path: `${M}/domain/a.ts`,
      source: 'import "../../billing/domain/y.ts";\nimport "react";\n',
    },
    {
      path: `${M}/presentation/a.tsx`,
      source: "export const a = window.localStorage;\n",
    },
    {
      path: "src/shared/ui/a.tsx",
      source: 'import "react/../../modules/orders/domain/a.ts";\n',
    },
    { path: "src/app/a.ts", source: "document.body.innerHTML = '';\n" },
    { path: "public/a.js", source: "window.sessionStorage.clear();\n" },
  ];
  const summary = (start: Start): string[] => {
    const found = lintFixtures(VIOLATIONS, start);
    return [...found.entries()]
      .flatMap(([path, findings]) =>
        findings
          .filter(finding => finding.rule.startsWith("se-admin"))
          .map(finding => `${path} ${finding.rule} ${finding.message}`),
      )
      .toSorted();
  };

  const fromRoot = summary("root");
  it("finds something from the root, so the comparison means something", () => {
    expect(fromRoot.length).toBeGreaterThanOrEqual(VIOLATIONS.length);
  });
  it.each(["src", "parent", "filesystem-root"] as const)(
    "gives the same diagnostics when oxlint starts in %s",
    start => {
      expect(summary(start)).toEqual(fromRoot);
    },
  );

  it("refuses a file outside the repository the plugin belongs to", () => {
    const directory = mkdtempSync(join(tmpdir(), "se-admin-outside-"));
    try {
      const file = join(directory, "a.ts");
      writeFileSync(file, "export const a = window.localStorage;\n");
      const root = repositoryRoot();
      const result = spawnSync(
        join(root, "node_modules", ".bin", "oxlint"),
        ["-c", join(root, ".oxlintrc.json"), "-f", "json", file],
        { cwd: directory, encoding: "utf8" },
      );
      const diagnostics = (
        JSON.parse(result.stdout) as {
          diagnostics: { code: string; message: string }[];
        }
      ).diagnostics;
      const codes = diagnostics.map(diagnostic => diagnostic.code);
      expect(codes).toContain(RULE);
      expect(codes).toContain("se-admin(browser-escapes)");
      expect(
        diagnostics.find(diagnostic => diagnostic.code === RULE)?.message,
      ).toMatch(/outside the repository/u);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
