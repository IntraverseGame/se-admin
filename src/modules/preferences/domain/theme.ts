// The theme choice of a staff member: a value object and its rules. Pure
// TypeScript: no React, no browser API, no I/O (ADR-011).

export type ThemeChoice = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_CHOICES: readonly ThemeChoice[] = [
  "light",
  "dark",
  "system",
];

export const isThemeChoice = (value: unknown): value is ThemeChoice =>
  value === "light" || value === "dark" || value === "system";

/** `system` follows the operating system; the others are explicit. */
export const resolveTheme = (
  choice: ThemeChoice,
  systemPrefersDark: boolean,
): ResolvedTheme => {
  if (choice === "system") return systemPrefersDark ? "dark" : "light";
  return choice;
};

/** The order the toggle cycles through: light, dark, system, light, ... */
export const nextThemeChoice = (choice: ThemeChoice): ThemeChoice =>
  THEME_CHOICES[(THEME_CHOICES.indexOf(choice) + 1) % THEME_CHOICES.length] ??
  "system";
