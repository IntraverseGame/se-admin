// The dependency allow-list check (ADR-001, ADR-004, specs/security.md): every
// dependency of every package.json is on the list, at an exact version, with no
// lifecycle script, and the workspace keeps its supply-chain settings: the
// release-age gate and the build gate cannot be bypassed by an exclusion, an
// override, a patch, a package extension, a pnpmfile hook, or a repository
// `.npmrc`.

import { checkLockfile } from "./lockfile-policy.ts";
import { checkManifestShape } from "./manifest-policy.ts";
import { checkScriptCommands } from "./script-policy.ts";
import { checkWorkspaceSettings } from "./workspace-settings.ts";

export { checkWorkspaceSettings };

export type Allowlist = {
  readonly runtime: readonly string[];
  readonly dev: readonly string[];
  readonly workspace: readonly string[];
};

export type Manifest = { readonly directory: string; readonly json: unknown };

/** A tracked file read by the package manager: `.npmrc`, `.pnpmfile.*`. */
export type ConfigFile = { readonly path: string; readonly text: string };

const EXACT = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u;
const LIFECYCLE = [
  "preinstall",
  "install",
  "postinstall",
  "prepare",
  "prepublish",
  "prepack",
  "postpack",
] as const;

type Dependencies = Record<string, string>;
type PackageJson = {
  name?: string;
  scripts?: Record<string, string>;
  wireit?: Record<string, { command?: string }>;
  dependencies?: Dependencies;
  devDependencies?: Dependencies;
  peerDependencies?: Dependencies;
  optionalDependencies?: Dependencies;
  bundledDependencies?: unknown;
  pnpm?: unknown;
  overrides?: unknown;
  resolutions?: unknown;
  bundleDependencies?: unknown;
};

const where = (manifest: Manifest): string =>
  manifest.directory === ""
    ? "package.json"
    : `${manifest.directory}/package.json`;

const checkVersion = (
  name: string,
  version: string,
  allowlist: Allowlist,
): string | undefined => {
  if (version.startsWith("workspace:")) {
    return allowlist.workspace.includes(name)
      ? undefined
      : `${name}: workspace package not on the allow-list`;
  }
  return EXACT.test(version)
    ? undefined
    : `${name}: "${version}" is not an exact version`;
};

export const findViolations = (
  manifests: readonly Manifest[],
  allowlist: Allowlist,
  workspaceYaml: string,
  configFiles: readonly ConfigFile[] = [],
  lockfile?: string,
  pinnedCommands?: unknown,
): string[] => {
  const problems: string[] = [];
  const runtime = new Set(allowlist.runtime);
  const dev = new Set([...allowlist.dev, ...allowlist.runtime]);
  for (const manifest of manifests) {
    const json = manifest.json as PackageJson;
    const prefix = where(manifest);
    for (const [name, version] of Object.entries(json.dependencies ?? {})) {
      if (!runtime.has(name) && !allowlist.workspace.includes(name)) {
        problems.push(
          `${prefix}: dependency "${name}" is not on the runtime allow-list`,
        );
      }
      const bad = checkVersion(name, version, allowlist);
      if (bad !== undefined) problems.push(`${prefix}: ${bad}`);
    }
    for (const [name, version] of Object.entries(json.devDependencies ?? {})) {
      if (!dev.has(name) && !allowlist.workspace.includes(name)) {
        problems.push(
          `${prefix}: devDependency "${name}" is not on the development allow-list`,
        );
      }
      const bad = checkVersion(name, version, allowlist);
      if (bad !== undefined) problems.push(`${prefix}: ${bad}`);
    }
    for (const field of ["peerDependencies", "optionalDependencies"] as const) {
      if (Object.keys(json[field] ?? {}).length > 0) {
        problems.push(
          `${prefix}: ${field} are not allowed (decide it in an ADR first)`,
        );
      }
    }
    if (json.bundledDependencies !== undefined)
      problems.push(`${prefix}: bundledDependencies are not allowed`);
    for (const field of [
      "bundleDependencies",
      "overrides",
      "resolutions",
      "pnpm",
    ] as const) {
      if (json[field] !== undefined) {
        problems.push(
          `${prefix}: "${field}" is not allowed (pnpm settings live in pnpm-workspace.yaml, and only the checked ones)`,
        );
      }
    }
    problems.push(
      ...checkScriptCommands(
        prefix,
        json,
        // Only the root package.json has pins: a script in any other is unpinned.
        manifest.directory === "" || pinnedCommands === undefined
          ? pinnedCommands
          : {},
      ),
      ...checkManifestShape(
        prefix,
        json as Record<string, unknown>,
        manifest.directory === "" && pinnedCommands !== undefined,
      ),
    );
    for (const script of LIFECYCLE) {
      if (json.scripts?.[script] !== undefined) {
        problems.push(`${prefix}: lifecycle script "${script}" is not allowed`);
      }
    }
  }
  problems.push(...checkWorkspaceSettings(workspaceYaml));
  for (const file of configFiles) problems.push(...checkConfigFile(file));
  if (lockfile !== undefined) {
    const root = manifests.find(manifest => manifest.directory === "");
    const json = root?.json as PackageJson | undefined;
    problems.push(
      ...checkLockfile(
        lockfile,
        json === undefined
          ? undefined
          : {
              dependencies: json.dependencies,
              devDependencies: json.devDependencies,
            },
      ),
    );
  }
  return problems;
};

/** A tracked `.npmrc` or pnpmfile can repoint the registry or run code. */
export const checkConfigFile = (file: ConfigFile): string[] => {
  const name = file.path.split("/").pop() ?? file.path;
  if (/^\.pnpmfile\.(?:c|m)?js$/u.test(name)) {
    return [
      `${file.path}: a pnpmfile runs code during install and is not allowed (needs an ADR)`,
    ];
  }
  if (name !== ".npmrc") return [];
  const problems: string[] = [];
  for (const line of file.text.split("\n")) {
    const entry = line.replace(/[;#].*$/u, "").trim();
    if (entry === "") continue;
    problems.push(
      `${file.path}: the setting "${entry.split("=")[0]?.trim() ?? ""}" is not allowed (settings live in pnpm-workspace.yaml; an .npmrc can repoint the registry or enable scripts)`,
    );
  }
  return problems;
};
