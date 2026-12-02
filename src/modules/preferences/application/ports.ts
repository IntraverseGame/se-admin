import type { ResolvedTheme, ThemeChoice } from "../domain/theme.ts";

// The ports the preferences use cases need, defined where they are consumed
// (ADR-011). The infrastructure layer implements them; tests use fakes.

/** Where the choice is kept between visits. */
export type ThemeStore = {
  readonly read: () => ThemeChoice | undefined;
  readonly write: (choice: ThemeChoice) => void;
};

/** What the operating system prefers, and when that changes. */
export type SystemTheme = {
  readonly prefersDark: () => boolean;
  readonly subscribe: (listener: () => void) => () => void;
};

/** Where the resolved theme is applied to the page. */
export type ThemeApplier = {
  readonly apply: (theme: ResolvedTheme) => void;
};
