import { realpathSync } from "node:fs";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";

import { type Classified, classify } from "./places.ts";

// The slice of the ESTree that oxlint hands a plugin, typed just enough to read
// it without `any`.

export type Node = { readonly type: string; readonly [key: string]: unknown };

export type Context = {
  readonly filename: string;
  report(diagnostic: { node: Node; message: string }): void;
};

export type Rule = {
  readonly meta: { readonly type: "problem" };
  create(context: Context): Record<string, (node: Node) => void>;
};

export const isNode = (value: unknown): value is Node =>
  typeof value === "object" &&
  value !== null &&
  "type" in value &&
  typeof value.type === "string";

export const child = (node: Node, key: string): Node | undefined => {
  const value = node[key];
  return isNode(value) ? value : undefined;
};

export const children = (node: Node, key: string): readonly Node[] => {
  const value = node[key];
  return Array.isArray(value) ? value.filter(item => isNode(item)) : [];
};

/** The cooked text of a template element: `value` is a plain object. */
export const cookedOf = (quasi: Node): string | undefined => {
  const value = quasi["value"];
  if (typeof value !== "object" || value === null || !("cooked" in value)) {
    return undefined;
  }
  return typeof value.cooked === "string" ? value.cooked : undefined;
};

/** The string a literal node holds, if it holds one. */
export const stringValue = (node: Node | undefined): string | undefined => {
  if (node === undefined) return undefined;
  if (node.type === "Literal" && typeof node["value"] === "string") {
    return node["value"];
  }
  if (node.type === "TemplateLiteral") {
    const [only, ...rest] = children(node, "quasis");
    if (only !== undefined && rest.length === 0) return cookedOf(only);
  }
  return undefined;
};

/** The static name of a member expression's property: `a.b`, `a["b"]`. */
export const memberName = (node: Node): string | undefined => {
  if (node.type !== "MemberExpression") return undefined;
  const property = child(node, "property");
  if (property === undefined) return undefined;
  if (node["computed"] !== true) {
    return property.type === "Identifier" &&
      typeof property["name"] === "string"
      ? property["name"]
      : undefined;
  }
  return stringValue(property);
};

export const identifierName = (node: Node | undefined): string | undefined =>
  node?.type === "Identifier" && typeof node["name"] === "string"
    ? node["name"]
    : undefined;

// The repository this plugin belongs to, from the plugin's own location. A file
// is classified by where it sits under this root, never by the directory oxlint
// was started in: an editor, a hook or an ad-hoc run from another directory
// judges every file exactly as `pnpm lint` does.
const repositoryRoot = realpathSync(join(import.meta.dirname, "..", ".."));

const realPathOf = (filename: string): string => {
  const absolute = resolve(filename);
  try {
    return join(realpathSync(dirname(absolute)), basename(absolute));
  } catch {
    return absolute;
  }
};

/** Where a file sits in the repository, as a POSIX path, or undefined outside. */
export const repositoryPath = (filename: string): string | undefined => {
  const path = relative(repositoryRoot, realPathOf(filename));
  if (path === "" || path === ".." || path.startsWith(`..${sep}`)) {
    return undefined;
  }
  return isAbsolute(path) ? undefined : path.split(sep).join("/");
};

export const classifyFile = (context: Context): Classified => {
  const path = repositoryPath(context.filename);
  if (path === undefined) {
    // Fail closed: a file this plugin cannot place is judged by the strictest
    // rules, and reported by import-boundaries.
    return {
      path: context.filename,
      place: {
        kind: "misplaced",
        reason:
          "the file is outside the repository this lint plugin belongs to",
      },
      test: false,
    };
  }
  return classify(path);
};

const TRANSPARENT: ReadonlySet<string> = new Set([
  "TSAsExpression",
  "TSNonNullExpression",
  "TSTypeAssertion",
  "TSSatisfiesExpression",
  "ParenthesizedExpression",
  "ChainExpression",
]);
const MAX_UNWRAP = 64;

/**
 * The expression a wrapper stands for, and the wrappers on the way: `(x as T)`,
 * `x!`, `<T>x`, `x satisfies T`, `(x)`, `x?.` and `(0, x)` are all `x` at run
 * time.
 */
export const peel = (
  node: Node | undefined,
): { readonly inner: Node | undefined; readonly wrappers: readonly Node[] } => {
  const wrappers: Node[] = [];
  let current = node;
  for (let step = 0; step < MAX_UNWRAP && current !== undefined; step += 1) {
    if (TRANSPARENT.has(current.type)) {
      wrappers.push(current);
      current = child(current, "expression");
    } else if (current.type === "SequenceExpression") {
      current = children(current, "expressions").at(-1);
    } else {
      break;
    }
  }
  return { inner: current, wrappers };
};

export const unwrap = (node: Node | undefined): Node | undefined =>
  peel(node).inner;

/** The type a cast names: `Window` in `x as Window`, `typeof window`, or none. */
export const castTypeName = (wrapper: Node): string | undefined => {
  if (
    wrapper.type !== "TSAsExpression" &&
    wrapper.type !== "TSTypeAssertion" &&
    wrapper.type !== "TSSatisfiesExpression"
  ) {
    return undefined;
  }
  const type = child(wrapper, "typeAnnotation");
  if (type?.type === "TSTypeReference") {
    return identifierName(child(type, "typeName"));
  }
  if (type?.type === "TSTypeQuery") {
    const name = identifierName(child(type, "exprName"));
    return name === undefined ? undefined : `typeof ${name}`;
  }
  return undefined;
};
