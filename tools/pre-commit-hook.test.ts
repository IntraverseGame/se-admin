import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  cleanEnvironment,
  repositoryRoot,
  run,
  temporaryDirectory,
  writeText,
} from "./hook-support.ts";

// The pre-commit hook (.githooks/pre-commit): it scans what is staged for
// secrets and other content that never belongs in this public repository, and
// reads it from the index. Each case runs the real hook inside a real
// temporary git repository, as `git commit` does.

const hook = join(repositoryRoot(), ".githooks/pre-commit");
const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

const repository = (): { directory: string; env: NodeJS.ProcessEnv } => {
  const directory = temporaryDirectory("se-admin-pre-commit-");
  directories.push(directory);
  const env = cleanEnvironment(directory);
  run("git", ["init", "-q", "-b", "main"], { cwd: directory, env });
  return { directory, env };
};

const stage = (
  directory: string,
  env: NodeJS.ProcessEnv,
  files: Record<string, string>,
): void => {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeText(join(directory, path), content);
    run("git", ["add", "--", path], { cwd: directory, env });
  }
};

const runHook = (
  directory: string,
  env: NodeJS.ProcessEnv,
): { status: number | null; stderr: string; stdout: string } =>
  run(hook, [], { cwd: directory, env });

// Built from pieces: this file holds no secret-shaped literal.
const token = `${"gh" + "p_"}${"a".repeat(36)}`;

describe("pre-commit hook", () => {
  it("passes ordinary staged files", () => {
    const { directory, env } = repository();
    stage(directory, env, {
      "src/a.ts": "export const a = 1;\n",
      "README.md": "# x\n",
    });
    const result = runHook(directory, env);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("2 files ok");
  });

  it("refuses a staged secret and names the rule, the file, and the line, never the value", () => {
    const { directory, env } = repository();
    stage(directory, env, {
      "src/a.ts": `const a = 1;\nconst t = "${token}";\n`,
    });
    const result = runHook(directory, env);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("src/a.ts:2: github-token");
    expect(result.stderr).not.toContain(token);
  });

  it("refuses an env file, a key file, and a capture", () => {
    for (const path of [".env", "certs/server.pem", "debug/x.har"]) {
      const { directory, env } = repository();
      stage(directory, env, { [path]: "x\n" });
      expect(runHook(directory, env).status).toBe(1);
    }
  });

  it("allows .env.example", () => {
    const { directory, env } = repository();
    stage(directory, env, { ".env.example": "VITE_THING=\n" });
    expect(runHook(directory, env).status).toBe(0);
  });

  it("reads the index, so a secret removed from the working tree but still staged is refused", () => {
    const { directory, env } = repository();
    stage(directory, env, { "a.txt": `${token}\n` });
    writeText(join(directory, "a.txt"), "clean\n");
    expect(runHook(directory, env).status).toBe(1);
  });

  it("does not scan an unstaged file", () => {
    const { directory, env } = repository();
    stage(directory, env, { "a.txt": "clean\n" });
    writeText(join(directory, "b.txt"), `${token}\n`);
    expect(runHook(directory, env).status).toBe(0);
  });

  it("passes when nothing is staged", () => {
    const { directory, env } = repository();
    expect(runHook(directory, env).status).toBe(0);
  });

  it("runs inside a real git commit and stops it", () => {
    const { directory, env } = repository();
    run(
      "git",
      ["config", "core.hooksPath", join(repositoryRoot(), ".githooks")],
      { cwd: directory, env },
    );
    stage(directory, env, { "a.txt": `${token}\n` });
    const result = run("git", ["commit", "-q", "-m", "feat: x"], {
      cwd: directory,
      env,
    });
    expect(result.status).not.toBe(0);
    expect(
      run("git", ["rev-parse", "--verify", "HEAD"], { cwd: directory, env })
        .status,
    ).not.toBe(0);
  });
});
