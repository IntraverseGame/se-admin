// The commands a package.json runs (ADR-001, specs/security): the `scripts`
// values and every wireit `command`. A command that fetches and runs code that
// is not in the lockfile, installs something, repoints the registry, or turns
// off an install gate is refused, whatever the dependency list says. The
// commands are read by pattern; a command that needs one of these is written as
// a reviewed tool in tools/ instead. Both ways hold: the deny rules below name
// what is known to be wrong, and tools/script-allowlist.ts refuses every command
// that is not on its short list, so a command nobody thought of is refused too.

import { commandAllowFindings } from "./script-allowlist.ts";
import { checkPinnedCommands } from "./script-pins.ts";
import { UNPINNED_INSTALLERS } from "./workflow-script-rules.ts";

type Reason = { readonly pattern: RegExp; readonly message: string };

const REASONS: readonly Reason[] = [
  {
    pattern:
      /\b(?:npx|bunx|pnpx)\b|\b(?:pnpm|yarn)\s+dlx\b|\b(?:npm|bun)\s+(?:exec|x)\b/u,
    message:
      "fetches and runs a package that is not in the lockfile (npx, dlx, bunx)",
  },
  {
    pattern: /\b(?:curl|wget)\b/u,
    message: "downloads (curl, wget)",
  },
  {
    pattern:
      /\|\s*(?:sudo\s+)?(?:(?:ba|z|da|k)?sh|python[0-9.]*|node|perl|ruby|php|pwsh)\b|\beval\b|\b(?:ba|z|da|k)?sh\s+-c\b|\b(?:node|python[0-9.]*|perl|ruby|php)\s+(?:-e|--eval|-c)\b|\bbase64\s+(?:-d|--decode)\b/u,
    message:
      "pipes into an interpreter or runs inline code (eval, sh -c, node -e)",
  },
  {
    pattern:
      /\b(?:pnpm|npm|yarn|bun)\s+(?:add|install|i|update|up|upgrade|link|patch|publish|unlink|remove|rm)\b/u,
    message:
      "changes the dependencies (a dependency change is a reviewed edit, not a script)",
  },
  {
    pattern:
      /--no-ignore-scripts|--ignore-scripts=false|--registry\b|--userconfig\b|--globalconfig\b|--config\.|--no-frozen-lockfile|--dangerously-allow-all-builds|--allow-build|--trust-policy|--minimum-release-age|--no-verify\b|--unsafe-perm|--strict-ssl=false|--insecure|NODE_TLS_REJECT_UNAUTHORIZED/u,
    message:
      "turns off or steps around an install, trust, or verification gate",
  },
  {
    pattern:
      /\bsudo\b|\bchmod\s+[^\n]*\+x\b|\bchown\b|\bgit\s+(?:clone|push|pull|fetch|remote|commit|add|tag)\b/u,
    message:
      "elevates, or changes git history or the network (a script builds and checks; it does not publish)",
  },
];

type Manifest = {
  readonly scripts?: Record<string, string> | undefined;
  readonly wireit?:
    | Record<string, { command?: string } | undefined>
    | undefined;
};

/**
 * The findings for the scripts and wireit commands of one package.json. With
 * the pins (tools/pinned-commands.json) each command must also be exactly its
 * pinned text.
 */
export const checkScriptCommands = (
  prefix: string,
  json: Manifest,
  pins?: unknown,
): string[] => {
  const commands: [string, unknown][] = [
    ...Object.entries(json.scripts ?? {}).map(
      ([name, value]): [string, unknown] => [`script "${name}"`, value],
    ),
    ...Object.entries(json.wireit ?? {}).flatMap(
      ([name, task]): [string, unknown][] =>
        task !== undefined && "command" in task
          ? [[`wireit "${name}" command`, task.command]]
          : [],
    ),
  ];
  const problems: string[] =
    pins === undefined ? [] : checkPinnedCommands(prefix, json, pins);
  for (const [label, command] of commands) {
    if (typeof command !== "string") {
      problems.push(`${prefix}: ${label} is not a string`);
      continue;
    }
    for (const reason of REASONS) {
      if (reason.pattern.test(command)) {
        problems.push(`${prefix}: ${label} ${reason.message}`);
      }
    }
    for (const finding of commandAllowFindings(command)) {
      problems.push(`${prefix}: ${label} ${finding}`);
    }
    if (UNPINNED_INSTALLERS.some(pattern => pattern.test(command))) {
      problems.push(
        `${prefix}: ${label} installs a tool outside the lockfile (pip, go, cargo, gem, brew, apt, global installs)`,
      );
    }
  }
  return problems;
};
