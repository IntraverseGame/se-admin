import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

/**
 * After a navigation, moves focus to the new page's title (or to the main
 * landmark when the page has none), so a keyboard or screen-reader user starts
 * at the top of the new page. It follows the router's resolved location, which
 * changes when the new page has rendered, not when the navigation starts. The
 * first resolution and a change that keeps the path (search parameters) are
 * left alone: the browser already starts a page load at the top.
 */
export const useFocusPageTitle = (mainSelector: string): void => {
  const pathname = useRouterState({
    select: state => state.resolvedLocation?.pathname,
  });
  const previous = useRef<string | undefined>(undefined);
  useEffect(() => {
    // Not resolved yet, or the first resolution (the page load): leave focus.
    if (pathname === undefined || pathname === previous.current) return;
    const initial = previous.current === undefined;
    previous.current = pathname;
    if (initial) return;
    const main = document.querySelector<HTMLElement>(mainSelector);
    const target = main?.querySelector("h1") ?? main;
    if (target === null || target === undefined) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, [pathname, mainSelector]);
};
