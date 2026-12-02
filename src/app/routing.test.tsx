import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Pending } from "./pages/pending.tsx";
import { RouteError } from "./pages/route-error.tsx";
import { Providers } from "./providers.tsx";
import { createAppRouter } from "./router.tsx";
import { createApp } from "./wire.ts";

// Routing behaviour of specs/admin-app.md: error boundary, pending component,
// focus after navigation, and the narrow-screen navigation overlay.

const renderApp = async (path = "/") => {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
  );
  await router.load();
  render(
    <Providers app={createApp()}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
};

const deferred = () => {
  const resolvers: (() => void)[] = [];
  const promise = new Promise<void>(done => {
    resolvers.push(done);
  });
  return { promise, resolve: () => resolvers[0]?.() };
};

const renderBroken = async (message: string) => {
  const root = createRootRoute({ component: Outlet });
  const broken = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => {
      throw new Error(message);
    },
  });
  const router = createRouter({
    routeTree: root.addChildren([broken]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    defaultErrorComponent: RouteError,
  });
  await router.load();
  return render(<RouterProvider router={router} />);
};

describe("route error boundary", () => {
  it("shows a retry and a reference, never the error's text", async () => {
    const quiet = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    await renderBroken("stack trace with hunter2 inside");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(screen.getByText(/Reference:/u)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("hunter2");
    expect(document.body.textContent).not.toContain("stack trace");
    quiet.mockRestore();
  });

  it("gives each failure its own reference", async () => {
    const quiet = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const first = await renderBroken("x");
    const one = (await screen.findByText(/Reference:/u)).textContent;
    first.unmount();
    const second = await renderBroken("x");
    const two = (await screen.findByText(/Reference:/u)).textContent;
    second.unmount();
    expect(one).not.toBe(two);
    quiet.mockRestore();
  });
});

describe("pending component", () => {
  it("shows a status while a route loads, then the page", async () => {
    const gate = deferred();
    const root = createRootRoute({ component: Outlet });
    const slow = createRoute({
      getParentRoute: () => root,
      path: "/",
      loader: () => gate.promise,
      pendingMs: 0,
      component: () => <h1>Loaded</h1>,
    });
    const router = createRouter({
      routeTree: root.addChildren([slow]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
      defaultPendingComponent: Pending,
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole("status")).toHaveTextContent("Loading");
    await act(async () => {
      gate.resolve();
      await gate.promise;
    });
    expect(
      await screen.findByRole("heading", { name: "Loaded" }),
    ).toBeInTheDocument();
  });
});

describe("focus after navigation", () => {
  it("moves focus to the new page's title", async () => {
    const router = await renderApp("/");
    await screen.findByRole("heading", { name: "SuperEngine Admin" });
    expect(document.body).toHaveFocus();
    await act(async () => {
      router.history.push("/nowhere");
      await router.load();
    });
    const title = await screen.findByRole("heading", {
      name: "Page not found",
    });
    expect(title).toHaveFocus();
  });

  it("does not steal focus on the first render", async () => {
    await renderApp("/");
    await screen.findByRole("heading", { name: "SuperEngine Admin" });
    expect(screen.getByRole("main")).not.toHaveFocus();
  });
});

describe("focus on the first load", () => {
  it("leaves focus alone when the router resolves the first page", async () => {
    const router = createAppRouter(
      createMemoryHistory({ initialEntries: ["/"] }),
    );
    render(
      <Providers app={createApp()}>
        <RouterProvider router={router} />
      </Providers>,
    );
    await screen.findByRole("heading", { name: "SuperEngine Admin" });
    expect(document.body).toHaveFocus();
  });
});

describe("skip link", () => {
  it("targets a focusable main landmark", async () => {
    await renderApp("/");
    const main = await screen.findByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toHaveAttribute("tabindex", "-1");
  });
});

const narrow = async (run: () => Promise<void>) => {
  const original = window.matchMedia;
  window.matchMedia = (query: string): MediaQueryList =>
    ({ ...original(query), matches: false }) as MediaQueryList;
  try {
    await run();
  } finally {
    window.matchMedia = original;
  }
};

describe("navigation overlay on a narrow screen", () => {
  it("closes on Escape", () =>
    narrow(async () => {
      await renderApp("/");
      const user = userEvent.setup();
      const toggle = await screen.findByRole("button", {
        name: "Toggle navigation",
      });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      await user.keyboard("{Escape}");
      expect(toggle).toHaveAttribute("aria-expanded", "false");
    }));

  it("closes when a destination is chosen", () =>
    narrow(async () => {
      await renderApp("/");
      const user = userEvent.setup();
      const toggle = await screen.findByRole("button", {
        name: "Toggle navigation",
      });
      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      const links = screen.getAllByRole("link", { name: "Home" });
      await user.click(links.at(-1) as HTMLElement);
      expect(toggle).toHaveAttribute("aria-expanded", "false");
    }));
});

describe("navigation overlay and the browser's history", () => {
  it("closes when the location changes without a click on a link", () =>
    narrow(async () => {
      const router = await renderApp("/");
      const user = userEvent.setup();
      const toggle = await screen.findByRole("button", {
        name: "Toggle navigation",
      });
      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      act(() => {
        router.history.push("/does-not-exist");
      });
      await screen.findByRole("heading", { name: "Page not found" });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
    }));
});

describe("navigation overlay: search, hash and focus", () => {
  it("closes when only the search string changes", () =>
    narrow(async () => {
      const router = await renderApp("/");
      const user = userEvent.setup();
      const toggle = await screen.findByRole("button", {
        name: "Toggle navigation",
      });
      await user.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      act(() => {
        router.history.push("/?page=2");
      });
      await vi.waitFor(() => {
        expect(toggle).toHaveAttribute("aria-expanded", "false");
      });
    }));

  it("returns focus to the toggle after Escape", () =>
    narrow(async () => {
      await renderApp("/");
      const user = userEvent.setup();
      const toggle = await screen.findByRole("button", {
        name: "Toggle navigation",
      });
      await user.click(toggle);
      // The panel row, not the rail icon: a rail icon opens a tooltip that
      // takes the first Escape for itself.
      const panelLink = screen.getAllByRole("link", { name: "Home" }).at(-1);
      (panelLink as HTMLElement).focus();
      await user.keyboard("{Escape}");
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(toggle).toHaveFocus();
    }));
});

describe("navigation panel on a wide screen", () => {
  it("stays open on Escape and on navigation", async () => {
    const original = window.matchMedia;
    window.matchMedia = (query: string): MediaQueryList =>
      ({ ...original(query), matches: true }) as MediaQueryList;
    try {
      await renderApp("/");
      const user = userEvent.setup();
      const toggle = await screen.findByRole("button", {
        name: "Toggle navigation",
      });
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      await user.keyboard("{Escape}");
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      const links = screen.getAllByRole("link", { name: "Home" });
      await user.click(links.at(-1) as HTMLElement);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
    } finally {
      window.matchMedia = original;
    }
  });
});

describe("scroll restoration", () => {
  it("is off: the router would write URL-derived keys to sessionStorage", () => {
    const router = createAppRouter(
      createMemoryHistory({ initialEntries: ["/"] }),
    );
    expect(router.options.scrollRestoration).toBe(false);
  });
});
