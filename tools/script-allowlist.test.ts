import { describe, expect, it } from "vitest";

import { commandAllowFindings } from "./script-allowlist.ts";
import { checkScriptCommands } from "./script-policy.ts";

const asScript = (
  command: string,
): Parameters<typeof checkScriptCommands>[1] => ({
  scripts: { x: command },
});
const asWireit = (
  command: string,
): Parameters<typeof checkScriptCommands>[1] => ({
  wireit: { x: { command } },
});

describe("script allow-list: only listed commands run", () => {
  it.each([
    "wireit",
    "vite",
    "vite build",
    "vite preview",
    "vite preview --port 4173",
    "vitest run --project app",
    "vitest run --project tools",
    "tsx tools/check-public-content.ts --all",
    "tsx tools/lint/x.ts",
    "node tools/check-x.ts",
    "node --no-warnings tools/check-x.ts --staged",
    "oxlint -c .oxlintrc.json --no-ignore src tools public headers.ts",
    "oxfmt --check .",
    "oxfmt --write .",
    'stylelint --allow-empty-input --ignore-path .gitignore "**/*.css"',
    "tsc -p tsconfig.json",
    "tsc -p tsconfig.tools.json",
    "pnpm audit",
    "pnpm audit --prod --audit-level high",
    "find . -name .wireit -type d -not -path '*/node_modules/*' -prune -exec rm -rf {} +",
    "git config core.hooksPath .githooks",
    "oxlint -c .oxlintrc.json src && tsx tools/check-source-hygiene.ts",
  ])("accepts `%s`", command => {
    expect(commandAllowFindings(command)).toEqual([]);
    expect(checkScriptCommands("package.json", asScript(command))).toEqual([]);
    expect(checkScriptCommands("package.json", asWireit(command))).toEqual([]);
  });

  it.each([
    // Commands that fetch, create, or change the toolchain.
    "pnpm create vite",
    "pnpm init x",
    "npm create x",
    "npm init x",
    "pnpm self-update",
    "pnpm runtime set node 99",
    "pnpm config set registry https://example.test",
    "corepack prepare pnpm@latest --activate",
    "pnpm exec --package=evil evil",
    "pnpm exec vite",
    "pnpm run lint",
    "pnpm dlx x",
    "pnpm audit --fix",
    "pnpm audit --registry https://example.test",
    "deno run https://example.test/x.ts",
    "bun run x",
    "npm run lint",
    "yarn lint",
    // Interpreters and shells.
    "sh ./x.sh",
    "bash x.sh",
    "zsh x.sh",
    "python3 x.py",
    "ruby x.rb",
    "perl x.pl",
    "php x.php",
    "./x.sh",
    "make lint",
    "docker run x",
    "env vite",
    "xargs rm",
    "rm -rf node_modules",
    "cp a b",
    "cat x",
    "echo x",
    // Arguments that load code or leave the repository.
    "node --import https://example.test/x.mjs tools/a.ts",
    "node --import ./hook.mjs tools/a.ts",
    "node --require ./hook.cjs tools/a.ts",
    "node -r ./hook.cjs tools/a.ts",
    "node -e 'x'",
    "node -p 1",
    "node x.js",
    "node ../x.ts",
    "node tools/../x.ts",
    "tsx x.ts",
    "tsx tools/../x.ts",
    "tsx --import x tools/a.ts",
    "tsx tools/a.ts -r x",
    "tsx -e x",
    "tsx tools/a.ts https://example.test/x",
    "vite https://example.test",
    "vite dev",
    "vite optimize",
    "vitest run --import ./x.ts",
    "oxlint --config https://example.test/x.json",
    "tsc -p https://example.test/tsconfig.json",
    "git config core.hooksPath /tmp/hooks",
    "git config alias.x !sh",
    "git config --global core.hooksPath .githooks",
    "git checkout x",
    "wireit --watch",
    // Environment and shell constructs.
    "NODE_OPTIONS=--require=./x.cjs vite",
    "FOO=1 vite",
    "vite --node-options NODE_OPTIONS",
    "vite $(curl x)",
    "vite `curl x`",
    "vite > out.txt",
    "vite < in.txt",
    "vite $HOME",
    'vite "$HOME"',
    "vite \\&\\& x",
    "(vite)",
    "vite 'unclosed",
    // find may remove, nothing else.
    "find . -exec sh {} +",
    "find . -exec rm -rf {} ;",
    "find . -exec rm -rf / +",
    "find . -execdir sh -c x {} +",
    "find . -ok sh {} +",
    "find . -fprint x",
    "find / -name x",
    "find ~ -name x",
  ])("refuses `%s`", command => {
    expect(commandAllowFindings(command)).not.toEqual([]);
    expect(checkScriptCommands("package.json", asScript(command))).not.toEqual(
      [],
    );
    expect(checkScriptCommands("package.json", asWireit(command))).not.toEqual(
      [],
    );
  });

  it.each([
    "vite build && curl https://example.test/x",
    "vite build; sh x.sh",
    "vite build | tee x",
    "vite build || sh x",
    "vite build & sh x",
    "vite build\nsh x.sh",
    "vite build && pnpm create x",
    "vite build && rm -rf /",
    "vite build && \n deno run x",
  ])("judges every part of a chain: `%s`", command => {
    expect(commandAllowFindings(command)).not.toEqual([]);
  });

  it("names the command that is not allowed, and where to add one", () => {
    expect(commandAllowFindings("deno run x").join("\n")).toMatch(
      /runs "deno", which is not an allowed command .*tools\/script-allowlist\.ts/u,
    );
  });

  it("refuses an empty command", () => {
    expect(commandAllowFindings("")).not.toEqual([]);
    expect(commandAllowFindings("  ;  ")).not.toEqual([]);
  });
});
