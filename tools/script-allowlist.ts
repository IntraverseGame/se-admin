// The positive side of the script policy (script-policy.ts): a package.json
// `scripts` value or wireit `command` runs only the commands listed here, in the
// shapes listed here. The deny rules in script-policy.ts catch known-bad text;
// this list catches everything nobody thought of (`pnpm create`, `deno run
// <url>`, `corepack prepare`, `sh ./x.sh`, a new interpreter), because a command
// that is not on it is refused. Adding a command is a reviewed edit to this file.
//
// A command is split on the shell's own operators (`&&`, `||`, `;`, `|`, `&`,
// newline) and each part is judged on its own. Anything that lets the shell
// build a command from text (a subshell, backticks, `$` expansion, a redirect, a
// backslash) is refused: no reviewed command needs it.

type Words = readonly string[];

const FLAG = /^--?[A-Za-z][A-Za-z0-9-]*(?:=[A-Za-z0-9._/:@-]+)?$/u;
// An argument that is a path or a plain word, not a URL or an option that loads code.
const PLAIN_ARGUMENT = /^[A-Za-z0-9_./*@:+=,{}~-]+$/u;
const LOADS_CODE =
  /^(?:-r|--require|--import|--loader|--experimental-loader|--eval|-e|--registry|--userconfig|--globalconfig|--config\.[^=]*|--inspect(?:-brk)?|--env-file|--use-system-ca)(?:=|$)/u;
// `-p` is "print" for node and tsx and "project" for tsc: refused only where it runs code.
const PRINTS = /^(?:-p|--print)(?:=|$)/u;
const TOOLS_SCRIPT = /^tools\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)*\.ts$/u;

type Split = { readonly parts: Words[]; readonly refusals: string[] };

/** The shell parts of a command, with the quotes removed from each word. */
const split = (command: string): Split => {
  const refusals: string[] = [];
  const parts: string[][] = [[]];
  let word: string | undefined;
  let quote: '"' | "'" | undefined;
  const endWord = (): void => {
    if (word !== undefined) parts.at(-1)?.push(word);
    word = undefined;
  };
  const endPart = (): void => {
    endWord();
    parts.push([]);
  };
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index] ?? "";
    if (quote === undefined && "$`\\<>()".includes(char)) {
      refusals.push(
        `uses "${char}" (a subshell, an expansion, a redirect, or an escape: the command is judged as written)`,
      );
      continue;
    }
    if (quote !== undefined) {
      if (char === quote) quote = undefined;
      else if (char === "$" || char === "`") {
        refusals.push(`uses "${char}" inside quotes (an expansion)`);
      } else word = (word ?? "") + char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      word ??= "";
    } else if (char === " " || char === "\t") endWord();
    else if (char === "\n" || char === ";") endPart();
    else if (char === "|" || char === "&") {
      if (command[index + 1] === char) index += 1;
      endPart();
    } else word = (word ?? "") + char;
  }
  if (quote !== undefined) refusals.push("has an unclosed quote");
  endWord();
  return { parts: parts.filter(part => part.length > 0), refusals };
};

// A path that leaves the repository: `..` as a segment (also after `=`), an
// absolute path, a home path. A reviewed script works inside the checkout.
const PARENT_PATH = /(?:^|[/=])\.\.(?:\/|$)/u;
const OUTSIDE_PATH = /(?:^|=)[/~]/u;

const justFlagsOrPlain = (words: Words, runsCode = false): string | null => {
  for (const word of words) {
    if (PARENT_PATH.test(word))
      return `"${word}" climbs out of the repository (..)`;
    if (OUTSIDE_PATH.test(word)) {
      return `"${word}" is an absolute or home path (a command works inside the checkout)`;
    }
    if (LOADS_CODE.test(word) || (runsCode && PRINTS.test(word))) {
      return `"${word}" loads code or repoints a registry`;
    }
    if (
      word.includes("://") ||
      /^(?:https?|ftp|file|data|git)\b/iu.test(word)
    ) {
      return `"${word}" is a URL`;
    }
    if (!FLAG.test(word) && !PLAIN_ARGUMENT.test(word)) {
      return `the argument "${word}" is not a plain path or flag`;
    }
  }
  return null;
};

type Judge = (args: Words) => string | null;

const rest = (args: Words, expect: Words): string | null =>
  expect.every((word, index) => args[index] === word) &&
  args.length === expect.length
    ? null
    : `must be exactly \`${expect.join(" ")}\``;

// The one `find` the repository runs: the `clean:cache` script. Not a filter
// language: `-delete`, another `-name`, another path, another action are each a
// different command, and each is refused.
const CLEAN_CACHE: Words = [
  ".",
  "-name",
  ".wireit",
  "-type",
  "d",
  "-not",
  "-path",
  "*/node_modules/*",
  "-prune",
  "-exec",
  "rm",
  "-rf",
  "{}",
  "+",
];
const judgeFind: Judge = args => rest(args, CLEAN_CACHE);

/**
 * The executables a package.json command may start with, and how each is
 * judged.
 */
const JUDGES: Readonly<Record<string, Judge>> = {
  wireit: args => (args.length === 0 ? null : "takes no arguments"),
  vite: args => {
    const first = args.find(word => !word.startsWith("-"));
    if (first !== undefined && first !== "build" && first !== "preview") {
      return `runs "${first}", not build or preview`;
    }
    return justFlagsOrPlain(args);
  },
  vitest: args => justFlagsOrPlain(args),
  oxlint: args => justFlagsOrPlain(args),
  oxfmt: args => justFlagsOrPlain(args),
  stylelint: args => justFlagsOrPlain(args),
  tsc: args => justFlagsOrPlain(args),
  tsx: args =>
    TOOLS_SCRIPT.test(args[0] ?? "") && !(args[0] ?? "").includes("..")
      ? justFlagsOrPlain(args.slice(1), true)
      : "runs only a script under tools/ (tools/<name>.ts)",
  node: args => {
    const script = args.findIndex(word => !word.startsWith("-"));
    const flags = script < 0 ? args : args.slice(0, script);
    if (flags.some(flag => flag !== "--no-warnings")) {
      return "allows only --no-warnings before the script";
    }
    const target = args[script] ?? "";
    return TOOLS_SCRIPT.test(target) && !target.includes("..")
      ? justFlagsOrPlain(args.slice(script + 1), true)
      : "runs only a script under tools/ (tools/<name>.ts)";
  },
  find: judgeFind,
  git: args => rest(args, ["config", "core.hooksPath", ".githooks"]),
  pnpm: args => {
    if (args[0] !== "audit") return "may run only `pnpm audit`";
    // Read-only flags only: `--fix` writes overrides into the workspace file.
    for (const word of args.slice(1)) {
      if (
        !/^(?:--(?:prod|production|dev|json|audit-level|no-optional)|-[PD])$/u.test(
          word,
        ) &&
        !/^(?:low|moderate|high|critical)$/u.test(word)
      ) {
        return `audit allows --prod, --dev, --json, --audit-level, --no-optional and a level, not "${word}"`;
      }
    }
    return null;
  },
};

/** The names a command may start with. */
export const ALLOWED_EXECUTABLES: readonly string[] = Object.keys(JUDGES);

/** The findings for one script or wireit command; none means it is allowed. */
export const commandAllowFindings = (command: string): string[] => {
  const findings: string[] = [];
  if (/NODE_OPTIONS/u.test(command)) {
    findings.push("sets NODE_OPTIONS (it loads code into every node process)");
  }
  const { parts, refusals } = split(command);
  findings.push(...refusals);
  if (parts.length === 0) findings.push("is empty");
  for (const [first = "", ...args] of parts) {
    if (/^[A-Za-z_][A-Za-z0-9_]*=/u.test(first)) {
      findings.push(
        `starts a command with a variable assignment ("${first.split("=")[0] ?? ""}=": an environment change is a reviewed tool, not a script)`,
      );
      continue;
    }
    const judge = JUDGES[first];
    if (judge === undefined) {
      findings.push(
        `runs "${first}", which is not an allowed command (${ALLOWED_EXECUTABLES.join(", ")}); a new command is a reviewed edit to tools/script-allowlist.ts`,
      );
      continue;
    }
    const problem = judge(args);
    if (problem !== null) findings.push(`${first}: ${problem}`);
  }
  return findings;
};
