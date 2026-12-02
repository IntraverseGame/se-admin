import { describe, expect, it } from "vitest";

import { checkSpecifier } from "./boundaries.ts";
import { checkPackage, packageName, type Policy } from "./packages.ts";
import { classify } from "./places.ts";

// Unit tests for the pure rules behind `se-admin/import-boundaries`. The
// fixture tests in import-boundaries.test.ts prove the rule fires through
// oxlint; these pin the classification and the package policy in isolation.

const policy: Policy = {
  runtime: new Set(["react", "clsx", "unused-runtime"]),
  dev: new Set(["vitest", "undeclared-dev"]),
  dependencies: new Set(["react", "clsx", "declared-not-allowed"]),
  devDependencies: new Set(["vitest"]),
};

describe("classify", () => {
  it.each([
    ["src/main.tsx", "main"],
    ["src/app/router.tsx", "app"],
    ["src/app/pages/home.tsx", "app"],
    ["src/styles/index.css", "styles"],
    ["src/shared/kernel/format.ts", "kernel"],
    ["src/shared/ui/button.tsx", "ui"],
    ["src/modules/orders/wire.ts", "wire"],
    ["src/modules/orders/domain/order.ts", "layer"],
    ["src/modules/orders/presentation/view.tsx", "layer"],
    ["src/modules/orders/module.test.ts", "module-root"],
    ["tools/x.ts", "tooling"],
    ["vite.config.ts", "tooling"],
    ["public/theme-init.js", "public"],
    ["public/favicon.svg", "public"],
  ])("%s is %s", (path, kind) => {
    expect(classify(path).place.kind).toBe(kind);
  });

  it.each([
    "src/stray.ts",
    "src/lib/x.ts",
    "src/shared/other/x.ts",
    "src/modules/orders/loose.ts",
    "src/modules/orders/utils/x.ts",
    "src/modules/orders/domain/sub/x.ts",
    "src/modules/orders/domain/sub/deeper/x.ts",
    "src/modules/loose.ts",
    "src/app/a.spec.tsx",
    "src/shared/ui/a.spec.js",
    "src/modules/orders/domain/a.spec.ts",
  ])("%s is misplaced", path => {
    expect(classify(path).place.kind).toBe("misplaced");
  });

  it("recognises tests by name, in every spelling", () => {
    for (const path of ["a.test.ts", "a.test.tsx", "a.test.mts", "a.test.js"]) {
      expect(classify(`src/app/${path}`).test).toBe(true);
    }
    expect(classify("src/app/latest.ts").test).toBe(false);
    expect(classify("src/app/test.ts").test).toBe(false);
  });

  it("does not take a *.spec.* file for a test: Vitest never runs it", () => {
    expect(classify("src/app/a.spec.ts").test).toBe(false);
    expect(classify("tools/a.spec.ts").test).toBe(false);
  });
});

describe("packageName", () => {
  it.each([
    ["react", "react"],
    ["react-dom/client", "react-dom"],
    ["@base-ui/react/button", "@base-ui/react"],
    ["@fontsource-variable/geist/index.css", "@fontsource-variable/geist"],
  ])("%s -> %s", (specifier, name) => {
    expect(packageName(specifier)).toBe(name);
  });
});

describe("package policy", () => {
  const app = classify("src/app/router.tsx");
  const test = classify("src/app/app.test.tsx");
  const tool = classify("tools/x.ts");
  const domain = classify("src/modules/orders/domain/order.ts");
  const ui = classify("src/shared/ui/button.tsx");

  it("needs the allow-list AND package.json", () => {
    expect(checkPackage(app, "react", policy)).toBeUndefined();
    expect(checkPackage(app, "unused-runtime", policy)).toMatch(
      /not declared in package\.json/u,
    );
    expect(checkPackage(app, "declared-not-allowed", policy)).toMatch(
      /not on tools\/allowed-dependencies\.json/u,
    );
    expect(checkPackage(app, "nope", policy)).toMatch(/not on tools/u);
  });

  it("keeps dev packages out of the bundle but not out of tests and tooling", () => {
    expect(checkPackage(app, "vitest", policy)).toMatch(/not on tools/u);
    expect(checkPackage(test, "vitest", policy)).toBeUndefined();
    expect(checkPackage(tool, "vitest", policy)).toBeUndefined();
    expect(checkPackage(tool, "undeclared-dev", policy)).toMatch(
      /not declared/u,
    );
  });

  it("refuses Node built-ins in the bundle only", () => {
    expect(checkPackage(app, "node:fs", policy)).toMatch(/built-in/u);
    expect(checkPackage(app, "fs/promises", policy)).toMatch(/built-in/u);
    expect(checkPackage(test, "node:fs", policy)).toBeUndefined();
    expect(checkPackage(tool, "node:child_process", policy)).toBeUndefined();
  });

  it("restricts packages by place", () => {
    expect(checkPackage(domain, "react", policy)).toMatch(/no package/u);
    expect(checkPackage(ui, "react", policy)).toBeUndefined();
    expect(checkPackage(ui, "unused-runtime", policy)).toBeDefined();
  });

  it("denies known-risky packages with a reason, even when listed", () => {
    const listed: Policy = {
      ...policy,
      runtime: new Set([...policy.runtime, "axios", "@mui/material"]),
      dependencies: new Set([...policy.dependencies, "axios", "@mui/material"]),
    };
    expect(checkPackage(app, "axios", listed)).toMatch(/refused: use fetch/u);
    expect(checkPackage(tool, "axios", listed)).toMatch(/refused/u);
    expect(checkPackage(app, "@mui/material/Button", listed)).toMatch(
      /refused: the design system/u,
    );
  });

  it.each([
    "https://cdn.test/x.js",
    "http://cdn.test/x.js",
    "//cdn.test/x.js",
    "data:text/javascript,1",
    "blob:https://x",
    "/abs",
    "~/x",
    "C:\\x",
  ])("refuses %s as not a package", specifier => {
    expect(checkPackage(app, specifier, policy)).toMatch(
      /not a package|not on tools/u,
    );
  });
});

describe("checkSpecifier", () => {
  const file = classify("src/modules/orders/presentation/view.tsx");
  it("explains a cross-module import", () => {
    expect(
      checkSpecifier(file, "@/modules/billing/domain/invoice.ts", policy),
    ).toMatch(/modules never import each other/u);
  });
  it("explains a layer violation", () => {
    expect(checkSpecifier(file, "../infrastructure/http.ts", policy)).toMatch(
      /orders presentation must not import orders infrastructure/u,
    );
  });
  it("refuses a specifier that leaves the repository", () => {
    expect(
      checkSpecifier(classify("tools/x.ts"), "../../x.ts", policy),
    ).toMatch(/leaves the repository/u);
  });
});
