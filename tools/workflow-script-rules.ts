// The rules for the text of a `run:` or `script:` value (workflow-rules.ts).
// A shell is read by pattern; a split that the patterns do not see passes, so a
// script that downloads gets a close read in review (specs/security).

import type { Block } from "./workflow-yaml.ts";

export const UNPINNED_INSTALLERS: readonly RegExp[] = [
  /\b(?:pip3?|pipx|uv)\s+(?:install|add|tool|run)\b/u,
  /\bpython[0-9.]*\s+-m\s+pip\b/u,
  /\bgo\s+(?:install|get)\b/u,
  /\byarn\s+(?:add|global|install|set)\b/u,
  /\bbun\s+(?:add|install|x)\b/u,
  /\b(?:pnpm|npm)\s+(?:[^\n]*\s)?(?:-g|--global)\b/u,
  /\bcargo\s+(?:install|binstall)\b/u,
  /\bgem\s+install\b/u,
  /\bbrew\s+install\b/u,
  /\b(?:apt|apt-get|aptitude|apk|dnf|yum|zypper|choco|winget|scoop)\s+(?:install|add)\b/u,
  /\bdotnet\s+tool\s+install\b/u,
  /\bcomposer\s+(?:global\s+)?require\b/u,
];

/** The findings for one script, as messages. */
export const checkScript = (block: Block): string[] => {
  const messages: string[] = [];
  const add = (message: string): number => messages.push(message);
  const script = block.text.replaceAll(/\\\n\s*/gu, " ");
  if (block.text.includes("${{")) {
    add(
      "no ${{ }} expression inside run: or script: pass it through env: (script injection)",
    );
  }
  if (
    /\b(?:curl|wget)\b[^\n]*\|\s*(?:sudo\s+)?(?:(?:ba|z|da|k|fi)?sh|python[0-9.]*|node|perl|ruby|php|pwsh)\b/u.test(
      script,
    ) ||
    /\b(?:(?:ba|z|da|k)?sh|source|\.)\s+<\(\s*(?:curl|wget)\b/u.test(script) ||
    /\b(?:eval|(?:ba|z|da|k)?sh\s+-c|(?:python[0-9.]*|node|perl|ruby|php|pwsh|deno|bun|tsx)\s+-[ce])\s+"?\$\(\s*(?:curl|wget)\b/u.test(
      script,
    ) ||
    /\$\(\s*(?:curl|wget)\b|`\s*(?:curl|wget)\b/u.test(script)
  ) {
    add("never pipe a download into a shell");
  }
  if (
    /\b(?:curl|wget)\b/u.test(script) &&
    (/(?:^|\n|[;&]\s*)\s*(?:sudo\s+)?(?:(?:ba|z|da|k)?sh|source|\.|python[0-9.]*|node|perl|ruby|php|pwsh|deno|bun|tsx)\s+[^\s-]/u.test(
      script,
    ) ||
      /\bchmod\s+[^\n]*\+?x\b/u.test(script) ||
      /(?:^|\n|[;&]\s*)\s*(?:sudo\s+)?\.\/\S/u.test(script))
  ) {
    add(
      "a script that downloads must not also run a file (download, then execute)",
    );
  }
  if (
    /\b(?:npx|bunx|pnpx)\b(?!\s+--no-install)/u.test(script) ||
    /\b(?:pnpm|yarn)\s+dlx\b/u.test(script) ||
    /\bnpm\s+(?:exec|i|install|ci)\b/u.test(script)
  ) {
    add(
      "use pnpm scripts, not npx, bunx, dlx, or npm install (nothing is fetched and run unpinned)",
    );
  }
  if (UNPINNED_INSTALLERS.some(pattern => pattern.test(script))) {
    add(
      "no installer outside the lockfile (pip, go, yarn, cargo, gem, brew, apt, global installs): a tool this job needs is a pinned dependency or a pinned action",
    );
  }
  if (
    /\bpnpm\s+(?:i|install|add)\b/u.test(script) &&
    !/--frozen-lockfile/u.test(script)
  ) {
    add("pnpm install must use --frozen-lockfile");
  }
  if (
    /\bpnpm\s+(?:i|install)\b/u.test(script) &&
    !/--ignore-scripts/u.test(script)
  ) {
    add("pnpm install must use --ignore-scripts");
  }
  if (
    /\bGITHUB_(?:ENV|PATH)\b/u.test(script) ||
    /\btee\b[^\n]*\bGITHUB_(?:OUTPUT|STATE)\b/u.test(script)
  ) {
    add(
      "writing GITHUB_ENV or GITHUB_PATH (or tee into GITHUB_OUTPUT) lets one step steer the next: not allowed",
    );
  }
  if (
    /\bdocker\s+(?:run|pull|create)\b/u.test(script) &&
    !/@sha256:[0-9a-f]{64}/u.test(script)
  ) {
    add("pin a docker image by sha256 digest");
  }
  return messages;
};
