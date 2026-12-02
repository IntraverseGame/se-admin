import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { PanelLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { NAVIGATION } from "@/app/navigation.ts";
import { ThemeToggle } from "@/modules/preferences/presentation/theme-toggle.tsx";
import { Button } from "@/shared/ui/button.tsx";
import { cn } from "@/shared/ui/cn.ts";
import { Tooltip } from "@/shared/ui/tooltip.tsx";

import { useFocusPageTitle } from "./use-focus-page-title.ts";

const DESKTOP_QUERY = "(min-width: 768px)";
const isDesktop = (): boolean => window.matchMedia(DESKTOP_QUERY).matches;

const linkClass =
  "flex items-center rounded-lg text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-foreground";

/**
 * The frame of the Lighten layout (specs/design-system/layout-and-patterns.md):
 * a sticky 48px top bar; below it an 8px-padded row of a 48px icon rail, a
 * 256px grouped navigation panel, and the page in one large rounded card.
 */
export const AppShell = () => {
  const [open, setOpen] = useState(isDesktop);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const items = NAVIGATION.flatMap(group => group.items);
  useFocusPageTitle("#main");
  // On a narrow screen the panel is an overlay: it closes on navigation and on
  // Escape. On a wide one it is part of the layout and stays as it is.
  const closeOverlay = () => {
    if (!isDesktop()) setOpen(false);
  };
  // Any location change closes the overlay, not only a click on a link: the
  // browser's Back button, a programmatic navigation, and a change of search
  // or hash count too.
  const href = useRouterState({ select: state => state.location.href });
  const [seenHref, setSeenHref] = useState(href);
  if (seenHref !== href) {
    setSeenHref(href);
    closeOverlay();
  }
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDesktop()) {
        setOpen(false);
        // Hand focus back to the control that opened the panel, so it does
        // not drop to the page body from inside the hidden panel.
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 flex h-12 items-center gap-1.5 bg-background/75 px-3.5 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <Button
          ref={toggleRef}
          variant="ghost"
          size="icon"
          aria-label="Toggle navigation"
          aria-controls="sidebar"
          aria-expanded={open}
          onClick={() => {
            setOpen(value => !value);
          }}
        >
          <PanelLeft aria-hidden="true" />
        </Button>
        <span className="px-1.5 text-[13px] font-medium">
          SuperEngine Admin
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
        </div>
      </header>
      <div className="flex gap-2 px-2 pb-2">
        <aside
          aria-label="Sections"
          className="sticky top-12 hidden h-[calc(100vh-3.5rem)] w-12 shrink-0 flex-col items-center gap-0.5 rounded-xl border border-sidebar-border bg-sidebar p-1.5 md:flex"
        >
          {items.map(({ to, label, icon: Icon }) => (
            <Tooltip
              key={to}
              content={label}
            >
              <Link
                to={to}
                aria-label={label}
                activeOptions={{ exact: to === "/" }}
                className={cn(linkClass, "size-9 justify-center")}
              >
                <Icon className="size-4" />
              </Link>
            </Tooltip>
          ))}
        </aside>
        <aside
          id="sidebar"
          aria-label="Primary"
          className={cn(
            "sticky top-12 h-[calc(100vh-3.5rem)] w-64 shrink-0 flex-col overflow-y-auto rounded-xl border border-sidebar-border bg-sidebar p-2 text-sidebar-foreground",
            open ? "flex max-md:fixed max-md:left-2 max-md:z-40" : "hidden",
          )}
        >
          <nav className="flex flex-col gap-5 pt-1">
            {NAVIGATION.map(group => (
              <div
                key={group.label}
                className="flex flex-col gap-0.5"
              >
                <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase leading-4 tracking-[0.04em] text-muted-foreground">
                  {group.label}
                </div>
                {group.items.map(({ to, label, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    activeOptions={{ exact: to === "/" }}
                    onClick={closeOverlay}
                    className={cn(
                      linkClass,
                      "h-9 gap-2.5 px-2.5 text-sm leading-[22px]",
                    )}
                  >
                    <Icon className="size-4" />
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </aside>
        <main
          id="main"
          tabIndex={-1}
          className="min-h-[calc(100vh-3.5rem)] min-w-0 outline-none flex-1 rounded-xl border border-border bg-surface px-8 pb-8 pt-10 max-md:px-4 max-md:pt-6"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
