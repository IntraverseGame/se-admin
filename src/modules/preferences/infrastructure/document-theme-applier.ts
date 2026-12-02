import type { ThemeApplier } from "../application/ports.ts";

/** Sets the `dark` class and the color scheme on the root element. */
export const createDocumentThemeApplier = (
  root: HTMLElement,
): ThemeApplier => ({
  apply: theme => {
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  },
});
