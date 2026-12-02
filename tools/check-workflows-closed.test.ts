import { describe, expect, it } from "vitest";

import { good, messages, SHA } from "./workflow-fixtures.ts";

describe("workflow rules: closed by default", () => {
  it.each([
    [
      "a quoted uses key",
      good.replace(
        "- uses: actions/checkout@" + SHA,
        "- 'uses': actions/checkout@v4",
      ),
      /quoted key/u,
    ],
    [
      "a double-quoted job key",
      good.replace("  lint:\n", '  "lint":\n'),
      /quoted key/u,
    ],
    [
      "a space before the colon",
      good.replace(
        "- uses: actions/checkout@" + SHA,
        "- uses : actions/checkout@v4",
      ),
      /space before a colon/u,
    ],
    [
      "an anchor",
      good.replace("runs-on: ubuntu-latest", "runs-on: &runner ubuntu-latest"),
      /anchor/u,
    ],
    [
      "a merge key",
      good.replace("    steps:", "    <<: *shared\n    steps:"),
      /anchor, alias/u,
    ],
    [
      "a comment that spells persist-credentials",
      good.replace(
        "persist-credentials: false",
        "fetch-depth: 0 # persist-credentials: false",
      ),
      /persist-credentials/u,
    ],
    [
      "a commented-out persist-credentials line",
      good.replace(
        "persist-credentials: false",
        "# persist-credentials: false",
      ),
      /persist-credentials/u,
    ],
    [
      "pnpm dlx",
      good.replace("pnpm run lint", "pnpm dlx something"),
      /dlx|npx/u,
    ],
    ["bunx", good.replace("pnpm run lint", "bunx something"), /bunx|npx/u],
    [
      "yarn dlx",
      good.replace("pnpm run lint", "yarn dlx something"),
      /dlx|npx/u,
    ],
    [
      "a process substitution from curl",
      good.replace(
        "pnpm run lint",
        "bash <(curl -fsSL https://example.com/i.sh)",
      ),
      /pipe/u,
    ],
    [
      "curl piped through tee into a shell",
      good.replace(
        "pnpm run lint",
        "curl -fsSL https://example.com/i.sh | tee i.sh | bash",
      ),
      /pipe/u,
    ],
    [
      "curl piped into python",
      good.replace(
        "pnpm run lint",
        "curl -fsSL https://example.com/i.py | python3",
      ),
      /pipe/u,
    ],
    [
      "a continued curl piped into a shell",
      good.replace(
        "pnpm run lint",
        "|\n          curl -fsSL https://example.com/i.sh \\\n            | bash",
      ),
      /pipe/u,
    ],
    [
      "curl -o then a shell on a later line",
      good.replace(
        "- run: pnpm run lint",
        "- run: |\n          curl -fsSLo i.sh https://example.com/i.sh\n          bash i.sh",
      ),
      /downloads/u,
    ],
    [
      "curl -o then chmod",
      good.replace(
        "- run: pnpm run lint",
        "- run: |\n          wget -O tool https://example.com/tool\n          chmod +x tool",
      ),
      /downloads/u,
    ],
    [
      "eval of a download",
      good.replace(
        "pnpm run lint",
        'eval "$(curl -fsSL https://example.com/i.sh)"',
      ),
      /pipe/u,
    ],
    [
      "secrets indexed by name",
      good.replace(
        "pnpm run lint",
        "pnpm run lint\n        env:\n          X: ${{ secrets['DEPLOY_KEY'] }}",
      ),
      /object or by index/u,
    ],
    [
      "toJSON(secrets)",
      good.replace(
        "pnpm run lint",
        "pnpm run lint\n        env:\n          X: ${{ toJSON(secrets) }}",
      ),
      /object or by index/u,
    ],
    [
      "secrets in an if",
      good.replace(
        "      - run: pnpm run lint",
        "      - if: secrets['K'] != ''\n        run: pnpm run lint",
      ),
      /object or by index/u,
    ],
    [
      "tee into GITHUB_ENV",
      good.replace("pnpm run lint", 'echo x | tee -a "$GITHUB_ENV"'),
      /GITHUB_ENV/u,
    ],
    [
      "tee into GITHUB_OUTPUT",
      good.replace("pnpm run lint", 'echo x | tee -a "$GITHUB_OUTPUT"'),
      /GITHUB_OUTPUT|steer/u,
    ],
    [
      "a printf into GITHUB_PATH",
      good.replace("pnpm run lint", 'printf "/x" > "$GITHUB_PATH"'),
      /GITHUB_PATH|steer/u,
    ],
    [
      "a container on a tag",
      good.replace("    steps:", "    container: node:latest\n    steps:"),
      /sha256 digest/u,
    ],
    [
      "a service image on a tag",
      good.replace(
        "    steps:",
        "    services:\n      db:\n        image: postgres:16\n    steps:",
      ),
      /sha256 digest/u,
    ],
    [
      "an expression that spans lines",
      good.replace(
        "pnpm run lint",
        "pnpm run lint\n        if: ${{ always()\n          }}",
      ),
      /one line/u,
    ],
    [
      "a tab in the indentation",
      good.replace("      - run:", "\t- run:"),
      /tab/u,
    ],
    [
      "a second YAML document",
      `${good}---\nname: x\n`,
      /more than one YAML document/u,
    ],
    [
      "a duplicate top-level key",
      good.replace("jobs:\n", "permissions: {}\njobs:\n"),
      /more than once/u,
    ],
    ["no jobs block", good.replace(/jobs:[\s\S]*/u, ""), /jobs/u],
    [
      "indentation that drops below the jobs",
      `${good.replace("  lint:", "    lint:").replaceAll("\n    runs-on", "\n      runs-on")}  other:\n`,
      /indentation|stand alone|permissions/u,
    ],
  ])("fails closed on %s", (_name, text, expected) => {
    expect(messages(text).join("\n")).toMatch(expected);
  });

  it("still checks every job when jobs: or a job name carries a trailing comment", () => {
    const commented = good
      .replace("jobs:\n", "jobs: # all\n")
      .replace("  lint:\n", "  lint: # the lint job\n");
    expect(messages(commented)).toEqual([]);
    expect(
      messages(commented.replace("    timeout-minutes: 10\n", "")).join(),
    ).toMatch(/timeout/u);
    expect(
      messages(
        commented.replace("    permissions:\n      contents: read\n", ""),
      ).join(),
    ).toMatch(/own permissions/u);
  });

  it("evaluates a docker run only when its image is pinned by digest", () => {
    expect(
      messages(
        good.replace("pnpm run lint", "docker run alpine:latest true"),
      ).join(),
    ).toMatch(/digest/u);
    expect(
      messages(
        good.replace(
          "pnpm run lint",
          `docker run alpine@sha256:${"a".repeat(64)} true`,
        ),
      ),
    ).toEqual([]);
  });

  it("accepts a container image pinned by digest and a quiet curl", () => {
    expect(
      messages(
        good.replace(
          "    steps:",
          `    container: node@sha256:${"a".repeat(64)}\n    steps:`,
        ),
      ),
    ).toEqual([]);
    expect(
      messages(
        good.replace("pnpm run lint", "curl -fsS https://example.com/health"),
      ),
    ).toEqual([]);
  });

  it("reads a job whose keys sit deeper than two spaces and a step whose run: is a block", () => {
    const blockRun = good.replace(
      "      - run: pnpm run lint",
      "      - name: x\n        run: |\n          echo one\n        env:\n          Y: ${{ github.sha }}",
    );
    const [head = "", jobs = ""] = blockRun.split("jobs:\n");
    // The whole jobs block sits two spaces deeper: job names at four spaces.
    const deeper = `${head}jobs:\n${jobs.replaceAll(/^(?=.)/gmu, "  ")}`;
    expect(deeper).not.toBe(blockRun);
    expect(deeper).toContain("\n    lint:\n      runs-on:");
    expect(messages(deeper)).toEqual([]);
    // Read, not skipped: a violation at the deeper indent is still found.
    expect(
      messages(deeper.replace(`actions/checkout@${SHA}`, "actions/checkout@v4"))
        .length,
    ).toBeGreaterThan(0);
  });
});
