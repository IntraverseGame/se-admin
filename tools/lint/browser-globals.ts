import {
  castTypeName,
  child,
  children,
  identifierName,
  memberName,
  type Node,
  peel,
} from "./ast.ts";

// Recognising the browser's global objects however they are spelled: `window`,
// `(window as Window)`, `window!`, `(0, window)`, `globalThis.self`,
// `document.defaultView`, and a name bound to one of them (`const w = window`).
// A name is an alias in the whole file once it is bound, which over-approximates
// scope: it can only refuse more, never less.

export type Aliases = {
  readonly globals: Set<string>;
  readonly documents: Set<string>;
  readonly metas: Set<string>;
};

export const newAliases = (): Aliases => ({
  globals: new Set(),
  documents: new Set(),
  metas: new Set(),
});

const GLOBAL_ROOTS: ReadonlySet<string> = new Set([
  "window",
  "globalThis",
  "self",
  "top",
  "parent",
  "frames",
]);

// A cast to one of these names the global object whatever it wraps:
// `(event.target as Window).localStorage`.
const GLOBAL_TYPES: ReadonlySet<string> = new Set([
  "Window",
  "WorkerGlobalScope",
  "DedicatedWorkerGlobalScope",
  "SharedWorkerGlobalScope",
  "ServiceWorkerGlobalScope",
  "typeof window",
  "typeof globalThis",
  "typeof self",
]);

const castTo = (
  wrappers: readonly Node[],
  names: ReadonlySet<string>,
): boolean => wrappers.some(wrapper => names.has(castTypeName(wrapper) ?? ""));

/** `window`, `globalThis.window`, `document.defaultView`, `window.top`... */
export const isGlobalObject = (
  node: Node | undefined,
  aliases: Aliases,
): boolean => {
  const { inner: target, wrappers } = peel(node);
  if (castTo(wrappers, GLOBAL_TYPES)) return true;
  if (target === undefined) return false;
  const name = identifierName(target);
  if (name !== undefined) {
    return GLOBAL_ROOTS.has(name) || aliases.globals.has(name);
  }
  const member = memberName(target);
  if (member === undefined) return false;
  if (member === "defaultView") return true;
  return (
    GLOBAL_ROOTS.has(member) && isGlobalObject(child(target, "object"), aliases)
  );
};

const DOCUMENT_TYPES: ReadonlySet<string> = new Set([
  "Document",
  "typeof document",
]);

export const isDocument = (
  node: Node | undefined,
  aliases: Aliases,
): boolean => {
  const { inner: target, wrappers } = peel(node);
  if (castTo(wrappers, DOCUMENT_TYPES)) return true;
  if (target === undefined) return false;
  const name = identifierName(target);
  if (name !== undefined)
    return name === "document" || aliases.documents.has(name);
  const member = memberName(target);
  if (member === "ownerDocument") return true;
  return (
    member === "document" && isGlobalObject(child(target, "object"), aliases)
  );
};

/** `import.meta`, or a name bound to it. */
export const isImportMeta = (
  node: Node | undefined,
  aliases: Aliases,
): boolean => {
  const target = peel(node).inner;
  if (target === undefined) return false;
  if (target.type === "MetaProperty") return true;
  const name = identifierName(target);
  return name !== undefined && aliases.metas.has(name);
};

const bind = (
  aliases: Aliases,
  id: Node | undefined,
  init: Node | undefined,
): void => {
  const name = identifierName(id);
  if (name === undefined || init === undefined) return;
  if (isGlobalObject(init, aliases)) aliases.globals.add(name);
  if (isDocument(init, aliases)) aliases.documents.add(name);
  if (isImportMeta(init, aliases)) aliases.metas.add(name);
};

/** Handlers that record aliases: `const w = window`, `w = window`. */
export const aliasHandlers = (
  aliases: Aliases,
): Record<string, (node: Node) => void> => ({
  VariableDeclarator(node) {
    bind(aliases, child(node, "id"), child(node, "init"));
  },
  AssignmentExpression(node) {
    bind(aliases, child(node, "left"), child(node, "right"));
  },
});

/** Runs several handlers registered for the same node type. */
export const merge = (
  ...sets: readonly Record<string, (node: Node) => void>[]
): Record<string, (node: Node) => void> => {
  const merged: Record<string, ((node: Node) => void)[]> = {};
  for (const set of sets) {
    for (const [type, handler] of Object.entries(set)) {
      (merged[type] ??= []).push(handler);
    }
  }
  return Object.fromEntries(
    Object.entries(merged).map(([type, handlers]) => [
      type,
      (node: Node) => {
        for (const handler of handlers) handler(node);
      },
    ]),
  );
};

/** The keys of an ObjectPattern, when the key is a plain name. */
export const patternKeys = (
  pattern: Node,
): readonly {
  readonly node: Node;
  readonly name: string | undefined;
}[] =>
  children(pattern, "properties").map(property => ({
    node: property,
    name:
      property["computed"] === true
        ? undefined
        : identifierName(child(property, "key")),
  }));
