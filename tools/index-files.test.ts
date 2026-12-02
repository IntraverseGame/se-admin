import { describe, expect, it } from "vitest";

import { findFiles, repositoryRoot } from "./workspace.ts";

// ADR-001: no barrel files. A folder holds the modules it holds, named after
// what they hold; an `index.ts` re-exporting its siblings hides the import
// graph and defeats the import-boundary rules.
describe("no barrel files", () => {
  it("has no index.ts or index.tsx under any src/", () => {
    const barrels = findFiles(repositoryRoot(), path =>
      /(?:^|\/)src\/(?:.+\/)?index\.tsx?$/u.test(path),
    );
    expect(barrels).toEqual([]);
  });
});
