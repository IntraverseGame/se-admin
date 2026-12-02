// CLI: the design-system gate. `pnpm check:design` (ADR-008).

import { checkAssetColours, checkDesignFile } from "./design-rules.ts";
import { findFiles, readText, repositoryRoot } from "./workspace.ts";

const root = repositoryRoot();
const files = findFiles(
  root,
  path =>
    /^(?:src\/.+\.(?:tsx?|css)|index\.html)$/u.test(path) &&
    !/\.test\.tsx?$/u.test(path),
);

// Static assets that cannot read the page's CSS variables: their colours must be
// values tokens.css defines.
const assets = findFiles(root, path => /^public\/.+\.svg$/u.test(path));
const tokensCss = readText(root, "src/styles/tokens.css");

let failures = 0;
for (const path of assets) {
  for (const finding of checkAssetColours(readText(root, path), tokensCss)) {
    console.error(`${path}:${String(finding.line)}: ${finding.message}`);
    failures += 1;
  }
}
for (const path of files) {
  for (const finding of checkDesignFile(path, readText(root, path))) {
    console.error(`${path}:${String(finding.line)}: ${finding.message}`);
    failures += 1;
  }
}
if (failures > 0) {
  console.error("\ndesign: see DESIGN.md and .ai/skills/design-system.");
  process.exitCode = 1;
} else {
  console.log(`design rules: ${String(files.length + assets.length)} files ok`);
}
