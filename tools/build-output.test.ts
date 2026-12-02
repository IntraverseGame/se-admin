import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { inspectHtml, inspectOutput, inspectSvg } from "./build-output.ts";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

const HEADERS = "/*\n  X-Test: 1\n";
const GOOD_HTML =
  '<!doctype html><script type="module" src="/assets/a.js"></script><link rel="stylesheet" href="/assets/a.css"><div id="root"></div>';

const output = (files: Record<string, string>): string => {
  const directory = mkdtempSync(join(tmpdir(), "se-admin-output-"));
  directories.push(directory);
  for (const [name, content] of Object.entries({
    _headers: HEADERS,
    "index.html": GOOD_HTML,
    ...files,
  })) {
    mkdirSync(join(directory, name, ".."), { recursive: true });
    writeFileSync(join(directory, name), content);
  }
  return directory;
};
const messages = (files: Record<string, string>): string[] =>
  inspectOutput(output(files), HEADERS).map(finding => finding.message);

describe("inspectHtml", () => {
  it.each([
    ["an inline script", "<script>alert(1)</script>"],
    ["an inline style element", "<style>a{}</style>"],
    ["an inline style attribute", '<div style="color:red"></div>'],
    ["an event handler", '<img src="/a.png" onerror="x()">'],
    ["a remote script", '<script src="https://example.com/a.js"></script>'],
    [
      "a protocol-relative stylesheet",
      '<link rel="stylesheet" href="//example.com/a.css">',
    ],
    ["a meta refresh", '<meta http-equiv="refresh" content="0;url=/x">'],
  ])("refuses %s", (_name, html) => {
    expect(inspectHtml("index.html", html).length).toBeGreaterThan(0);
  });

  it("accepts external script files from the same origin", () => {
    expect(inspectHtml("index.html", GOOD_HTML)).toEqual([]);
  });
});

describe("inspectOutput", () => {
  it("accepts a clean bundle", () => {
    expect(messages({ "assets/a.js": "console.log(1)" })).toEqual([]);
  });

  it("refuses source maps and sourceMappingURL comments", () => {
    expect(messages({ "assets/a.js.map": "{}" }).join()).toMatch(/source map/u);
    expect(
      messages({ "assets/a.js": "x\n//# sourceMappingURL=a.js.map" }).join(),
    ).toMatch(/sourceMappingURL/u);
  });

  it("refuses a stale or missing headers file", () => {
    expect(messages({ _headers: "/*\n  X-Other: 1\n" }).join()).toMatch(
      /differs/u,
    );
    const directory = mkdtempSync(join(tmpdir(), "se-admin-output-"));
    directories.push(directory);
    writeFileSync(join(directory, "index.html"), GOOD_HTML);
    expect(
      inspectOutput(directory, HEADERS)
        .map(finding => finding.message)
        .join(),
    ).toMatch(/missing/u);
  });

  it("refuses dot-files and a local development address", () => {
    expect(messages({ ".env": "A=1" }).join()).toMatch(/dot-file/u);
    expect(
      messages({ "assets/a.js": 'fetch("http://localhost:5173/x")' }).join(),
    ).toMatch(/local development/u);
  });
});

describe("inspectOutput: every file of the output is judged", () => {
  it("is applied to every script and style sheet of the output", () => {
    expect(
      messages({ "assets/a.js": 'fetch("https://evil.example/x")' }).join(),
    ).toMatch(/allow-list/u);
    expect(
      messages({
        "assets/a.css": "a{background:url(//evil.example/a)}",
      }).join(),
    ).toMatch(/protocol-relative/u);
    expect(
      messages({ "theme-init.js": `${["ev", "al"].join("")}("1")` }).join(),
    ).toMatch(/eval/u);
    expect(
      messages({ "assets/a.mjs": `${["ev", "al"].join("")}("1")` }).join(),
    ).toMatch(/eval/u);
  });

  it.each([
    ["an SVG", "a.svg", '<svg xmlns="http://www.w3.org/2000/svg"></svg>'],
    ["a web manifest", "site.webmanifest", '{"name":"a","start_url":"/"}'],
    ["a JSON file", "a.json", '{"a":1}'],
    ["an icon", "favicon.ico", "\u0000"],
    ["a font", "assets/a.woff2", "wOF2"],
  ])("accepts %s", (_name, file, content) => {
    expect(messages({ [file]: content })).toEqual([]);
  });

  it.each([
    ["a text file", "robots.txt", "User-agent: *"],
    ["a file with no extension", "assets/data", "x"],
    ["an executable", "a.exe", "x"],
    ["a WebAssembly module", "assets/a.wasm", "x"],
    ["a PDF", "a.pdf", "x"],
    ["an archive", "assets/a.zip", "x"],
    ["a worker script type", "a.wasm.js.bak", "x"],
    ["an upper-case unknown type", "a.PHP", "x"],
  ])("refuses %s", (_name, file, content) => {
    expect(messages({ [file]: content }).join()).toMatch(/file type/u);
  });

  it.each([
    [
      "a remote URL in a manifest",
      "site.webmanifest",
      '{"icons":[{"src":"https://evil.example/a.png"}]}',
    ],
    ["a remote URL in JSON", "a.json", '{"u":"https:\\/\\/evil.example\\/x"}'],
    [
      "a remote URL in an SVG",
      "a.svg",
      '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.example/a.png"/></svg>',
    ],
  ])("refuses %s", (_name, file, content) => {
    expect(messages({ [file]: content }).length).toBeGreaterThan(0);
  });
});

describe("inspectOutput: the case of a name does not skip a check", () => {
  it.each([
    ["an SVG", "x.SVG", "<svg><script>1</script></svg>", /script in an SVG/u],
    ["an SVG", "x.Svg", '<svg onload="x()"></svg>', /event handler/u],
    ["a script", "assets/a.JS", `${["ev", "al"].join("")}("1")`, /eval/u],
    [
      "a style sheet",
      "assets/a.CSS",
      "a{background:url(//evil.example/a)}",
      /protocol-relative/u,
    ],
    ["a page", "extra.HTML", "<script>inline()</script>", /inline script/u],
    ["a source map", "assets/a.MAP", "{}", /source map/u],
  ])("judges %s named %s as what it is", (_name, file, content, pattern) => {
    expect(messages({ [file]: content }).join()).toMatch(pattern);
  });

  it("takes only the `_headers` at the root for the headers file", () => {
    expect(messages({ "assets/_headers": "x" }).join()).toMatch(/file type/u);
  });
});

const svg = (inner: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

describe("inspectSvg", () => {
  it.each([
    ["a script", svg("<script>a()</script>")],
    ["foreign content", svg("<foreignObject><p>x</p></foreignObject>")],
    ["an event handler", svg('<rect onload="a()"/>')],
    ["a style element", svg("<style>a{}</style>")],
    ["an entity", `<!DOCTYPE svg [<!ENTITY a "b">]>${svg("")}`],
    [
      "an external reference",
      svg('<use href="https://evil.example/a.svg#b"/>'),
    ],
    ["a linked file", svg('<image xlink:href="a.png"/>')],
    [
      "a scripted reference",
      svg(`<a href="${["java", "script"].join("")}:a()"/>`),
    ],
  ])("refuses %s", (_name, text) => {
    expect(inspectSvg("a.svg", text).length).toBeGreaterThan(0);
  });

  it("accepts shapes, gradients and a reference inside the document", () => {
    expect(
      inspectSvg(
        "a.svg",
        svg(
          '<defs><linearGradient id="g"/></defs><use href="#g"/><path d="M0 0"/>',
        ),
      ),
    ).toEqual([]);
  });
});
