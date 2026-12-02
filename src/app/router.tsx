import {
  type RouterHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import { HomePage } from "@/app/pages/home.tsx";
import { NotFoundPage } from "@/app/pages/not-found.tsx";
import { Pending } from "@/app/pages/pending.tsx";
import { RouteError } from "@/app/pages/route-error.tsx";

import { AppShell } from "./shell/app-shell.tsx";

const rootRoute = createRootRoute({
  component: AppShell,
  notFoundComponent: NotFoundPage,
  errorComponent: RouteError,
});

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
});

const routeTree = rootRoute.addChildren([homeRoute]);

/** A router per call: the app uses one, tests pass a memory history. */
export const createAppRouter = (history?: RouterHistory) =>
  createRouter({
    routeTree,
    ...(history === undefined ? {} : { history }),
    defaultPreload: "intent",
    // Scroll restoration writes URL-derived keys to sessionStorage; the app
    // persists only the theme (specs/security/browser-and-data.md).
    scrollRestoration: false,
    defaultErrorComponent: RouteError,
    defaultPendingComponent: Pending,
    defaultPendingMs: 200,
  });

declare module "@tanstack/react-router" {
  // Declaration merging is how the router types its links (a lint rule allows it).
  // oxlint-disable-next-line typescript/consistent-type-definitions -- declaration merging requires an interface
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
