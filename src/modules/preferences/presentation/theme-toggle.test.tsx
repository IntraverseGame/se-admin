import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { TooltipProvider } from "@/shared/ui/tooltip.tsx";

import { THEME_STORAGE_KEY } from "../infrastructure/local-storage-theme-store.ts";
import { createPreferencesModule } from "../wire.ts";
import { PreferencesProvider } from "./preferences-context.tsx";
import { ThemeToggle } from "./theme-toggle.tsx";

const renderToggle = () => {
  const root = document.createElement("html");
  const module = createPreferencesModule({
    storage: localStorage,
    matchMedia: query => window.matchMedia(query),
    root,
  });
  render(
    <PreferencesProvider module={module}>
      <TooltipProvider>
        <ThemeToggle />
      </TooltipProvider>
    </PreferencesProvider>,
  );
  return root;
};

describe("ThemeToggle", () => {
  it("names the current choice and cycles it, persisting only the choice", async () => {
    const root = renderToggle();
    const user = userEvent.setup();
    expect(screen.getByRole("button")).toHaveAccessibleName(/System theme/);
    await user.click(screen.getByRole("button"));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(screen.getByRole("button")).toHaveAccessibleName(/Light theme/);
    await user.click(screen.getByRole("button"));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(root.classList.contains("dark")).toBe(true);
    expect(Object.keys(localStorage)).toEqual([THEME_STORAGE_KEY]);
  });

  it("refuses to render without its provider", () => {
    expect(() => render(<ThemeToggle />)).toThrow(/PreferencesProvider/);
  });
});
