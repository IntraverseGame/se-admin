import type { PreferencesModule } from "./application/preferences-module.ts";
import { createThemeUseCases } from "./application/theme-use-cases.ts";
import { createDocumentThemeApplier } from "./infrastructure/document-theme-applier.ts";
import { createLocalStorageThemeStore } from "./infrastructure/local-storage-theme-store.ts";
import { createMediaQuerySystemTheme } from "./infrastructure/media-query-system-theme.ts";

// The composition of the preferences module (ADR-011): the one place that
// builds its use cases from its adapters. The app calls it once, with the
// browser's objects; tests call it with fakes.

export type PreferencesEnvironment = {
  readonly storage: Pick<Storage, "getItem" | "setItem">;
  readonly matchMedia: (query: string) => MediaQueryList;
  readonly root: HTMLElement;
};

export const createPreferencesModule = (
  environment: PreferencesEnvironment,
): PreferencesModule => ({
  theme: createThemeUseCases({
    store: createLocalStorageThemeStore(environment.storage),
    system: createMediaQuerySystemTheme(environment.matchMedia),
    applier: createDocumentThemeApplier(environment.root),
  }),
});
