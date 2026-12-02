// A hardened workflow and a helper, shared by the workflow-rule tests.

import { checkWorkflow } from "./workflow-rules.ts";

export const SHA = "0123456789abcdef0123456789abcdef01234567";
export const good = `name: CI
on:
  pull_request:
permissions: {}
jobs:
  lint:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@${SHA} # v1
        with:
          persist-credentials: false
      - run: pnpm run lint
`;
export const messages = (
  text: string,
  path = ".github/workflows/ci.yml",
): string[] => checkWorkflow(path, text).map(finding => finding.message);

/** The findings for a workflow, as one string to match against. */
export const found = (text: string, path?: string): string =>
  messages(text, path).join("\n");
