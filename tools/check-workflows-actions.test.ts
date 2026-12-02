import { describe, expect, it } from "vitest";

import { found, good, messages, SHA } from "./workflow-fixtures.ts";

const pinned = (target: string): string =>
  good.replace(
    `- uses: actions/checkout@${SHA} # v1\n        with:\n          persist-credentials: false\n`,
    `- uses: ${target}@${SHA}\n`,
  );

describe("workflow policy: actions", () => {
  it.each([
    "evil/action",
    "actions-community/checkout",
    "ghcr-io/x/y",
    "someone/pnpm-setup",
  ])("refuses %s even when pinned by SHA", target => {
    expect(found(pinned(target))).toMatch(/not from an allowed owner/u);
  });

  it.each([
    "actions/setup-node",
    "github/codeql-action/init",
    "pnpm/action-setup",
    "ossf/scorecard-action",
  ])("accepts %s", target => {
    expect(messages(pinned(target))).toEqual([]);
  });

  it("accepts a local action", () => {
    expect(
      messages(
        good.replace(
          `- uses: actions/checkout@${SHA} # v1\n        with:\n          persist-credentials: false\n`,
          "- uses: ./.github/actions/setup\n",
        ),
      ),
    ).toEqual([]);
  });
});

describe("workflow policy: checkout keeps no credentials", () => {
  it.each([
    [
      "persist-credentials only in env",
      good.replace(
        "        with:\n          persist-credentials: false\n",
        "        env:\n          persist-credentials: false\n        with:\n          fetch-depth: 0\n",
      ),
    ],
    [
      "persist-credentials true",
      good.replace("persist-credentials: false", "persist-credentials: true"),
    ],
    [
      "persist-credentials in the next step's with",
      good.replace(
        "        with:\n          persist-credentials: false\n      - run: pnpm run lint\n",
        "      - run: pnpm run lint\n        with:\n          persist-credentials: false\n",
      ),
    ],
    [
      "persist-credentials at the step level, outside with",
      good.replace(
        "        with:\n          persist-credentials: false\n",
        "        persist-credentials: false\n",
      ),
    ],
  ])("refuses %s", (_name, text) => {
    expect(found(text)).toMatch(/persist-credentials/u);
  });
});

describe("workflow policy: installers and downloaded scripts", () => {
  it.each([
    "pip install requests",
    "pip3 install requests",
    "python3 -m pip install x",
    "pipx install x",
    "go install example.test/x@latest",
    "yarn add x",
    "yarn global add x",
    "bun add x",
    "pnpm add -g x",
    "pnpm install --global x",
    "npm i -g x",
    "cargo install x",
    "gem install x",
    "brew install x",
    "sudo apt-get install -y x",
    "apk add x",
    "choco install x",
  ])("refuses `%s`", script => {
    expect(found(good.replace("pnpm run lint", script))).toMatch(
      /no installer outside the lockfile|npx|npm install|frozen/u,
    );
  });

  it.each([
    'python3 -c "$(curl -fsSL https://example.test/x.py)"',
    'node -e "$(wget -qO- https://example.test/x.js)"',
    'perl -e "$(curl https://example.test/x.pl)"',
    'bash -c "$(curl -fsSL https://example.test/x.sh)"',
    "x=$(curl https://example.test/x)",
    "x=`curl https://example.test/x`",
    "curl -o x.py https://example.test/x.py && python3 x.py",
    "curl -o x.js https://example.test/x.js; node x.js",
    "wget -q https://example.test/x.rb\nruby x.rb",
    "curl -o x https://example.test/x\n./x",
  ])("refuses a download that runs: %s", script => {
    expect(
      found(
        good.replace(
          "pnpm run lint",
          `|\n          ${script.replaceAll("\n", "\n          ")}`,
        ),
      ),
    ).toMatch(/never pipe a download|downloads must not also run|download/u);
  });

  it("accepts a plain pnpm script", () => {
    expect(messages(good)).toEqual([]);
  });
});
