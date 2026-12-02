// Read a file once, and only if it is a regular file.
//
// Checking a path (stat) and then reading it leaves a gap in which the path can
// change: a file swapped for a symlink or a device. This opens the path once and
// asks the open descriptor what it is, so the check and the read are about the
// same file. A missing path, a directory, and (when links are not followed) a
// symlink are "not a regular file" and give `undefined`; any other failure, such
// as a permission error, is thrown.

import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readFileSync,
} from "node:fs";

/** Error codes that mean "there is no regular file at this path". */
const NOT_A_FILE = new Set(["ENOENT", "ENOTDIR", "ELOOP", "EISDIR"]);

export type ReadOptions = {
  /**
   * Follow a symlink to what it points at (like `stat`). When false, a symlink
   * is refused (like `lstat`, and `O_NOFOLLOW` makes the refusal atomic).
   */
  readonly followSymlinks: boolean;
};

export const readRegularFile = (
  path: string,
  options: ReadOptions,
): Buffer | undefined => {
  // O_NONBLOCK: opening a named pipe must not wait for a writer.
  const flags =
    constants.O_RDONLY |
    constants.O_NONBLOCK |
    (options.followSymlinks ? 0 : constants.O_NOFOLLOW);
  let descriptor: number;
  try {
    descriptor = openSync(path, flags);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== undefined && NOT_A_FILE.has(code)) return undefined;
    throw error;
  }
  try {
    if (!fstatSync(descriptor).isFile()) return undefined;
    return readFileSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
};
