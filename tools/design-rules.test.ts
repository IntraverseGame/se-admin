import { describe, expect, it } from "vitest";

import { checkAssetColours, checkDesignFile } from "./design-rules.ts";
import { findFiles, readText, repositoryRoot } from "./workspace.ts";

const messages = (path: string, text: string): string[] =>
  checkDesignFile(path, text).map(finding => finding.message);

describe("design rules: what is refused", () => {
  it.each([
    ["a hex colour in a component", "src/a.tsx", 'const c = "#ff0000";'],
    ["a short hex colour", "src/a.tsx", 'const c = "#fff";'],
    [
      "a hex colour in CSS outside tokens.css",
      "src/styles/index.css",
      "a { color: #1c1b19; }",
    ],
    ["an rgb function", "src/a.tsx", 'const c = "rgb(0 0 0)";'],
    [
      "an oklch function",
      "src/styles/index.css",
      "a { color: oklch(0.5 0.1 20); }",
    ],
    ["a palette class", "src/a.tsx", '<div className="bg-red-500" />'],
    [
      "a variant palette class",
      "src/a.tsx",
      '<div className="dark:hover:text-zinc-700" />',
    ],
    [
      "a palette class with opacity",
      "src/a.tsx",
      '<div className="border-blue-300/50" />',
    ],
    ["a white utility", "src/a.tsx", '<div className="text-white" />'],
    [
      "an arbitrary hex colour",
      "src/a.tsx",
      '<div className="bg-[#123456]" />',
    ],
    [
      "an arbitrary colour function",
      "src/a.tsx",
      '<div className="text-[rgb(1,2,3)]" />',
    ],
    ["an inline style colour", "src/a.tsx", "<div style={{ color: tone }} />"],
    [
      "a remote stylesheet import",
      "src/styles/index.css",
      '@import "https://example.com/a.css";',
    ],
    [
      "a remote url()",
      "src/styles/index.css",
      'a { background: url("https://example.com/a.png"); }',
    ],
    [
      "a remote script in the HTML",
      "index.html",
      '<script src="https://example.com/a.js"></script>',
    ],
    ["a named colour in CSS", "src/styles/index.css", "a { color: red; }"],
    [
      "a named colour in a border shorthand",
      "src/styles/index.css",
      "a { border: 1px solid Tomato; }",
    ],
    [
      "a system colour",
      "src/styles/index.css",
      "a { background: Canvas; color: CanvasText; }",
    ],
    [
      "a named colour inside a gradient",
      "src/styles/index.css",
      "a { background: linear-gradient(to right, var(--card), rebeccapurple); }",
    ],
    [
      "light-dark() in CSS",
      "src/styles/index.css",
      "a { color: light-dark(var(--a), var(--b)); }",
    ],
    [
      "light-dark() with keywords",
      "src/styles/index.css",
      "a { color: light-dark(red, blue); }",
    ],
    [
      "the color() function",
      "src/styles/index.css",
      "a { color: color(srgb 1 0 0); }",
    ],
    [
      "a keyword in an arbitrary utility",
      "src/a.tsx",
      '<p className="text-[red]" />',
    ],
    [
      "a typed arbitrary keyword",
      "src/a.tsx",
      '<p className="hover:bg-[color:salmon]" />',
    ],
    [
      "an arbitrary light-dark",
      "src/a.tsx",
      '<p className="bg-[light-dark(#fff,#000)]" />',
    ],
    ["an SVG fill keyword", "src/a.tsx", '<path fill="red" />'],
    [
      "an SVG stroke keyword in braces",
      "src/a.tsx",
      "<path stroke={'blue'} />",
    ],
    ["an SVG fill hex", "src/a.tsx", '<path fill="#abc" />'],
    [
      "a multi-line inline style colour",
      "src/a.tsx",
      "<div\n  style={{\n    width: 1,\n    color: tone,\n  }}\n/>",
    ],
    [
      "a shorthand colour in an inline style",
      "src/a.tsx",
      "<div style={{ width: 1, background }} />",
    ],
    [
      "an inline border",
      "src/a.tsx",
      '<div style={{ border: "1px solid" }} />',
    ],
    [
      "a style held in a variable",
      "src/a.tsx",
      "const s = { color: tone };\n<div style={s} />",
    ],
    ["a style from a call", "src/a.tsx", "<div style={make(tone)} />"],
    ["a colour written through the DOM", "src/a.ts", "el.style.color = tone;"],
    [
      "a custom colour property written through the DOM",
      "src/a.ts",
      'el.style.setProperty("color", tone);',
    ],
    [
      "a background written through the DOM",
      "src/a.ts",
      "el.style.backgroundColor = tone;",
    ],
  ])("%s", (_name, path, text) => {
    expect(messages(path, text).length).toBeGreaterThan(0);
  });
});

describe("design rules: what is allowed", () => {
  it.each([
    [
      "a token utility",
      "src/a.tsx",
      '<div className="bg-card text-muted-foreground border-border" />',
    ],
    [
      "a token with opacity",
      "src/a.tsx",
      '<div className="bg-background/75" />',
    ],
    [
      "a chart colour variable",
      "src/a.tsx",
      'const stroke = "var(--chart-2)";',
    ],
    ["an in-page anchor", "src/a.tsx", '<a href="#main">Skip</a>'],
    ["an id selector", "src/a.tsx", 'document.querySelector("#root");'],
    [
      "literals in tokens.css",
      "src/styles/tokens.css",
      ":root { --background: #f1f0ec; }",
    ],
    ["a tailwind import", "src/styles/index.css", '@import "tailwindcss";'],
    ["a relative import", "src/styles/index.css", '@import "./tokens.css";'],
    ["a colour literal in a line comment", "src/a.tsx", "// was #ff0000"],
    [
      "keywords that are not colours",
      "src/styles/index.css",
      "a { color: currentColor; background: transparent; border: 0 none; fill: none; }",
    ],
    [
      "a token whose name is a colour keyword",
      "src/styles/index.css",
      "a { color: var(--background); background: var(--card); border-color: var(--border); }",
    ],
    [
      "a custom-property declaration in a component layer",
      "src/styles/index.css",
      "@layer base { :root { --space: 4px; } }",
    ],
    [
      "currentColor and none on SVG attributes",
      "src/a.tsx",
      '<path fill="none" stroke="currentColor" />',
    ],
    [
      "an SVG fill from a token variable",
      "src/a.tsx",
      '<path fill="var(--chart-1)" />',
    ],
    [
      "a keyword-looking arbitrary value that is not a colour",
      "src/a.tsx",
      '<div className="w-[min(28rem,100%)] text-[13px] bg-[var(--card)]" />',
    ],
    [
      "an inline style with dynamic geometry only",
      "src/a.tsx",
      "<div style={{ width: `${pct}%`, height }} />",
    ],
    [
      "setting the colour scheme through the DOM",
      "src/a.ts",
      'root.style.colorScheme = dark ? "dark" : "light";',
    ],
    [
      "a style prop name inside a string",
      "src/a.tsx",
      'const label = "the style of the page";',
    ],
  ])("%s", (_name, path, text) => {
    expect(messages(path, text)).toEqual([]);
  });
});

describe("the committed sources", () => {
  it("pass the gate", () => {
    const root = repositoryRoot();
    const files = findFiles(
      root,
      path =>
        /^(?:src\/.+\.(?:tsx?|css)|index\.html)$/u.test(path) &&
        !/\.test\.tsx?$/u.test(path),
    );
    expect(files.length).toBeGreaterThan(5);
    for (const path of files) {
      expect({
        path,
        findings: checkDesignFile(path, readText(root, path)),
      }).toEqual({ path, findings: [] });
    }
  });
});

describe("assets that cannot read the page's variables", () => {
  const tokens = ":root { --primary: #1C1B19; --primary-foreground: #fdfcfb; }";
  it("may use a value tokens.css defines, in any case", () => {
    expect(
      checkAssetColours(
        '<rect fill="#1c1b19"/><path stroke="#FDFCFB"/>',
        tokens,
      ),
    ).toEqual([]);
  });
  it.each([
    ["another hex", '<rect fill="#ff0000"/>'],
    ["a keyword", '<rect fill="red"/>'],
    ["a function", '<rect fill="rgb(1 2 3)"/>'],
    ["light-dark()", "<style>a{fill:light-dark(#1c1b19,#fdfcfb)}</style>"],
  ])("refuses %s", (_name, svg) => {
    expect(checkAssetColours(svg, tokens).length).toBeGreaterThan(0);
  });
  it("covers the committed favicon", () => {
    const root = repositoryRoot();
    const icons = findFiles(root, path => /^public\/.+\.svg$/u.test(path));
    expect(icons).toContain("public/favicon.svg");
    for (const path of icons) {
      expect({
        path,
        findings: checkAssetColours(
          readText(root, path),
          readText(root, "src/styles/tokens.css"),
        ),
      }).toEqual({ path, findings: [] });
    }
  });
});
