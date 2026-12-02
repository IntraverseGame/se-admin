import { describe, expect, it } from "vitest";

import { good, messages } from "./workflow-fixtures.ts";

const withWrite = (permission: string): string =>
  good.replace(
    "      contents: read",
    `      contents: read\n      ${permission}: write`,
  );

describe("workflow rules: write permissions", () => {
  it.each(["id-token", "security-events", "contents", "pull-requests"])(
    "refuses %s: write in a workflow with no grant for it",
    permission => {
      expect(messages(withWrite(permission)).join()).toMatch(
        new RegExp(`${permission}: write`, "u"),
      );
    },
  );
  it("allows only the grants listed for that file", () => {
    const noPullRequest = withWrite("security-events").replace(
      "on:\n  pull_request:",
      "on:\n  push:\n    branches: [main]",
    );
    expect(messages(noPullRequest, ".github/workflows/scorecard.yml")).toEqual(
      [],
    );
    expect(
      messages(noPullRequest, ".github/workflows/other.yml").join(),
    ).toMatch(/security-events: write/u);
    expect(
      messages(withWrite("contents"), ".github/workflows/scorecard.yml").join(),
    ).toMatch(/contents: write/u);
  });
  it("refuses a grant on pull_request unless it is marked for pull requests", () => {
    expect(
      messages(withWrite("id-token"), ".github/workflows/scorecard.yml").join(),
    ).toMatch(/runs on pull_request/u);
    expect(
      messages(withWrite("security-events"), ".github/workflows/codeql.yml"),
    ).toEqual([]);
  });
  it("refuses write-all and a quoted or spaced write key", () => {
    expect(
      messages(
        good.replace("      contents: read", "      permissions: write-all"),
      ).join(),
    ).toMatch(/write-all/u);
    expect(
      messages(good.replace("contents: read", "'contents': write")).join(),
    ).toMatch(/quoted key/u);
    expect(
      messages(good.replace("contents: read", "contents : write")).join(),
    ).toMatch(/space before a colon|contents: write/u);
  });
});
