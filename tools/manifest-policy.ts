// What package.json may say besides dependencies and scripts. The dependency
// check already refuses pnpm settings, overrides and lifecycle scripts, and
// tools/script-pins.ts pins every command. Left open were the fields that
// change what runs or what is installed without being a command: a wireit
// task's `env` (handed to the command, so `NODE_OPTIONS` there loads code),
// `service`, and the top-level keys that steer the toolchain (`devEngines`
// can make pnpm download a runtime, `packageManager` picks the pnpm that runs
// everything, `volta` and `config` set the toolchain, `exports` and `imports`
// rewrite module resolution, `publishConfig` repoints a publish). So the
// top-level keys are a closed list, and the values that steer the toolchain
// are pinned. Moving one is a reviewed edit of this file, with the reason.
//
// Not pinned, on purpose: a wireit task's `files`, `output`, `clean` and
// `packageLocks` only decide when wireit may skip a task from its cache, and CI
// starts from a clean cache (the `clean:cache` script, and a fresh checkout).

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The top-level keys a package.json may hold (everything else is a finding). */
export const ALLOWED_TOP_LEVEL: ReadonlySet<string> = new Set([
  "name",
  "version",
  "private",
  "type",
  "description",
  "scripts",
  "wireit",
  "dependencies",
  "devDependencies",
  "engines",
  "packageManager",
]);

/**
 * Keys other checks already refuse with their own message; the closed list does
 * not repeat them. The explicit list also keeps the reason next to the name.
 */
const REPORTED_ELSEWHERE: ReadonlySet<string> = new Set([
  "peerDependencies",
  "optionalDependencies",
  "bundledDependencies",
  "bundleDependencies",
  "overrides",
  "resolutions",
  "pnpm",
]);

/** Why the keys that steer the toolchain are refused, for a clear message. */
const WHY: Readonly<Record<string, string>> = {
  devEngines:
    "devEngines can make the package manager download and run a runtime (onFail: download)",
  volta: "volta pins and fetches a toolchain outside the pinned one",
  config: "config sets package manager and tool behavior",
  imports: "imports rewrites module resolution",
  exports: "exports rewrites module resolution for importers",
  bin: "bin installs an executable",
  publishConfig: "publishConfig repoints a publish",
  main: "main and the other entry fields steer resolution",
  module: "main and the other entry fields steer resolution",
  types: "main and the other entry fields steer resolution",
  files: "this package is never published",
  workspaces: "the repository is a single package (ADR-010)",
  browserslist: "browser targets are set in the build configuration",
  sideEffects: "side-effect flags change what a bundler drops",
};

/** The values that steer the toolchain, pinned exactly (root package.json). */
export const PINNED_VALUES: Readonly<Record<string, unknown>> = {
  private: true,
  type: "module",
  engines: { node: ">=24.20.0" },
  packageManager:
    "pnpm@12.10.1+sha512.ba40a37eb1a370d60fea8c4cf1d364c13bcccef518e98ad2bcee954f539d38da37458e58261a3fa55e06523450ea0ffff9f497b135be41f2c15c1642bacace6c",
};

/**
 * The keys a wireit task may hold. `service` and `watch`-style keys are not on
 * it.
 */
export const WIREIT_TASK_KEYS: ReadonlySet<string> = new Set([
  "command",
  "dependencies",
  "files",
  "output",
  "packageLocks",
  "clean",
  "env",
]);

/**
 * The `env` a wireit task may set, by task. wireit hands it to the command, so
 * an `env` is a way to load code or repoint a tool without touching the pinned
 * command text. `NODE_ENV` is read from the caller's environment for `build`.
 */
export const PINNED_ENV: Readonly<Record<string, unknown>> = {
  build: { NODE_ENV: { external: true } },
};

const checkTask = (
  prefix: string,
  name: string,
  task: unknown,
  strictEnv: boolean,
): string[] => {
  const problems: string[] = [];
  if (!isRecord(task))
    return [`${prefix}: wireit task "${name}" is not an object`];
  for (const key of Object.keys(task)) {
    if (!WIREIT_TASK_KEYS.has(key)) {
      problems.push(
        `${prefix}: wireit task "${name}" sets "${key}", which is not a field this repository uses ("service" keeps a process running after the gate, and the other fields change how a task runs)`,
      );
    }
  }
  if ("env" in task) {
    const pinned = PINNED_ENV[name];
    if (
      pinned === undefined ||
      JSON.stringify(task["env"]) !== JSON.stringify(pinned)
    ) {
      problems.push(
        `${prefix}: wireit task "${name}" sets an env that is not the pinned one (${JSON.stringify(pinned ?? "none")}): an env value reaches the command (NODE_OPTIONS loads code) and is a reviewed edit of tools/manifest-policy.ts`,
      );
    }
  } else if (strictEnv && PINNED_ENV[name] !== undefined) {
    problems.push(
      `${prefix}: wireit task "${name}" lost its pinned env ${JSON.stringify(PINNED_ENV[name])}`,
    );
  }
  return problems;
};

/**
 * The findings for one package.json beyond dependencies and commands. `root` is
 * the root manifest, whose toolchain values are pinned exactly; any manifest
 * gets the closed key list and the wireit field checks.
 */
export const checkManifestShape = (
  prefix: string,
  json: Json,
  root: boolean,
): string[] => {
  const problems: string[] = [];
  for (const key of Object.keys(json)) {
    if (ALLOWED_TOP_LEVEL.has(key) || REPORTED_ELSEWHERE.has(key)) continue;
    problems.push(
      `${prefix}: "${key}" is not a key this package.json may hold${WHY[key] === undefined ? "" : ` (${WHY[key]})`}; the keys are a closed list in tools/manifest-policy.ts`,
    );
  }
  const wireit = json["wireit"];
  if (wireit !== undefined && !isRecord(wireit)) {
    problems.push(`${prefix}: "wireit" is not an object`);
  } else if (isRecord(wireit)) {
    for (const [name, task] of Object.entries(wireit)) {
      problems.push(...checkTask(prefix, name, task, root));
    }
  }
  if (root) {
    for (const [key, expected] of Object.entries(PINNED_VALUES)) {
      if (JSON.stringify(json[key]) !== JSON.stringify(expected)) {
        problems.push(
          `${prefix}: "${key}" must be ${JSON.stringify(expected)} (it steers the toolchain; changing it is a reviewed edit of tools/manifest-policy.ts)`,
        );
      }
    }
  }
  return problems;
};
