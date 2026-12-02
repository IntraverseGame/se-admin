import { describe, expect, it } from "vitest";

import { findingsOf, lintFixtures } from "./fixtures.ts";

// The browser rules see through TypeScript's wrappers (casts, `!`, parentheses,
// sequence expressions), follow a name bound to a global object, and refuse the
// carriers of markup (object keys, JSX spreads, attribute names). Each case is
// a fixture linted by the repository's own oxlint and configuration.

type Where = "presentation" | "ui" | "public" | "tool";
type Case = {
  readonly where: Where;
  readonly rule: string;
  readonly source: string;
  readonly refused: boolean;
  readonly why: string;
};

const SINK = "se-admin(html-sinks)";
const ESCAPE = "se-admin(browser-escapes)";
const GLOBALS = "eslint(no-restricted-globals)";

const refuse = (
  rule: string,
  why: string,
  sources: readonly string[],
  where: Where = "presentation",
): Case[] =>
  sources.map(source => ({ where, rule, source, refused: true, why }));
const allow = (
  rule: string,
  why: string,
  sources: readonly string[],
  where: Where = "presentation",
): Case[] =>
  sources.map(source => ({ where, rule, source, refused: false, why }));

const cases: readonly Case[] = [
  ...refuse(ESCAPE, "TypeScript wrappers around a global object", [
    "export const f = () => (window as Window).localStorage;",
    "export const f = () => (window as unknown as { a: 1 }).localStorage;",
    "export const f = () => window!.localStorage;",
    "export const f = () => (window satisfies Window).localStorage;",
    "export const f = () => ((window)).localStorage;",
    "export const f = () => (0, window).localStorage;",
    "export const f = () => (1, 2, globalThis).sessionStorage;",
    "export const f = (e: Event) => (e.target as Window).localStorage;",
    "export const f = (x: unknown) => (x as typeof globalThis).localStorage;",
    "export const f = (x: unknown) => (x as typeof window).indexedDB;",
    "export const f = () => window.top!.location;",
    "export const f = () => document.defaultView!.localStorage;",
    "export const f = () => (document.defaultView as Window).localStorage;",
    'export const f = () => (window as Window)["localStorage"];',
    "export const f = () => { const { localStorage } = window as Window; return localStorage; };",
    "export const f = () => window?.localStorage;",
  ]),
  ...refuse(ESCAPE, "an alias of a global object", [
    "const w = window; export const f = () => w.localStorage;",
    "const w = globalThis; export const f = () => w.sessionStorage;",
    "const w = window as Window; export const f = () => w.localStorage;",
    "const a = window; const b = a; export const f = () => b.localStorage;",
    "let w: Window; w = window; export const f = () => w.localStorage;",
    "const d = document; export const f = () => d.cookie;",
    "const d = document; export const f = () => { d.location = 'x'; };",
    "const w = window; export const f = () => { const { localStorage } = w; return localStorage; };",
    "export const f = (el: Element) => el.ownerDocument.cookie;",
    "const { cookie } = document; export const f = () => cookie;",
  ]),
  ...allow(ESCAPE, "names that merely look similar", [
    "const w = { localStorage: 1 }; export const f = () => w.localStorage;",
    "const w = window; export const f = () => w.matchMedia('(min-width: 1px)').matches;",
    "const d = document; export const f = () => d.title;",
    "export const f = (x: { localStorage: string }) => (x as { localStorage: string }).localStorage;",
  ]),
  ...refuse(ESCAPE, "other storage, workers and registrations", [
    "export const f = () => window.cookieStore;",
    "export const f = () => (window as Window).cookieStore;",
    "export const f = () => navigator.serviceWorker;",
    "export const f = () => new window.Worker('x');",
    "export const f = () => new globalThis.SharedWorker('x');",
  ]),
  ...refuse(GLOBALS, "bare globals that open storage, workers", [
    "export const f = () => cookieStore;",
    "export const f = () => Worker;",
    "export const f = () => SharedWorker;",
  ]),
  // markup carriers
  ...refuse(SINK, "attributes that take markup or script", [
    'export const f = (el: Element, x: string) => { el.setAttribute("srcdoc", x); };',
    'export const f = (el: Element, x: string) => { el.setAttribute("onclick", x); };',
    'export const f = (el: Element, x: string) => { el.setAttribute("OnLoad", x); };',
    "export const f = (el: Element, n: string, x: string) => { el.setAttribute(n, x); };",
    'export const f = (el: Element, x: string) => { el.setAttributeNS(null, "onload", x); };',
    'export const f = (el: Element, x: string) => { (el as Element).setAttribute("srcdoc", x); };',
  ]),
  ...allow(SINK, "ordinary attributes", [
    'export const f = (el: Element) => { el.setAttribute("aria-label", "x"); };',
    'export const f = (el: Element) => { el.setAttribute("data-state", "open"); };',
    'export const f = (el: Element) => { el.setAttributeNS(null, "role", "x"); };',
  ]),
  ...refuse(SINK, "execCommand", [
    'export const f = (x: string) => document.execCommand("insertHTML", false, x);',
    'export const f = (d: Document, x: string) => d.execCommand("insertHTML", false, x);',
  ]),
  ...refuse(SINK, "markup keys in object literals", [
    "export const f = (el: HTMLElement, x: string) => Object.assign(el, { innerHTML: x });",
    "export const f = (el: HTMLElement, x: string) => Object.assign(el, { outerHTML: x });",
    "export const f = (x: string) => ({ dangerouslySetInnerHTML: { __html: x } });",
    "export const f = (x: string) => ({ __html: x });",
    'export const f = (x: string) => ({ "dangerouslySetInnerHTML": x });',
    "export const f = (innerHTML: string) => ({ innerHTML });",
    "export const f = (p: { dangerouslySetInnerHTML?: string }) => p.dangerouslySetInnerHTML;",
  ]),
  ...refuse(SINK, "wrapped assignment targets and callees", [
    "export const f = (el: Element, x: string) => { (el as HTMLElement).innerHTML = x; };",
    "export const f = (el: Element | null, x: string) => { el!.innerHTML = x; };",
    'export const f = () => { (window as Window).setTimeout("x"); };',
    'export const f = () => { (0, window.setTimeout)("x"); };',
    'const w = window; export const f = () => { w.setTimeout("x"); };',
    "const d = document; export const f = (x: string) => { d.write(x); };",
  ]),
  ...refuse(SINK, "a spread onto a DOM element outside shared/ui", [
    "export const A = (props: object) => <div {...props} />;",
    "export const A = (props: object) => <span className='a' {...props}>x</span>;",
    "export const A = (props: object) => <button type='button' {...props} />;",
  ]),
  ...allow(SINK, "a spread onto a component", [
    "declare const Button: (p: object) => null; export const A = (props: object) => <Button {...props} />;",
    "declare const UI: { Root: (p: object) => null }; export const A = (props: object) => <UI.Root {...props} />;",
  ]),
  ...allow(
    SINK,
    "the shared UI primitives forward their props to the DOM",
    ["export const A = (props: object) => <div {...props} />;"],
    "ui",
  ),
  // public/: browser code, with one exact exemption
  ...refuse(
    SINK,
    "public/ is browser code: no markup sinks",
    ['document.body.innerHTML = "x";', 'document.write("x");'],
    "public",
  ),
  ...refuse(
    ESCAPE,
    "public/ is browser code: no browser objects",
    [
      'window.sessionStorage.setItem("a", "b");',
      'document.cookie = "a=b";',
      "const w = window; w.indexedDB.open('x');",
    ],
    "public",
  ),
  ...refuse(
    "se-admin(remote-urls)",
    "public/ is browser code: no remote URL",
    ['const u = "https://example.test/x";'],
    "public",
  ),
  ...refuse(
    GLOBALS,
    "public/ is browser code: fetch and navigation stay refused",
    ['fetch("/x");', "location.href;"],
    "public",
  ),
  ...allow(
    "se-admin(import-boundaries)",
    "no import is needed in a classic script",
    ["const x = 1;"],
    "public",
  ),
  ...refuse(
    "se-admin(import-boundaries)",
    "public/ imports no package and no file",
    [
      'import "react";',
      'import "./other.js";',
      'import "@/shared/kernel/format.ts";',
    ],
    "public",
  ),
  // tooling is not browser code
  ...allow(
    ESCAPE,
    "tooling may name these",
    ["export const f = () => window.localStorage;"],
    "tool",
  ),
];

const pathOf = (item: Case, index: number): string => {
  const name = `c${String(index)}`;
  switch (item.where) {
    case "presentation": {
      return `src/modules/orders/presentation/${name}.tsx`;
    }
    case "ui": {
      return `src/shared/ui/${name}.tsx`;
    }
    case "public": {
      return `public/${name}.js`;
    }
    default: {
      return `tools/${name}.tsx`;
    }
  }
};

describe("browser rules: wrappers, aliases, carriers, public/", () => {
  const found = lintFixtures(
    cases.map((item, index) => ({
      path: pathOf(item, index),
      source: `${item.source}\n`,
    })),
  );

  it.each(cases.map((item, index) => ({ index, ...item })))(
    "$where: $source ($why)",
    item => {
      const raised = findingsOf(found, pathOf(item, item.index), item.rule);
      expect({ refused: raised.length > 0, raised }).toMatchObject({
        refused: item.refused,
      });
    },
  );

  it("is not vacuous", () => {
    expect(cases.filter(item => item.refused).length).toBeGreaterThan(60);
  });

  // The theme script is the one file in public/ that reads storage, and only
  // localStorage: everything else it does is judged like any browser code.
  describe("public/theme-init.js", () => {
    const theme = lintFixtures([
      {
        path: "public/theme-init.js",
        source:
          'const a = localStorage.getItem("k");\n' +
          'const b = window.localStorage.getItem("k");\n' +
          'const c = sessionStorage.getItem("k");\n' +
          "const d = window.sessionStorage;\n" +
          'fetch("/x");\n' +
          "document.body.innerHTML = a + b + c + d;\n",
      },
    ]);
    const messages = (rule: string): string =>
      findingsOf(theme, "public/theme-init.js", rule)
        .map(finding => finding.message)
        .join("\n");

    it("may read localStorage, bare or through window", () => {
      expect(messages(GLOBALS)).not.toMatch(/Only the preferences/u);
      expect(messages(ESCAPE)).not.toMatch(/\blocalStorage\b/u);
    });
    it("may not read any other storage, fetch, or write markup", () => {
      expect(messages(GLOBALS)).toMatch(/No browser storage/u);
      expect(messages(GLOBALS)).toMatch(/connect-src/u);
      expect(messages(ESCAPE)).toMatch(/sessionStorage/u);
      expect(messages(SINK)).toMatch(/innerHTML/u);
    });
  });
});
