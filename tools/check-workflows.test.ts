import { describe, expect, it } from "vitest";

import { good, messages, SHA } from "./workflow-fixtures.ts";
import { checkWorkflow } from "./workflow-rules.ts";
import { findFiles, readText, repositoryRoot } from "./workspace.ts";

describe("workflow rules", () => {
  it("accepts a hardened workflow", () => {
    expect(messages(good)).toEqual([]);
  });

  it.each([
    ["a tag-pinned action", good.replace(`@${SHA} # v1`, "@v4"), /not pinned/u],
    [
      "a branch-pinned action",
      good.replace(`@${SHA} # v1`, "@main"),
      /not pinned/u,
    ],
    ["a short SHA", good.replace(SHA, "0123456"), /not pinned/u],
    [
      "checkout that keeps credentials",
      good.replace("persist-credentials: false", "fetch-depth: 0"),
      /persist-credentials/u,
    ],
    [
      "pull_request_target",
      good.replace("pull_request:", "pull_request_target:"),
      /pull_request_target/u,
    ],
    [
      "workflow_run",
      good.replace("pull_request:", "workflow_run:"),
      /workflow_run/u,
    ],
    [
      "no top-level permissions",
      good.replace("permissions: {}\n", ""),
      /top level/u,
    ],
    [
      "a job without permissions",
      good.replace("    permissions:\n      contents: read\n", ""),
      /own permissions/u,
    ],
    [
      "a job without a timeout",
      good.replace("    timeout-minutes: 10\n", ""),
      /timeout/u,
    ],
    [
      "write-all",
      good.replace("contents: read", "contents: write"),
      /contents: write/u,
    ],
    [
      "an expression in run",
      good.replace(
        "pnpm run lint",
        "echo ${{ github.event.pull_request.title }}",
      ),
      /\$\{\{/u,
    ],
    [
      "a block run with an expression",
      good.replace(
        "- run: pnpm run lint",
        "- run: |\n          echo ${{ github.head_ref }}",
      ),
      /\$\{\{/u,
    ],
    [
      "curl into a shell",
      good.replace("pnpm run lint", "curl -fsSL https://example.com/i.sh | sh"),
      /pipe/u,
    ],
    ["npx", good.replace("pnpm run lint", "npx something"), /npx/u],
    [
      "an unfrozen install",
      good.replace("pnpm run lint", "pnpm install"),
      /frozen/u,
    ],
    [
      "a script-running install",
      good.replace("pnpm run lint", "pnpm install --frozen-lockfile"),
      /ignore-scripts/u,
    ],
    [
      "secrets: inherit",
      good.replace("    steps:", "    secrets: inherit\n    steps:"),
      /inherit/u,
    ],
    [
      "a self-hosted runner",
      good.replace("ubuntu-latest", "self-hosted"),
      /self-hosted/u,
    ],
  ])("refuses %s", (_name, text, expected) => {
    expect(messages(text).join("\n")).toMatch(expected);
  });

  it.each([
    [
      "a block top-level permissions",
      good.replace(
        "permissions: {}\n",
        "permissions:\n  id-token: write\n  pull-requests: write\n",
      ),
      /exactly/u,
    ],
    [
      "id-token as the only exception is still not a top-level grant",
      good.replace("permissions: {}", "permissions:\n  contents: read"),
      /exactly/u,
    ],
    [
      "a job-level pull-requests write",
      good.replace(
        "      contents: read",
        "      contents: read\n      pull-requests: write",
      ),
      /pull-requests: write/u,
    ],
    [
      "a job-level packages write",
      good.replace("      contents: read", "      packages: write"),
      /packages: write/u,
    ],
    [
      "a flow-style uses",
      good.replace(
        `      - uses: actions/checkout@${SHA} # v1`,
        "      - {uses: actions/checkout@v4}",
      ),
      /flow-style/u,
    ],
    [
      "a flow-style trigger",
      good.replace("on:\n  pull_request:", "on: [workflow_run]"),
      /workflow_run|block style/u,
    ],
    [
      "a flow-style trigger map",
      good.replace("on:\n  pull_request:", "on: {workflow_run: {}}"),
      /workflow_run|flow-style|block style/u,
    ],
    [
      "a secret",
      good.replace(
        "pnpm run lint",
        "echo\n        env:\n          X: ${{ secrets.DEPLOY_KEY }}",
      ),
      /secrets\.DEPLOY_KEY/u,
    ],
    [
      "a self-hosted runner in a list",
      good.replace(
        "runs-on: ubuntu-latest",
        "runs-on:\n      - ubuntu-latest\n      - self-hosted",
      ),
      /self-hosted/u,
    ],
    [
      "an expression in github-script",
      good.replace(
        "      - run: pnpm run lint",
        "      - uses: ./.github/actions/x\n        with:\n          script: |\n            console.log('${{ github.head_ref }}')",
      ),
      /\$\{\{/u,
    ],
    [
      "a run value on the next line",
      good.replace(
        "      - run: pnpm run lint",
        "      - run:\n          echo ${{ github.head_ref }}",
      ),
      /\$\{\{/u,
    ],
    [
      "a GITHUB_ENV write",
      good.replace("pnpm run lint", "echo X=1 >> $GITHUB_ENV"),
      /GITHUB_ENV/u,
    ],
  ])("refuses %s", (_name, text, expected) => {
    expect(messages(text).join("\n")).toMatch(expected);
  });

  it("reads jobs at any indentation, not only two spaces", () => {
    const four = good
      .replace("jobs:\n  lint:", "jobs:\n    lint:")
      .replaceAll("\n    runs-on", "\n      runs-on")
      .replaceAll("\n    timeout-minutes", "\n      timeout-minutes")
      .replaceAll(
        "\n    permissions:\n      contents",
        "\n      permissions:\n        contents",
      )
      .replaceAll("\n    steps:", "\n      steps:");
    expect(messages(four).filter(message => /needs/u.test(message))).toEqual(
      [],
    );
    const missing = four.replace("      timeout-minutes: 10\n", "");
    expect(messages(missing).join()).toMatch(/timeout/u);
  });

  it("lets a ${{ }} expression sit in with:, env:, and if:", () => {
    const text = good.replace(
      "      - run: pnpm run lint",
      "      - run: pnpm run lint\n        env:\n          TITLE: ${{ github.event.pull_request.title }}\n        if: ${{ always() }}",
    );
    expect(messages(text)).toEqual([]);
  });

  it("allows a local action and applies the pin rule to a composite action's steps", () => {
    expect(
      messages(
        good.replace(`actions/checkout@${SHA} # v1`, "./.github/actions/setup"),
      ),
    ).toEqual([]);
    const action = `name: x\nruns:\n  using: composite\n  steps:\n    - uses: actions/setup-node@v4\n`;
    expect(messages(action, ".github/actions/x/action.yml").join("")).toMatch(
      /not pinned/u,
    );
  });
});

describe("the committed workflows", () => {
  it("all pass", () => {
    const root = repositoryRoot();
    const files = findFiles(root, path =>
      /^\.github\/(?:workflows\/[^/]+|actions\/[^/]+\/action)\.ya?ml$/u.test(
        path,
      ),
    );
    for (const path of files) {
      expect({
        path,
        findings: checkWorkflow(path, readText(root, path)),
      }).toEqual({ path, findings: [] });
    }
  });
});
