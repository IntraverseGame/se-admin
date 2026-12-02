import { describe, expect, it } from "vitest";

import { found, good, messages, SHA } from "./workflow-fixtures.ts";

describe("workflow policy: a value on the next line cannot hide", () => {
  it.each([
    [
      "uses with its value on the next line",
      good.replace(
        `- uses: actions/checkout@${SHA} # v1`,
        "- uses:\n          evil/action@v1",
      ),
      /"uses:" has no value on its line/u,
    ],
    [
      "uses with an unpinned value after a blank line",
      good.replace(
        `- uses: actions/checkout@${SHA} # v1`,
        "- uses:\n\n          evil/action@v1",
      ),
      /"uses:" has no value on its line/u,
    ],
    [
      "runs-on on the next line",
      good.replace("runs-on: ubuntu-latest", "runs-on:\n      ubuntu-latest"),
      /no value on its line|runs-on must be/u,
    ],
    [
      "a timeout on the next line",
      good.replace("timeout-minutes: 10", "timeout-minutes:\n      10"),
      /"timeout-minutes:" has no value/u,
    ],
    [
      "an if condition on the next line",
      good.replace(
        "      - run:",
        "      - if:\n          secrets.X\n        run:",
      ),
      /"if:" has no value/u,
    ],
    [
      "a permission with a double-quoted write",
      good.replace("contents: read", 'contents: "write"'),
      /contents: write/u,
    ],
    [
      "a permission with a single-quoted write",
      good.replace("contents: read", "contents: 'write'"),
      /contents: write/u,
    ],
    [
      "a permission with write on the next line",
      good.replace("contents: read", "contents:\n        write"),
      /permission "contents" needs its value on the same line/u,
    ],
    [
      "a permission that is neither read, write, nor none",
      good.replace("contents: read", "contents: admin"),
      /must be read, write, or none/u,
    ],
    [
      "a permissions shorthand",
      good.replace(
        "    permissions:\n      contents: read\n",
        "    permissions: read-all\n",
      ),
      /never a shorthand/u,
    ],
    [
      "a dash alone",
      good.replace("      - run:", "      -\n        run:"),
      /dash alone/u,
    ],
  ])("refuses %s", (_name, text, pattern) => {
    expect(found(text)).toMatch(pattern);
  });

  it("accepts a long env value wrapped onto the next line, as a formatter writes it", () => {
    const wrapped = good.replace(
      "      - run: pnpm run lint\n",
      "      - run: pnpm run lint\n        env:\n          BASE_SHA:\n            ${{ github.event.pull_request.base.sha || github.event.before }}\n",
    );
    expect(messages(wrapped)).toEqual([]);
  });

  it("refuses a mapping where an env value should be", () => {
    const text = good.replace(
      "      - run: pnpm run lint\n",
      "      - run: pnpm run lint\n        env:\n          X:\n            uses: evil/action@v1\n",
    );
    expect(found(text)).toMatch(/"X:" has no value/u);
  });
});

describe("workflow policy: events", () => {
  it.each([
    "issue_comment",
    "repository_dispatch",
    "release",
    "pull_request_review_comment",
    "pull_request_review",
    "pull_request_target",
    "workflow_run",
    "workflow_call",
    "check_run",
    "discussion_comment",
    "issues",
    "fork",
    "watch",
    "status",
    "deployment",
    "create",
  ])("refuses %s", event => {
    expect(found(good.replace("  pull_request:", `  ${event}:`))).toMatch(
      new RegExp(`${event}`, "u"),
    );
  });

  it("refuses a workflow file that is not registered", () => {
    expect(found(good, ".github/workflows/new.yml")).toMatch(
      /not registered in TRIGGER_GRANTS/u,
    );
  });

  it("refuses an event another file may use but this one may not", () => {
    expect(
      found(
        good.replace("  pull_request:", "  schedule:\n    - cron: '1 1 * * 1'"),
        ".github/workflows/dependency-review.yml",
      ),
    ).toMatch(/event "schedule" is not allowed for/u);
  });

  it.each([
    ["push with no branches", "on:\n  push:\n"],
    ["push on every branch", "on:\n  push:\n    branches: ['**']\n"],
    [
      "push on main and another branch",
      "on:\n  push:\n    branches: [main, dev]\n",
    ],
    ["push on tags", "on:\n  push:\n    tags: ['v*']\n"],
    [
      "push on main and tags",
      "on:\n  push:\n    branches: [main]\n    tags: ['v*']\n",
    ],
    [
      "push on main with branches-ignore",
      "on:\n  push:\n    branches: [main]\n    branches-ignore: [x]\n",
    ],
  ])("refuses %s", (_name, on) => {
    expect(found(good.replace("on:\n  pull_request:\n", on))).toMatch(
      /`push` must be limited to `branches: \[main\]`/u,
    );
  });

  it.each([
    "on:\n  push:\n    branches: [main]\n",
    "on:\n  push:\n    branches:\n      - main\n",
  ])("accepts push limited to main (%#)", on => {
    expect(messages(good.replace("on:\n  pull_request:\n", on))).toEqual([]);
  });
});

const withOn = (on: string): string =>
  good.replace("on:\n  pull_request:\n", on);

describe("workflow policy: every spelling of `on:` is read", () => {
  it.each([
    "issue_comment",
    "workflow_call",
    "issues",
    "repository_dispatch",
    "release",
    "workflow_run",
    "pull_request_target",
  ])("refuses %s written as a block list", event => {
    expect(found(withOn(`on:\n  - ${event}\n`))).toMatch(
      new RegExp(`${event}`, "u"),
    );
  });

  it.each([
    ["an indented block list", "on:\n  - pull_request\n  - issues\n"],
    ["a block list at the key's own indent", "on:\n- pull_request\n- issues\n"],
    ["a quoted list item", "on:\n  - pull_request\n  - 'issues'\n"],
    ["a flow list", "on: [pull_request, issues]\n"],
    ["a flow list of one", "on: [issues]\n"],
    ["a scalar", "on: issues\n"],
    ["a mapping", "on:\n  pull_request:\n  issues:\n"],
  ])("refuses an unlisted event in %s", (_name, on) => {
    expect(found(withOn(on))).toMatch(/event "issues" is not allowed for/u);
  });

  it.each([
    ["an indented block list", "on:\n  - pull_request\n"],
    ["a block list at the key's own indent", "on:\n- pull_request\n"],
  ])("accepts a listed event in %s", (_name, on) => {
    expect(messages(withOn(on))).toEqual([]);
  });

  it("refuses push in a list, which cannot carry the branch limit", () => {
    expect(found(withOn("on:\n  - push\n"))).toMatch(
      /`push` must be limited to `branches: \[main\]`/u,
    );
    expect(found(withOn("on: [push]\n"))).toMatch(
      /`push` must be limited to `branches: \[main\]`/u,
    );
  });
});

describe("workflow policy: runners", () => {
  it.each([
    ["an expression", "runs-on: ${{ vars.RUNNER }}"],
    ["self-hosted", "runs-on: self-hosted"],
    ["a flow list", "runs-on: [ubuntu-latest, self-hosted]"],
    ["a group", "runs-on:\n      group: big-runners"],
    ["a custom label", "runs-on: my-runner"],
    ["an empty value", "runs-on:"],
  ])("refuses %s", (_name, runsOn) => {
    expect(found(good.replace("runs-on: ubuntu-latest", runsOn))).toMatch(
      /runs-on|self-hosted|no value on its line/u,
    );
  });

  it.each([
    "ubuntu-evil",
    "ubuntu-latest-evil",
    "ubuntu-24.04-arm",
    "ubuntu-20.04",
    "macos-15",
    "windows-2025",
    "Ubuntu-latest",
  ])("refuses the label %s: only the listed images are accepted", label => {
    expect(
      found(good.replace("runs-on: ubuntu-latest", `runs-on: ${label}`)),
    ).toMatch(/runs-on must be one of/u);
  });

  it.each(["ubuntu-latest", "ubuntu-24.04", "ubuntu-22.04"])(
    "accepts %s",
    label => {
      expect(
        messages(good.replace("runs-on: ubuntu-latest", `runs-on: ${label}`)),
      ).toEqual([]);
    },
  );
});
