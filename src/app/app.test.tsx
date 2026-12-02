import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { THEME_STORAGE_KEY } from "@/modules/preferences/infrastructure/local-storage-theme-store.ts";

import { Providers } from "./providers.tsx";
import { createAppRouter } from "./router.tsx";
import { createApp } from "./wire.ts";

const renderAt = async (path: string) => {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
  );
  await router.load();
  render(
    <Providers app={createApp()}>
      <RouterProvider router={router} />
    </Providers>,
  );
};

describe("app shell", () => {
  it("renders the placeholder home page inside the shell", async () => {
    await renderAt("/");
    expect(
      await screen.findByRole("heading", { name: "SuperEngine Admin" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Skip to content" }),
    ).toHaveAttribute("href", "#main");
  });

  it("shows a not-found page that links home", async () => {
    await renderAt("/nowhere");
    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("cycles the theme and persists only the choice", async () => {
    await renderAt("/");
    const user = userEvent.setup();
    const toggle = await screen.findByRole("button", { name: /theme/i });
    expect(toggle).toHaveAccessibleName(/System theme/);
    await user.click(toggle);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    await user.click(screen.getByRole("button", { name: /theme/i }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("toggles the navigation panel and reports its state", async () => {
    const original = window.matchMedia;
    window.matchMedia = (query: string): MediaQueryList =>
      ({
        ...original(query),
        matches: query.includes("min-width"),
      }) as MediaQueryList;
    try {
      await renderAt("/");
      const user = userEvent.setup();
      const button = await screen.findByRole("button", {
        name: "Toggle navigation",
      });
      expect(button).toHaveAttribute("aria-expanded", "true");
      await user.click(button);
      expect(button).toHaveAttribute("aria-expanded", "false");
    } finally {
      window.matchMedia = original;
    }
  });
});
