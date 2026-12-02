import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ALLOWED_MESSAGES, REFUSED_LINES } from "./commit-message-cases.ts";
import {
  TOOLS,
  TRAILERS,
  VERBS,
  hasAttribution,
  identityAttribution,
  normalized,
} from "./commit-messages.ts";
import { repositoryRoot } from "./workspace.ts";

describe("hasAttribution", () => {
  it.each(REFUSED_LINES)("refuses %s", line => {
    expect(hasAttribution(`feat: x\n\nBody.\n\n${line}\n`)).toBe(true);
    expect(hasAttribution(`${line}\n`)).toBe(true);
  });

  it.each(ALLOWED_MESSAGES)("allows %j", message => {
    expect(hasAttribution(message)).toBe(false);
  });

  it("sees through invisible characters and compatibility forms", () => {
    const invisible = String.fromCodePoint(0x200b);
    const softHyphen = String.fromCodePoint(0xad);
    const fullWidthC = String.fromCodePoint(0xff23);
    const zeroWidth = `Co-Authored-By: Cla${invisible}ude <x@example.com>`;
    expect(hasAttribution(zeroWidth)).toBe(true);
    const fullWidth = `Generated with ${fullWidthC}laude Code`;
    expect(normalized(fullWidth)).toBe(
      ["Generated with", "Claude Code"].join(" "),
    );
    expect(hasAttribution(fullWidth)).toBe(true);
    expect(hasAttribution(`Written ${softHyphen}by Claude`)).toBe(true);
  });

  it("matches the word lists of the commit-msg hook", () => {
    const hook = readFileSync(
      join(repositoryRoot(), ".githooks/commit-msg"),
      "utf8",
    );
    const list = (name: string): string | undefined =>
      new RegExp(`^${name}='([^']+)'$`, "mu").exec(hook)?.[1];
    expect(list("tools")).toBe(TOOLS);
    expect(list("verbs")).toBe(VERBS);
    expect(list("trailers")).toBe(TRAILERS);
  });
});

const object = (author: string, committer = "Ada <ada@example.com>"): string =>
  `tree 0\nauthor ${author} 1767225600 +0000\ncommitter ${committer} 1767225600 +0000\n\nfeat: x\n`;

describe("identityAttribution", () => {
  it("accepts people and the dependency bot", () => {
    expect(identityAttribution(object("Ada <ada@example.com>"))).toBe(false);
    expect(
      identityAttribution(
        object("dependabot[bot] <1+dependabot[bot]@users.noreply.github.com>"),
      ),
    ).toBe(false);
  });

  it("refuses a tool in the author or the committer, by name or address", () => {
    const tool = ["Cla", "ude Code"].join("");
    expect(identityAttribution(object(`${tool} <a@example.com>`))).toBe(true);
    expect(
      identityAttribution(
        object("Ada <ada@example.com>", `${tool} <a@example.com>`),
      ),
    ).toBe(true);
    expect(
      identityAttribution(
        object(`Ada <${["noreply@anthro", "pic.com"].join("")}>`),
      ),
    ).toBe(true);
  });

  it("refuses an identity header it cannot read", () => {
    expect(identityAttribution("author nobody\n\nfeat: x\n")).toBe(true);
  });

  it("does not read the message as headers", () => {
    expect(
      identityAttribution(
        `tree 0\nauthor Ada <ada@example.com> 1 +0000\ncommitter Ada <ada@example.com> 1 +0000\n\nauthor ${["Cla", "ude"].join("")} <x@example.com> 1 +0000\n`,
      ),
    ).toBe(false);
  });
});
