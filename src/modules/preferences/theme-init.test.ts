import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";

import { describe, expect, it } from "vitest";

import { THEME_CHOICES, resolveTheme } from "./domain/theme.ts";
import { THEME_STORAGE_KEY } from "./infrastructure/local-storage-theme-store.ts";

// public/theme-init.js runs before the app, so it cannot import it: it repeats
// the key and the resolution. This test runs the real file against every
// combination and holds it to the module's own rules, so the two cannot drift.

const script = readFileSync(
  join(import.meta.dirname, "../../../public/theme-init.js"),
  "utf8",
);

const run = (stored: string | null, systemDark: boolean) => {
  const classes = new Set<string>();
  const root = {
    classList: {
      toggle: (name: string, force: boolean) => {
        if (force) classes.add(name);
        else classes.delete(name);
      },
    },
    style: { colorScheme: "" },
  };
  runInNewContext(script, {
    localStorage: {
      getItem: (key: string) => (key === THEME_STORAGE_KEY ? stored : null),
    },
    matchMedia: () => ({ matches: systemDark }),
    document: { documentElement: root },
  });
  return { dark: classes.has("dark"), scheme: root.style.colorScheme };
};

describe("public/theme-init.js", () => {
  it.each(
    THEME_CHOICES.flatMap(
      choice =>
        [
          [choice, true],
          [choice, false],
        ] as const,
    ),
  )("agrees with the domain for %s, system dark: %s", (choice, systemDark) => {
    const expected = resolveTheme(choice, systemDark);
    expect(run(choice, systemDark)).toEqual({
      dark: expected === "dark",
      scheme: expected,
    });
  });

  it("treats nothing or garbage as system", () => {
    expect(run(null, true).dark).toBe(true);
    expect(run("<script>", false).dark).toBe(false);
  });

  it("reads the same storage key as the module", () => {
    expect(script).toContain(`"${THEME_STORAGE_KEY}"`);
  });
});
