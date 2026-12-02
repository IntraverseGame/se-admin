// The pnpm-workspace.yaml check (ADR-001, specs/security): the file holds only
// the settings below, with the values the supply-chain policy needs. Every other
// key is refused, so a setting nobody listed here (an exclusion, an override, a
// patch, a registry, a hook, a future bypass) cannot be added quietly.

/**
 * The one trust-policy exception, scoped to one exact version (see the comment
 * above `trustPolicyExclude` in pnpm-workspace.yaml). Anything else is an ADR.
 */
const TRUST_EXCLUDE_ALLOWED: ReadonlySet<string> = new Set(["chokidar@4.0.3"]);

/** The only top-level keys the file may hold. */
const KNOWN_SETTINGS: ReadonlySet<string> = new Set([
  "minimumReleaseAge",
  "minimumReleaseAgeStrict",
  "allowBuilds",
  "strictDepBuilds",
  "trustPolicy",
  "trustPolicyExclude",
  "savePrefix",
]);

/** Keys that bypass the gates, named so the message can say why. */
const BYPASS_SETTINGS: ReadonlySet<string> = new Set([
  "minimumReleaseAgeExclude",
  "overrides",
  "patchedDependencies",
  "onlyBuiltDependencies",
  "neverBuiltDependencies",
  "dangerouslyAllowAllBuilds",
  "packageExtensions",
  "peerDependencyRules",
  "updateConfig",
  "ignoreScripts",
  "enablePrePostScripts",
  "unsafePerm",
  "strictSsl",
  "verifyStoreIntegrity",
  "registry",
  "registries",
  "hooks",
  "pnpmfile",
  "globalPnpmfile",
  "configDependencies",
  "trustPolicyIgnoreAfter",
  "blockExoticSubdeps",
  "auditConfig",
  "catalog",
  "catalogs",
  "packages",
]);

/** The top-level keys: each must be plain, known, and written once. */
const checkKeys = (yaml: string): string[] => {
  const problems: string[] = [];
  const seen = new Set<string>();
  let started = false;
  for (const [index, line] of yaml.replaceAll("\r", "").split("\n").entries()) {
    const number = `pnpm-workspace.yaml:${String(index + 1)}`;
    if (line.trim() === "" || /^\s*#/u.test(line) || /^\s/u.test(line)) {
      continue;
    }
    if (/^(?:---|\.\.\.)\s*$/u.test(line)) {
      if (started || line.startsWith("...")) {
        problems.push(
          `${number}: more than one YAML document is not readable here`,
        );
      }
      continue;
    }
    started = true;
    const key = /^([A-Za-z][A-Za-z0-9]*):(?:\s|$)/u.exec(line)?.[1];
    if (key === undefined) {
      problems.push(
        `${number}: write each setting as a plain top-level \`key: value\` (a quoted key, a flow mapping, a list, or an anchor cannot be checked)`,
      );
    } else if (!KNOWN_SETTINGS.has(key)) {
      problems.push(
        `${number}: "${key}" is not allowed (${BYPASS_SETTINGS.has(key) ? "it bypasses the release-age or build gate, or the registry" : "it is not one of the checked settings"}; needs an ADR and an entry here)`,
      );
    } else if (seen.has(key)) {
      problems.push(`${number}: "${key}" is written more than once`);
    } else {
      seen.add(key);
    }
  }
  return problems;
};

/** The supply-chain settings that must stay in pnpm-workspace.yaml. */
export const checkWorkspaceSettings = (yaml: string): string[] => {
  const problems: string[] = [];
  const setting = (key: string): string | undefined =>
    new RegExp(`^${key}:\\s*(.+?)\\s*$`, "mu").exec(yaml)?.[1];
  const age = Number(setting("minimumReleaseAge"));
  if (!Number.isFinite(age) || age < 10080)
    problems.push(
      "pnpm-workspace.yaml: minimumReleaseAge must be at least 10080 (7 days)",
    );
  if (setting("minimumReleaseAgeStrict") !== "true")
    problems.push("pnpm-workspace.yaml: minimumReleaseAgeStrict must be true");
  if (setting("strictDepBuilds") !== "true")
    problems.push("pnpm-workspace.yaml: strictDepBuilds must be true");
  if (setting("trustPolicy") !== "no-downgrade")
    problems.push("pnpm-workspace.yaml: trustPolicy must be no-downgrade");
  if (setting("savePrefix") !== '""')
    problems.push('pnpm-workspace.yaml: savePrefix must be ""');
  if (/^\s+[^\s#][^:]*:\s*true\s*(?:#.*)?$/mu.test(allowBuildsBlock(yaml))) {
    problems.push(
      "pnpm-workspace.yaml: allowBuilds must not enable a lifecycle script (needs an ADR)",
    );
  }
  problems.push(...checkAllowBuilds(yaml), ...checkKeys(yaml));
  if (/^["']?allowBuilds["']?[ \t]*:[ \t]*[^\s#]/mu.test(yaml)) {
    problems.push(
      "pnpm-workspace.yaml: write allowBuilds as a block of entries",
    );
  }
  problems.push(...checkTrustPolicyExclude(yaml));
  return problems;
};

/**
 * Every entry under allowBuilds is `name: false` (or `true`, which is refused
 * above): a value YAML reads as a boolean in another spelling ("true", yes,
 * on,
 *
 * 1. Or as nothing is refused, so an entry cannot enable a script in a form the
 *    check above does not see.
 */
const checkAllowBuilds = (yaml: string): string[] => {
  const problems: string[] = [];
  for (const line of allowBuildsBlock(yaml).split("\n")) {
    if (line.trim() === "" || /^\s*#/u.test(line)) continue;
    if (
      !/^\s+['"]?[A-Za-z0-9@/._-]+['"]?: (?:true|false)\s*(?:#.*)?$/u.test(line)
    ) {
      problems.push(
        `pnpm-workspace.yaml: allowBuilds entry "${line.trim()}" must be \`name: false\` (or \`true\`, which needs an ADR): another spelling of a boolean, or no value, is refused`,
      );
    }
  }
  return problems;
};

const checkTrustPolicyExclude = (yaml: string): string[] => {
  const start = yaml.search(/^trustPolicyExclude:/mu);
  if (start < 0) return [];
  const [head = "", ...rest] = yaml.slice(start).split("\n");
  if (
    head
      .replace(/^trustPolicyExclude:/u, "")
      .replace(/#.*$/u, "")
      .trim() !== ""
  ) {
    return [
      "pnpm-workspace.yaml: write trustPolicyExclude as a block list (one entry per line)",
    ];
  }
  const entries: string[] = [];
  for (const line of rest) {
    if (/^\S/u.test(line)) break;
    const item = /^\s+-\s+(.+?)\s*(?:#.*)?$/u.exec(line)?.[1];
    if (item !== undefined) entries.push(item.replaceAll(/^["']|["']$/gu, ""));
    else if (line.trim() !== "" && !/^\s*#/u.test(line)) {
      return ["pnpm-workspace.yaml: trustPolicyExclude: unreadable entry"];
    }
  }
  return entries
    .filter(entry => !TRUST_EXCLUDE_ALLOWED.has(entry))
    .map(
      entry =>
        `pnpm-workspace.yaml: trustPolicyExclude entry "${entry}" is not the documented exception (needs an ADR)`,
    );
};

const allowBuildsBlock = (yaml: string): string => {
  const start = yaml.search(/^allowBuilds:/mu);
  if (start < 0) return "";
  const rest = yaml.slice(start).split("\n").slice(1);
  const block: string[] = [];
  for (const line of rest) {
    if (/^\S/u.test(line)) break;
    block.push(line);
  }
  return block.join("\n");
};
