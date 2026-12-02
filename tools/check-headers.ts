// CLI: inspect dist after a build. `pnpm check:headers` (depends on
// the build); also a CI step (ADR-004).

import { join } from "node:path";

import { renderHeadersFile } from "../headers.ts";
import { inspectOutput } from "./build-output.ts";
import { repositoryRoot } from "./workspace.ts";

const directory = join(repositoryRoot(), "dist");
const findings = inspectOutput(directory, renderHeadersFile());
if (findings.length > 0) {
  for (const finding of findings)
    console.error(`${finding.path}: ${finding.message}`);
  process.exitCode = 1;
} else {
  console.log("build output: ok");
}
