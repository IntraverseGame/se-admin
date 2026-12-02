// Inspects a built bundle (dist) against the security spec
// (specs/security.md): the headers file is the policy, the HTML has no inline
// code or remote origin, and nothing that should not ship is in the output.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { inspectBundle } from "./bundle-rules.ts";

export const walk = (directory: string): string[] =>
  readdirSync(directory).flatMap(name => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

export type OutputFinding = { readonly path: string; readonly message: string };

export const inspectHtml = (path: string, html: string): OutputFinding[] => {
  const findings: OutputFinding[] = [];
  const add = (message: string): number => findings.push({ path, message });
  for (const match of html.matchAll(/<script\b[^>]*>/giu)) {
    if (!/\bsrc=/iu.test(match[0])) add("inline script");
  }
  if (/<style\b/iu.test(html)) add("inline <style>");
  if (/\sstyle=/iu.test(html)) add("inline style attribute");
  if (/\son[a-z]+\s*=/iu.test(html)) add("inline event handler");
  if (/(?:src|href)=["']?(?:https?:)?\/\//iu.test(html))
    add("a resource from another origin");
  if (/<meta[^>]+http-equiv=["']?refresh/iu.test(html)) add("a meta refresh");
  return findings;
};

/** What the output may contain, by extension (and the headers file by name). */
export const ALLOWED_EXTENSIONS: ReadonlySet<string> = new Set([
  "html",
  "js",
  "css",
  "woff2",
  "svg",
  "ico",
  "json",
  "webmanifest",
]);
// Files read as text and judged by inspectBundle (URLs, scripted URLs, sinks).
const TEXT_FILE = /\.(?:[cm]?js|css|html|svg|json|webmanifest)$/u;

/** An SVG is a document: no script, no foreign content, no external reference. */
export const inspectSvg = (path: string, svg: string): OutputFinding[] => {
  const findings: OutputFinding[] = [];
  const add = (message: string): number => findings.push({ path, message });
  if (/<script\b/iu.test(svg)) add("a script in an SVG");
  if (/<foreignObject\b/iu.test(svg)) add("foreign content in an SVG");
  if (/<!(?:ENTITY|DOCTYPE)/iu.test(svg)) add("a DOCTYPE or entity in an SVG");
  if (/\son[a-z]+\s*=/iu.test(svg)) add("an event handler in an SVG");
  if (/<style\b/iu.test(svg)) add("a style element in an SVG");
  for (const match of svg.matchAll(
    /\b(?:xlink:)?href\s*=\s*["']?\s*([^"'\s>]*)/giu,
  )) {
    if (!(match[1] ?? "").startsWith("#"))
      add("an external reference in an SVG");
  }
  return findings;
};

export const inspectOutput = (
  directory: string,
  expectedHeaders: string,
): OutputFinding[] => {
  const findings: OutputFinding[] = [];
  const files = walk(directory);
  const rel = (path: string): string => relative(directory, path);
  const add = (path: string, message: string): number =>
    findings.push({ path: rel(path), message });

  const headersPath = join(directory, "_headers");
  try {
    if (readFileSync(headersPath, "utf8") !== expectedHeaders) {
      add(headersPath, "_headers differs from headers.ts (rebuild)");
    }
  } catch {
    add(headersPath, "_headers is missing");
  }

  for (const file of files) {
    const name = rel(file);
    // Judged by the lower-case name: a server (and a browser) takes `x.SVG` and
    // `x.Html` for an SVG and an HTML page, so a check on the exact case would
    // be skipped by renaming the file.
    const lower = name.toLowerCase();
    if (lower.endsWith(".map"))
      add(file, "a source map ships (specs/security.md)");
    if (/(?:^|\/)\.(?:env|git)/u.test(lower)) add(file, "a dot-file ships");
    if (lower.endsWith(".html")) {
      for (const finding of inspectHtml(name, readFileSync(file, "utf8")))
        findings.push(finding);
    }
    const base = lower.slice(lower.lastIndexOf("/") + 1);
    const extension = base.includes(".")
      ? base.slice(base.lastIndexOf(".") + 1)
      : "";
    // Only the exact name `_headers` is the headers file: `_Headers` is not.
    if (name !== "_headers" && !ALLOWED_EXTENSIONS.has(extension)) {
      add(file, "a file type the build does not produce: it does not ship");
    }
    if (TEXT_FILE.test(lower)) {
      for (const finding of inspectBundle(name, readFileSync(file, "utf8"))) {
        findings.push(finding);
      }
    }
    if (lower.endsWith(".svg")) {
      for (const finding of inspectSvg(name, readFileSync(file, "utf8"))) {
        findings.push(finding);
      }
    }
    if (/\.(?:[cm]?js|css|html)$/u.test(lower)) {
      const text = readFileSync(file, "utf8");
      if (/sourceMappingURL=/u.test(text))
        add(file, "a sourceMappingURL comment ships");
      if (
        /localhost:\d{4}|127\.0\.0\.1:\d{4}/u.test(text) &&
        !name.includes("node_modules")
      ) {
        add(file, "a local development address is in the bundle");
      }
    }
  }
  if (!files.some(file => rel(file) === "index.html"))
    add(join(directory, "index.html"), "index.html is missing");
  return findings;
};
