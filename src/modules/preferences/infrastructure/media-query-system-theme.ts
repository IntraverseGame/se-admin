import type { SystemTheme } from "../application/ports.ts";

const QUERY = "(prefers-color-scheme: dark)";

export const createMediaQuerySystemTheme = (
  matchMedia: (query: string) => MediaQueryList,
): SystemTheme => ({
  prefersDark: () => matchMedia(QUERY).matches,
  subscribe: listener => {
    const query = matchMedia(QUERY);
    query.addEventListener("change", listener);
    return () => {
      query.removeEventListener("change", listener);
    };
  },
});
