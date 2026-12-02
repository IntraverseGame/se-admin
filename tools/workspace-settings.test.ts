import { describe, expect, it } from "vitest";

import { checkWorkspaceSettings } from "./workspace-settings.ts";

const yaml = (allowBuilds: string): string => `minimumReleaseAge: 10080
minimumReleaseAgeStrict: true
allowBuilds:
${allowBuilds}strictDepBuilds: true
trustPolicy: no-downgrade
savePrefix: ""
`;

describe("allowBuilds: only the literal false (or true, refused) is a value", () => {
  it.each([
    "  esbuild: false\n",
    "  '@scope/pkg': false\n",
    "  # c\n  a-b.c: false # why\n",
  ])("accepts %j", block => {
    expect(checkWorkspaceSettings(yaml(block))).toEqual([]);
  });

  it.each([
    ["true", "  esbuild: true\n"],
    ["a quoted true", '  esbuild: "true"\n'],
    ["a single-quoted true", "  esbuild: 'true'\n"],
    ["yes", "  esbuild: yes\n"],
    ["on", "  esbuild: on\n"],
    ["a capital True", "  esbuild: True\n"],
    ["1", "  esbuild: 1\n"],
    ["no value", "  esbuild:\n"],
    ["a null", "  esbuild: ~\n"],
    ["a flow mapping", "  esbuild: {x: true}\n"],
    ["a quoted false", '  esbuild: "false"\n'],
    ["a no", "  esbuild: no\n"],
    ["a value after another entry", "  a: false\n  b: yes\n"],
  ])("refuses %s", (_name, block) => {
    expect(checkWorkspaceSettings(yaml(block))).not.toEqual([]);
  });
});
