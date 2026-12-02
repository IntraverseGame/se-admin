import {
  child,
  children,
  classifyFile,
  cookedOf,
  memberName,
  type Node,
  type Rule,
  stringValue,
} from "./ast.ts";
import {
  aliasHandlers,
  isDocument,
  isGlobalObject,
  merge,
  newAliases,
  patternKeys,
} from "./browser-globals.ts";
import type { Classified } from "./places.ts";

// The rules for code that runs in the browser: src/ and public/, not tests, not
// tooling. Each one has fixtures in browser-rules.test.ts.

export const browserCode = (file: Classified): boolean =>
  file.place.kind !== "tooling" && !file.test;

const STORAGE = [
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "caches",
  "cookieStore",
];
const TRANSPORTS = [
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "WebTransport",
  "Worker",
  "SharedWorker",
];
const ESCAPES = ["open", "eval", "Function", "location"];

const BANNED_ON_GLOBAL: ReadonlySet<string> = new Set([
  ...STORAGE,
  ...TRANSPORTS,
  ...ESCAPES,
]);

// Names that are refused on any object, not only on a global one.
const BANNED_ON_ANY: ReadonlySet<string> = new Set([
  "sendBeacon",
  "serviceWorker",
]);

const NO_NAMES: ReadonlySet<string> = new Set();

/**
 * The one place that may read browser objects is the composition root. The
 * theme script in public/ is the one other: it reads the saved theme before
 * first paint, so it may read `localStorage` and nothing else.
 */
const mayTouchBrowser = (file: Classified): boolean =>
  file.path === "src/app/wire.ts";
const EXEMPT_NAMES: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["public/theme-init.js", new Set(["localStorage"])],
]);

const mayFetch = (file: Classified): boolean =>
  mayTouchBrowser(file) ||
  (file.place.kind === "layer" && file.place.layer === "infrastructure");

export const browserEscapes: Rule = {
  meta: { type: "problem" },
  create(context) {
    const file = classifyFile(context);
    if (!browserCode(file) || mayTouchBrowser(file)) return {};
    const exempt = EXEMPT_NAMES.get(file.path) ?? NO_NAMES;
    const aliases = newAliases();
    const report = (node: Node, name: string): void => {
      context.report({
        node,
        message: `${name} through a global object is refused: browser storage, transports and navigation have one owner each (specs/security/browser-and-data.md)`,
      });
    };
    const banned = (name: string): boolean =>
      (BANNED_ON_GLOBAL.has(name) && !exempt.has(name)) ||
      (name === "fetch" && !mayFetch(file));
    return merge(aliasHandlers(aliases), {
      MemberExpression(node) {
        const object = child(node, "object");
        const name = memberName(node);
        if (isGlobalObject(object, aliases)) {
          if (node["computed"] === true && name === undefined) {
            context.report({
              node,
              message:
                "computed access on a global object is refused: name the property",
            });
          } else if (name !== undefined && banned(name)) {
            report(node, name);
          }
        } else if (isDocument(object, aliases)) {
          if (name === "cookie" || name === "location") {
            report(node, `document.${name}`);
          }
        } else if (name !== undefined && BANNED_ON_ANY.has(name)) {
          report(node, name);
        }
      },
      VariableDeclarator(node) {
        const id = child(node, "id");
        const init = child(node, "init");
        if (id?.type !== "ObjectPattern") return;
        const onGlobal = isGlobalObject(init, aliases);
        if (!onGlobal && !isDocument(init, aliases)) return;
        for (const { node: property, name } of patternKeys(id)) {
          if (name === undefined) continue;
          const refused = onGlobal
            ? banned(name)
            : name === "cookie" || name === "location";
          if (refused) report(property, name);
        }
      },
    });
  },
};

const FORBIDDEN_ELEMENTS: ReadonlySet<string> = new Set([
  "script",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "base",
  "link",
  "meta",
]);

export const embeddingElements: Rule = {
  meta: { type: "problem" },
  create(context) {
    const file = classifyFile(context);
    if (!browserCode(file)) return {};
    const refuse = (node: Node, name: string): void => {
      context.report({
        node,
        message: `<${name}> is refused: index.html owns the document head and every resource (specs/security/browser-and-data.md)`,
      });
    };
    return {
      JSXOpeningElement(node) {
        const name = identifierNameOfJsx(child(node, "name"));
        if (name !== undefined && FORBIDDEN_ELEMENTS.has(name))
          refuse(node, name);
      },
      CallExpression(node) {
        const callee = child(node, "callee");
        const method = callee === undefined ? undefined : memberName(callee);
        if (method !== "createElement" && method !== "createElementNS") return;
        const [first, second] = children(node, "arguments");
        const tag = stringValue(method === "createElementNS" ? second : first);
        if (tag !== undefined && FORBIDDEN_ELEMENTS.has(tag.toLowerCase())) {
          refuse(node, tag);
        }
      },
    };
  },
};

const identifierNameOfJsx = (node: Node | undefined): string | undefined =>
  node?.type === "JSXIdentifier" && typeof node["name"] === "string"
    ? node["name"]
    : undefined;

const REMOTE =
  /^(?:(?:https?|wss?|ftp|file|data|blob|javascript):|\/\/[^/\s])/iu;
// XML namespaces are identifiers, never fetched.
const NAMESPACES: ReadonlySet<string> = new Set([
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1999/xlink",
  "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/1999/xhtml",
]);

const IMPORT_PARENTS: ReadonlySet<string> = new Set([
  "ImportDeclaration",
  "ExportAllDeclaration",
  "ExportNamedDeclaration",
  "ImportExpression",
  "TSImportType",
  "TSExternalModuleReference",
]);

export const remoteUrls: Rule = {
  meta: { type: "problem" },
  create(context) {
    const file = classifyFile(context);
    if (!browserCode(file)) return {};
    const refuse = (node: Node, value: string): void => {
      context.report({
        node,
        message: `"${value.slice(0, 40)}" is a remote or scripted URL: the app loads nothing from elsewhere and calls only its own origin (CSP default-src 'none', connect-src 'self')`,
      });
    };
    return {
      Literal(node) {
        const value = node["value"];
        if (typeof value !== "string") return;
        const parent = child(node, "parent");
        if (parent !== undefined && IMPORT_PARENTS.has(parent.type)) return;
        if (REMOTE.test(value) && !NAMESPACES.has(value)) refuse(node, value);
      },
      TemplateLiteral(node) {
        const [first] = children(node, "quasis");
        const cooked = first === undefined ? undefined : cookedOf(first);
        if (typeof cooked === "string" && REMOTE.test(cooked))
          refuse(node, cooked);
      },
    };
  },
};
