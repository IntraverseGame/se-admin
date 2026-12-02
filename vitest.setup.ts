import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

// jsdom has no matchMedia or ResizeObserver; the app needs both.
if (typeof window.matchMedia !== "function") {
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {
        // jsdom stub: nothing to listen to.
      },
      removeEventListener: () => {
        // jsdom stub: nothing to listen to.
      },
      addListener: () => {
        // jsdom stub: nothing to listen to.
      },
      removeListener: () => {
        // jsdom stub: nothing to listen to.
      },
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
if (typeof globalThis.ResizeObserver !== "function") {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}
// jsdom does not implement scrolling; the router calls it on navigation.
window.scrollTo = (): void => {
  // jsdom stub: nothing to scroll.
};
