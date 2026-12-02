import type { ThemeStore } from "../application/ports.ts";
import { type ThemeChoice, isThemeChoice } from "../domain/theme.ts";

// The only value the app persists (specs/security.md): the theme choice, which
// is not sensitive. public/theme-init.js reads the same key and values before
// first paint; a test keeps the two in step.
export const THEME_STORAGE_KEY = "se-admin.theme";

export const createLocalStorageThemeStore = (
  storage: Pick<Storage, "getItem" | "setItem">,
): ThemeStore => ({
  read: (): ThemeChoice | undefined => {
    try {
      const saved = storage.getItem(THEME_STORAGE_KEY);
      return isThemeChoice(saved) ? saved : undefined;
    } catch {
      return undefined;
    }
  },
  write: choice => {
    try {
      storage.setItem(THEME_STORAGE_KEY, choice);
    } catch {
      // Storage blocked: the choice lasts for this page only.
    }
  },
});
