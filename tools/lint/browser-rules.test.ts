import { describe, expect, it } from "vitest";

import { findingsOf, lintFixtures } from "./fixtures.ts";

// specs/security/browser-and-data.md promises that lint refuses dangerous
// sinks, direct storage access, new transports, navigation and remote
// resources. Each case is a fixture linted by the repository's own oxlint and
// configuration: the named rule must fire ("refused") or stay silent.

type Where = "presentation" | "infrastructure" | "test" | "tool";
type Case = {
  readonly where: Where;
  readonly rule: string;
  readonly source: string;
  readonly refused: boolean;
  readonly why: string;
};

// Built in pieces so that this file does not trip the very rule it tests.
const JS = "java" + "script:";
const SINK = "se-admin(html-sinks)";
const ESCAPE = "se-admin(browser-escapes)";
const ELEMENT = "se-admin(embedding-elements)";
const REMOTE = "se-admin(remote-urls)";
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
  // markup sinks
  ...refuse(SINK, "writing markup", [
    "export const f = (el: HTMLElement, x: string) => { el.innerHTML = x; };",
    "export const f = (el: HTMLElement, x: string) => { el.innerHTML += x; };",
    'export const f = (el: HTMLElement, x: string) => { el["innerHTML"] = x; };',
    "export const f = (el: HTMLElement, x: string) => { el.outerHTML = x; };",
    "export const f = (el: HTMLIFrameElement, x: string) => { el.srcdoc = x; };",
    'export const f = (el: HTMLElement, x: string) => { el.insertAdjacentHTML("beforeend", x); };',
    "export const f = (r: Range, x: string) => r.createContextualFragment(x);",
    "export const f = (x: string) => { document.write(x); };",
    "export const f = (x: string) => { document.writeln(x); };",
    "export const f = (x: string) => { window.document.write(x); };",
    "export const f = (el: HTMLElement, x: string) => { el.setHTMLUnsafe(x); };",
    "export const f = (x: string) => Document.parseHTMLUnsafe(x);",
  ]),
  ...allow(SINK, "reading and text are fine", [
    "export const f = (el: HTMLElement, x: string) => { el.textContent = x; };",
    "export const f = (el: HTMLElement) => el.innerHTML.length;",
    'export const f = () => "innerHTML";',
    "export const f = (w: { write(x: string): void }, x: string) => { w.write(x); };",
  ]),
  ...allow(
    SINK,
    "a test may build a DOM",
    ['export const f = () => { document.body.innerHTML = "<p>x</p>"; };'],
    "test",
  ),
  // storage, transports, navigation through global objects
  ...refuse(ESCAPE, "storage through a global object", [
    "export const f = () => window.localStorage.getItem('a');",
    "export const f = () => globalThis.sessionStorage.clear();",
    "export const f = () => self.indexedDB;",
    "export const f = () => window.caches;",
    'export const f = () => window["localStorage"];',
    "export const f = () => window.top?.localStorage;",
    "export const f = () => document.defaultView?.localStorage;",
    "export const f = () => window.window.localStorage;",
    "export const f = () => { const { localStorage } = window; return localStorage; };",
    "export const f = () => { const { sessionStorage: s } = globalThis; return s; };",
  ]),
  ...refuse(ESCAPE, "transports through a global object", [
    'export const f = () => new globalThis.WebSocket("x");',
    "export const f = () => new window.XMLHttpRequest();",
    'export const f = () => new self.EventSource("x");',
    'export const f = () => navigator.sendBeacon("x");',
    'export const f = () => window.navigator.sendBeacon("x");',
  ]),
  ...refuse(ESCAPE, "navigation and escapes through a global object", [
    'export const f = () => { window.location.href = "x"; };',
    'export const f = () => { globalThis.location.assign("x"); };',
    "export const f = () => document.location;",
    'export const f = () => { document.location = "x"; };',
    'export const f = () => window.open("x");',
    'export const f = () => globalThis.eval("1");',
    'export const f = () => new window.Function("1");',
    "export const f = () => document.cookie;",
    'export const f = () => { document.cookie = "a=b"; };',
    "export const f = (k: string) => window[k];",
  ]),
  ...refuse(ESCAPE, "fetch outside an infrastructure adapter", [
    'export const f = () => window.fetch("/x");',
    'export const f = () => globalThis.fetch("/x");',
    "export const f = () => { const { fetch: get } = window; return get; };",
  ]),
  ...allow(
    ESCAPE,
    "an infrastructure adapter calls fetch",
    [
      'export const f = () => window.fetch("/x");',
      'export const f = () => globalThis.fetch("/x");',
    ],
    "infrastructure",
  ),
  ...refuse(
    ESCAPE,
    "an adapter still has no storage or transport",
    [
      "export const f = () => window.localStorage;",
      'export const f = () => new globalThis.WebSocket("x");',
    ],
    "infrastructure",
  ),
  ...allow(ESCAPE, "ordinary window use", [
    'export const f = () => window.matchMedia("(min-width: 1px)").matches;',
    'export const f = () => { window.addEventListener("resize", () => undefined); };',
    "export const f = () => window.scrollTo(0, 0);",
    "export const f = () => window.innerWidth;",
    "export const f = (w: { localStorage: string }) => w.localStorage;",
  ]),
  ...allow(
    ESCAPE,
    "tests and tooling may use the browser or Node freely",
    [
      "export const f = () => window.localStorage;",
      "export const f = () => document.cookie;",
    ],
    "test",
  ),
  ...allow(
    ESCAPE,
    "tooling is not browser code",
    ["export const f = () => globalThis.fetch;"],
    "tool",
  ),
  // native globals, bare
  ...refuse(GLOBALS, "bare storage, transports, fetch and navigation", [
    "export const f = () => localStorage.getItem('a');",
    "export const f = () => sessionStorage;",
    "export const f = () => indexedDB;",
    "export const f = () => caches;",
    'export const f = () => new WebSocket("x");',
    "export const f = () => new XMLHttpRequest();",
    'export const f = () => new EventSource("x");',
    'export const f = () => fetch("/x");',
    "export const f = () => location.href;",
    'export const f = () => open("x");',
    'export const f = () => require("x");',
  ]),
  ...allow(
    GLOBALS,
    "an infrastructure adapter calls fetch",
    ['export const f = () => fetch("/x");'],
    "infrastructure",
  ),
  ...refuse(
    GLOBALS,
    "an adapter still has no bare storage",
    [
      "export const f = () => localStorage;",
      'export const f = () => new WebSocket("x");',
    ],
    "infrastructure",
  ),
  ...allow(GLOBALS, "a local binding is not the global", [
    "export const f = (location: string, open: string) => location + open;",
  ]),
  // elements that load things
  ...refuse(ELEMENT, "an element that loads or frames", [
    'export const f = () => <script src="/a.js" />;',
    'export const f = () => <iframe src="/a" />;',
    'export const f = () => <link rel="stylesheet" href="/a.css" />;',
    'export const f = () => <meta name="x" content="y" />;',
    'export const f = () => <object data="/a" />;',
    'export const f = () => <embed src="/a" />;',
    'export const f = () => <base href="/" />;',
    'export const f = () => <frame src="/a" />;',
    'export const f = () => document.createElement("script");',
    'export const f = () => document.createElement("IFRAME");',
    'export const f = () => document.createElementNS("http://www.w3.org/1999/xhtml", "iframe");',
    'export const f = (r: { createElement(x: string): unknown }) => r.createElement("link");',
  ]),
  ...allow(ELEMENT, "ordinary elements", [
    'export const f = () => <div><a href="/x">x</a><img src="/a.png" alt="" /></div>;',
    'export const f = () => document.createElement("div");',
  ]),
  // remote and scripted URLs
  ...refuse(REMOTE, "a remote or scripted URL in source", [
    'export const u = "https://example.test/x";',
    'export const u = "http://example.test/x";',
    'export const u = "HTTPS://example.test/x";',
    'export const u = "//cdn.test/x.js";',
    'export const u = "wss://example.test/socket";',
    'export const u = "ftp://example.test/x";',
    `export const u = "${JS}void(0)";`,
    "export const u = (h: string) => `https://${h}/x`;",
    'export const f = () => <img src="https://example.test/a.png" alt="" />;',
    'export const f = () => <a href="http://example.test">x</a>;',
    'export const u = new URL("https://example.test/x");',
  ]),
  ...allow(REMOTE, "same-origin paths and XML namespaces", [
    'export const u = "/api/admin/v1/me";',
    'export const u = "./local";',
    'export const u = "a//b";',
    'export const u = "// not a URL";',
    'export const ns = "http://www.w3.org/2000/svg";',
    'export const f = () => <a href="/x">x</a>;',
    "export const r = /https:\\/\\//u;",
  ]),
  ...allow(
    REMOTE,
    "tests may use example URLs",
    ['export const u = "https://example.test/x";'],
    "test",
  ),
  ...allow(
    REMOTE,
    "tooling is not browser code",
    ['export const u = "https://example.test/x";'],
    "tool",
  ),
  // other guardrails, native to oxlint
  ...refuse("eslint(no-debugger)", "debugger statements", [
    "export const f = () => { debugger; };",
  ]),
  ...refuse("eslint(no-alert)", "alert, confirm and prompt", [
    'export const f = () => { alert("x"); };',
  ]),
  ...refuse("eslint(no-eval)", "eval", ['export const f = () => eval("1");']),
  ...refuse("eslint(no-new-func)", "new Function", [
    'export const f = () => new Function("return 1");',
  ]),
  ...refuse(SINK, "string timers", [
    'export const f = () => setTimeout("x()", 1);',
    'export const f = () => setInterval("x()", 1);',
    'export const f = () => window.setTimeout("x()", 1);',
    "export const f = (n: string) => setTimeout(`x${n}()`, 1);",
    'export const f = (n: string) => setTimeout("x" + n, 1);',
  ]),
  ...allow(SINK, "function timers", [
    "export const f = () => setTimeout(() => undefined, 1);",
    "export const f = (g: () => void) => setInterval(g, 1);",
  ]),
  ...refuse("eslint(no-script-url)", "script URLs", [
    `export const u = "${JS}void(0)";`,
  ]),
  ...refuse("eslint(no-console)", "console", [
    'export const f = () => { console.log("x"); };',
  ]),
  ...refuse("react(jsx-no-target-blank)", "target=_blank without rel", [
    'export const f = (url: string) => <a href={url} target="_blank">x</a>;',
  ]),
  ...refuse("react(jsx-no-script-url)", "script URLs in JSX", [
    `export const f = () => <a href="${JS}void(0)">x</a>;`,
  ]),
  ...refuse("react(no-danger)", "dangerouslySetInnerHTML", [
    "export const f = (x: string) => <p dangerouslySetInnerHTML={{ __html: x }} />;",
  ]),
  ...refuse("react(no-danger-with-children)", "dangerous HTML with children", [
    "export const f = (x: string) => <p dangerouslySetInnerHTML={{ __html: x }}>y</p>;",
  ]),
  ...refuse("node(no-process-env)", "process.env in the bundle", [
    "export const f = () => process.env;",
  ]),
  ...refuse("eslint(no-proto)", "__proto__", [
    "export const f = (o: object) => o.__proto__;",
  ]),
  ...refuse("typescript(no-require-imports)", "require imports", [
    'export const x = require("./y.ts");',
  ]),
  ...refuse("import(no-dynamic-require)", "dynamic require", [
    "export const x = (n: string) => require(n);",
  ]),
  ...refuse("eslint(no-caller)", "arguments.callee", [
    "export function f() { return arguments.callee; }",
  ]),
  ...refuse("eslint(no-extend-native)", "extending a native prototype", [
    "Object.prototype.shout = () => 1;",
  ]),
  ...refuse("eslint(no-new-wrappers)", "wrapper objects", [
    "export const x = new String('a');",
  ]),
  ...refuse("oxc(no-barrel-file)", "a barrel file", [
    'export * from "./a.ts";\nexport * from "./b.ts";\nexport * from "./c.ts";',
  ]),
  ...refuse("import(no-self-import)", "importing itself", [
    'import "./c{index}.tsx";',
  ]),
  ...refuse("react(no-unsafe)", "unsafe lifecycle methods", [
    "export class A extends React.Component { UNSAFE_componentWillMount() { return 1; } }",
  ]),
  ...refuse("import(no-unassigned-import)", "side-effect imports", [
    'import "./polyfill.ts";',
    'import "react";',
  ]),
  ...allow("import(no-unassigned-import)", "style and jest-dom side effects", [
    'import "./local.css";',
    'import "@fontsource-variable/geist/index.css";',
  ]),
  ...refuse("import(no-commonjs)", "CommonJS exports", [
    "module.exports = {};",
  ]),
];

const pathOf = (item: Case, index: number): string => {
  const name = `c${String(index)}`;
  switch (item.where) {
    case "presentation": {
      return `src/modules/orders/presentation/${name}.tsx`;
    }
    case "infrastructure": {
      return `src/modules/orders/infrastructure/${name}.tsx`;
    }
    case "test": {
      return `src/modules/orders/presentation/${name}.test.tsx`;
    }
    default: {
      return `tools/${name}.tsx`;
    }
  }
};

describe("browser rules (specs/security/browser-and-data.md)", () => {
  const found = lintFixtures(
    cases.map((item, index) => ({
      path: pathOf(item, index),
      source: `${item.source.replaceAll("{index}", String(index))}\n`,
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

  it("is not vacuous: most cases are refusals", () => {
    expect(cases.filter(item => item.refused).length).toBeGreaterThan(80);
  });

  // The composition root alone reads browser objects, so it is exempt from the
  // browser-escape rules; the exemption must be exactly that one file.
  describe("the composition root", () => {
    const wire = lintFixtures([
      {
        path: "src/app/wire.ts",
        source:
          "export const a = [localStorage, window.localStorage, fetch];\n" +
          "export const b = window.matchMedia;\n",
      },
      {
        path: "src/app/other.ts",
        source: "export const a = [window.localStorage, localStorage];\n",
      },
    ]);
    it("src/app/wire.ts may read browser objects", () => {
      expect(findingsOf(wire, "src/app/wire.ts", ESCAPE)).toHaveLength(0);
      expect(findingsOf(wire, "src/app/wire.ts", GLOBALS)).toHaveLength(0);
    });
    it("no other app file may", () => {
      expect(findingsOf(wire, "src/app/other.ts", ESCAPE)).not.toHaveLength(0);
      expect(findingsOf(wire, "src/app/other.ts", GLOBALS)).not.toHaveLength(0);
    });
  });
});
