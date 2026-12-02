// What may be inside the built JavaScript and CSS (dist/**/*.js, *.css), judged
// as text. The lint rules judge the source; the CSP judges what runs; this is
// the third look, at what actually ships, including every dependency's code:
// no remote URL, no scripted or data URL, and no way to evaluate a string or load
// a script or a worker.
//
// A URL that a dependency carries as a string it never fetches (an XML
// namespace, a pointer in an error message) is listed below, exactly. A new URL
// appearing after an update fails the build until a person reads it and adds it
// here with a reason; a prefix or a wildcard is never an entry.

export type BundleFinding = { readonly path: string; readonly message: string };

type Allowed = { readonly value: string; readonly reason: string };

export const ALLOWED_URLS: readonly Allowed[] = [
  {
    value: "http://www.w3.org/2000/svg",
    reason: "SVG namespace, an identifier that React passes to createElementNS",
  },
  {
    value: "http://www.w3.org/1999/xlink",
    reason: "XLink namespace, an identifier",
  },
  {
    value: "http://www.w3.org/1998/Math/MathML",
    reason: "MathML namespace, an identifier",
  },
  {
    value: "http://www.w3.org/XML/1998/namespace",
    reason: "XML namespace, an identifier",
  },
  {
    value: "https://react.dev/errors/",
    reason:
      "the production error message points here; it is text, never fetched",
  },
  {
    value: "https://base-ui.com/production-error",
    reason:
      "the production error message points here; it is text, never fetched",
  },
  {
    value: "http://localhost",
    reason:
      "React's placeholder base for parsing a relative URL; never fetched",
  },
];

// `javascript:` appears in React's own strings: a placeholder that throws, and the
// message about an unexpected form submission. Each is listed whole, from the
// first character of the string to its last: a payload added to, or inside, one
// of them is a different string and a finding.
// The scheme is built from pieces, like the other words this file refuses.
const SCHEME = ["java", "script"].join("");
export const ALLOWED_SCRIPT_URL_STRINGS: readonly string[] = [
  `${SCHEME}:throw new Error('React has blocked a ${SCHEME}: URL as a security precaution.')`,
  `${SCHEME}:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')`,
];

const URL_PATTERN = /(?:https?|wss?|ftp|file|blob):\/\/[^\s"'`)\\<>]*/giu;
// A protocol-relative URL that starts a string or a CSS url(): `"//host/x"`.
const PROTOCOL_RELATIVE =
  /(?:["'`(]|\burl\()\s*\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+/giu;
const SCRIPT_URL = /javascript:/giu;
const DATA_URL =
  /data:\s*(?:text|application)\/(?:java|ecma|x-java)?script|data:\s*text\/html/giu;
const IMPORT_RULE = /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\//giu;

const SINKS: readonly (readonly [RegExp, string])[] = [
  [/(?<![\w.$])eval\s*\(/gu, "eval()"],
  [/\bnew\s+Function\s*\(/gu, "new Function()"],
  [/(?<![\w.$])Function\s*\(\s*["'`]/gu, "Function() on a string"],
  [/\bdocument\s*\.\s*write(?:ln)?\s*\(/gu, "document.write()"],
  [/\bimportScripts\s*\(/gu, "importScripts()"],
  [/\bnew\s+(?:Shared)?Worker\s*\(/gu, "a Worker"],
  [/\b(?:setTimeout|setInterval)\s*\(\s*["'`]/gu, "a timer with a string"],
  [/\(\s*0\s*,\s*eval\s*\)/gu, "an indirect eval"],
  [
    /\b(?:globalThis|window|self|top|parent|frames|global)\s*\.\s*eval\b/gu,
    "eval through the global object",
  ],
  [/\[\s*["'`](?:eval|Function)["'`]\s*\]/gu, "eval or Function by name"],
  [
    /\bReflect\s*\.\s*(?:construct|apply)\s*\(\s*Function\b/gu,
    "Function through Reflect",
  ],
  [
    /\.\s*constructor\s*\.\s*constructor\s*\(/gu,
    "the Function constructor through .constructor.constructor",
  ],
  [
    /(?<![\w.$])(?:Shared)?Worker(?![\w$])/gu,
    "a Worker (named, so an alias cannot hide it)",
  ],
  [/\bserviceWorker\b/gu, "a service worker"],
  [/\.\s*addModule\s*\(/gu, "a worklet module"],
];
// Markup that loads from another origin, written inside a string of HTML.
const MARKUP_URL =
  /\b(?:src|href|action|data|poster|srcset|formaction|ping)\s*=\s*["']?\s*(?:https?:)?\/\//giu;
// A scheme joined to the rest of a URL in code: "https:" + "//host".
const JOINED_URL = /["'`](?:https?|wss?|ftp):["'`]\s*\+\s*["'`]\s*\/\//giu;

// The escapes a string or a name can hide a URL or a keyword behind: \/, \uXXXX,
// \u{X}, \xXX. A pair of backslashes is kept as it is, so that `\\/` stays an
// escaped backslash followed by a slash.
const ESCAPE =
  /\\(?:u\{([0-9a-f]{1,6})\}|u([0-9a-f]{4})|x([0-9a-f]{2})|([\\/]))/giu;
export const decodeEscapes = (text: string): string =>
  text.replaceAll(ESCAPE, (all, braced, four, two, plain) => {
    if (plain !== undefined) return plain === "/" ? "/" : all;
    const code = Number.parseInt(String(braced ?? four ?? two), 16);
    return code > 0x10_ff_ff ? all : String.fromCodePoint(code);
  });

const isAllowedUrl = (url: string): boolean =>
  ALLOWED_URLS.some(entry => entry.value === url);

/** Does an allowed `javascript:` string sit exactly around the match? */
const isAllowedScriptUrl = (text: string, at: number): boolean =>
  ALLOWED_SCRIPT_URL_STRINGS.some(allowed => {
    for (
      let offset = allowed.indexOf(`${SCHEME}:`);
      offset !== -1;
      offset = allowed.indexOf(`${SCHEME}:`, offset + 1)
    ) {
      if (at - offset >= 0 && text.startsWith(allowed, at - offset)) {
        return true;
      }
    }
    return false;
  });

/**
 * Findings for one built file (a script, a style sheet, an image, a manifest, a
 * page). The escapes are decoded first, so `https:\/\/host` and `\u0065val` are
 * read as what they mean.
 */
export const inspectBundle = (
  path: string,
  source: string,
): BundleFinding[] => {
  const text = decodeEscapes(source);
  const findings: BundleFinding[] = [];
  const add = (message: string): number => findings.push({ path, message });
  const seen = new Set<string>();
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = match[0];
    if (!isAllowedUrl(url) && !seen.has(url)) {
      seen.add(url);
      add(
        `a URL that is not on the allow-list (tools/bundle-rules.ts): ${url.slice(0, 80)}`,
      );
    }
  }
  for (const match of text.matchAll(PROTOCOL_RELATIVE)) {
    add(`a protocol-relative URL: ${match[0].trim().slice(0, 80)}`);
  }
  for (const match of text.matchAll(MARKUP_URL)) {
    add(
      `markup that loads from another origin: ${match[0].trim().slice(0, 80)}`,
    );
  }
  for (const match of text.matchAll(JOINED_URL)) {
    add(`a URL assembled from a scheme and a path: ${match[0].slice(0, 80)}`);
  }
  for (const match of text.matchAll(SCRIPT_URL)) {
    if (!isAllowedScriptUrl(text, match.index)) {
      add(`a javascript: URL: ${text.slice(match.index, match.index + 40)}`);
    }
  }
  for (const match of text.matchAll(DATA_URL)) {
    add(`a data: URL of a script or a page: ${match[0]}`);
  }
  for (const match of text.matchAll(IMPORT_RULE)) {
    add(`a remote @import: ${match[0].trim()}`);
  }
  for (const [pattern, name] of SINKS) {
    if (pattern.test(text)) add(`${name} is in the bundle`);
    pattern.lastIndex = 0;
  }
  return findings;
};
