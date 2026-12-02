// CLI: lint .github/workflows and .github/actions against workflow-rules.ts.
// `pnpm check:workflows`; also a CI job (ADR-004).

import { checkWorkflow } from "./workflow-rules.ts";
import { findFiles, readText, repositoryRoot } from "./workspace.ts";

const root = repositoryRoot();
const files = findFiles(root, path =>
  /^\.github\/(?:workflows\/[^/]+|actions\/[^/]+\/action)\.ya?ml$/u.test(path),
);

let failures = 0;
for (const path of files) {
  for (const finding of checkWorkflow(path, readText(root, path))) {
    console.error(`${path}:${String(finding.line)}: ${finding.message}`);
    failures += 1;
  }
}
if (failures > 0) {
  process.exitCode = 1;
} else {
  console.log(`workflows: ${String(files.length)} files ok`);
}
