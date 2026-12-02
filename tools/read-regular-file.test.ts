import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readRegularFile } from "./read-regular-file.ts";

let root = "";

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "regular-file-"));
  writeFileSync(join(root, "file.txt"), "hello");
  mkdirSync(join(root, "folder"));
  symlinkSync(join(root, "file.txt"), join(root, "link-to-file"));
  symlinkSync(join(root, "folder"), join(root, "link-to-folder"));
  symlinkSync(join(root, "missing"), join(root, "dangling"));
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

const read = (name: string, followSymlinks: boolean) =>
  readRegularFile(join(root, name), { followSymlinks });

describe("readRegularFile", () => {
  it("reads a regular file", () => {
    expect(read("file.txt", true)?.toString()).toBe("hello");
    expect(read("file.txt", false)?.toString()).toBe("hello");
  });

  it("gives undefined for a missing path and for a directory", () => {
    expect(read("missing", true)).toBeUndefined();
    expect(read("missing", false)).toBeUndefined();
    expect(read("folder", true)).toBeUndefined();
    expect(read("folder", false)).toBeUndefined();
  });

  it("follows a symlink only when asked to", () => {
    expect(read("link-to-file", true)?.toString()).toBe("hello");
    expect(read("link-to-file", false)).toBeUndefined();
  });

  it("gives undefined for a symlink to a directory or to nothing", () => {
    expect(read("link-to-folder", true)).toBeUndefined();
    expect(read("link-to-folder", false)).toBeUndefined();
    expect(read("dangling", true)).toBeUndefined();
    expect(read("dangling", false)).toBeUndefined();
  });

  it("gives undefined when a parent is a file", () => {
    expect(read("file.txt/inside", true)).toBeUndefined();
  });
});
