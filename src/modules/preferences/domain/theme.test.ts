import { describe, expect, it } from "vitest";

import {
  THEME_CHOICES,
  isThemeChoice,
  nextThemeChoice,
  resolveTheme,
} from "./theme.ts";

describe("theme domain", () => {
  it("follows the system only for the system choice", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("recognises only the three choices", () => {
    for (const choice of THEME_CHOICES)
      expect(isThemeChoice(choice)).toBe(true);
    for (const value of ["", "auto", "Dark", "<script>", 1, null, undefined]) {
      expect(isThemeChoice(value)).toBe(false);
    }
  });

  it("cycles light, dark, system and back", () => {
    expect(nextThemeChoice("light")).toBe("dark");
    expect(nextThemeChoice("dark")).toBe("system");
    expect(nextThemeChoice("system")).toBe("light");
  });
});
