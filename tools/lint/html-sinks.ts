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
import {
  aliasHandlers,
  isDocument,
  isGlobalObject,
  merge,
  newAliases,
} from "./browser-globals.ts";
import { browserCode } from "./browser-rules.ts";

// `se-admin/html-sinks`: the ways to write markup or evaluate a string from
// code. React renders the DOM; Trusted Types (CSP) refuse what lint cannot see.

const HTML_PROPERTIES: ReadonlySet<string> = new Set([
  "innerHTML",
  "outerHTML",
  "srcdoc",
]);
// Keys that carry markup into a DOM property or into React: refused as an
// object key, a JSX attribute and a member, so `Object.assign(el, { innerHTML })`
// and `props.dangerouslySetInnerHTML` are seen as well as the assignment.
const HTML_KEYS: ReadonlySet<string> = new Set([
  ...HTML_PROPERTIES,
  "dangerouslySetInnerHTML",
  "__html",
]);
const HTML_CALLS: ReadonlySet<string> = new Set([
  "insertAdjacentHTML",
  "createContextualFragment",
  "setHTMLUnsafe",
  "parseHTMLUnsafe",
  "execCommand",
]);
const ATTRIBUTE_SETTERS: ReadonlySet<string> = new Set([
  "setAttribute",
  "setAttributeNS",
]);

const TIMERS: ReadonlySet<string> = new Set([
  "setTimeout",
  "setInterval",
  "setImmediate",
  "execScript",
]);
const STRING_EXPRESSIONS: ReadonlySet<string> = new Set([
  "Literal",
  "TemplateLiteral",
  "BinaryExpression",
]);

const keyName = (node: Node): string | undefined =>
  node["computed"] === true
    ? stringValue(child(node, "key"))
    : (identifierName(child(node, "key")) ?? stringValue(child(node, "key")));

export const htmlSinks: Rule = {
  meta: { type: "problem" },
  create(context) {
    const file = classifyFile(context);
    if (!browserCode(file)) return {};
    const aliases = newAliases();
    const refuse = (node: Node, name: string): void => {
      context.report({
        node,
        message: `${name} writes markup or evaluates a string: React renders the DOM, and Trusted Types refuse the rest (specs/security/browser-and-data.md)`,
      });
    };
    const checkAttributeName = (node: Node, name: Node | undefined): void => {
      const literal = stringValue(name);
      if (literal === undefined) {
        refuse(node, "setAttribute with a computed attribute name");
      } else if (
        literal.toLowerCase() === "srcdoc" ||
        literal.toLowerCase().startsWith("on")
      ) {
        refuse(node, `setAttribute("${literal}")`);
      }
    };
    return merge(aliasHandlers(aliases), {
      AssignmentExpression(node) {
        const left = unwrap(child(node, "left"));
        const name = left === undefined ? undefined : memberName(left);
        if (name !== undefined && HTML_PROPERTIES.has(name)) refuse(node, name);
      },
      Property(node) {
        const name = keyName(node);
        if (name !== undefined && HTML_KEYS.has(name)) {
          refuse(node, `the key ${name}`);
        }
      },
      MemberExpression(node) {
        if (memberName(node) === "dangerouslySetInnerHTML") {
          refuse(node, "dangerouslySetInnerHTML");
        }
      },
      JSXAttribute(node) {
        const name = child(node, "name");
        if (
          name?.type === "JSXIdentifier" &&
          name["name"] === "dangerouslySetInnerHTML"
        ) {
          refuse(node, "dangerouslySetInnerHTML");
        }
      },
      JSXSpreadAttribute(node) {
        // A spread can carry dangerouslySetInnerHTML into an element. Only the
        // shared UI primitives forward props to the DOM, by design; the
        // backstop there is Trusted Types.
        const element = child(node, "parent");
        const tag = element === undefined ? undefined : child(element, "name");
        const intrinsic =
          tag?.type === "JSXIdentifier" &&
          typeof tag["name"] === "string" &&
          /^[a-z]/u.test(tag["name"]);
        if (intrinsic && file.place.kind !== "ui") {
          refuse(node, "a spread onto a DOM element outside shared/ui");
        }
      },
      CallExpression(node) {
        const callee = unwrap(child(node, "callee"));
        if (callee === undefined) return;
        const timer = identifierName(callee) ?? memberName(callee);
        const [first, second] = children(node, "arguments");
        if (
          timer !== undefined &&
          TIMERS.has(timer) &&
          first !== undefined &&
          STRING_EXPRESSIONS.has(first.type) &&
          (identifierName(callee) !== undefined ||
            isGlobalObject(child(callee, "object"), aliases))
        ) {
          refuse(node, `${timer} with a string`);
        }
        const name = memberName(callee);
        if (name === undefined) return;
        if (HTML_CALLS.has(name)) refuse(node, name);
        if (ATTRIBUTE_SETTERS.has(name)) {
          checkAttributeName(node, name === "setAttribute" ? first : second);
        }
        if (
          (name === "write" || name === "writeln") &&
          isDocument(child(callee, "object"), aliases)
        ) {
          refuse(node, `document.${name}`);
        }
      },
    });
  },
};
