import { createPreferencesModule } from "@/modules/preferences/wire.ts";

import { createQueryClient } from "./query-client.ts";

// The composition root (ADR-011): the one place that builds every module from
// the browser's objects and hands the result to React. Nothing else constructs
// a module. A new module is created here and provided in providers.tsx.

export const createApp = () => ({
  queryClient: createQueryClient(),
  preferences: createPreferencesModule({
    storage: localStorage,
    matchMedia: query => window.matchMedia(query),
    root: document.documentElement,
  }),
});

export type App = ReturnType<typeof createApp>;
