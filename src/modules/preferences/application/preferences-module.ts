import type { ThemeUseCases } from "./theme-use-cases.ts";

/** What the preferences module offers the rest of the app. */
export type PreferencesModule = {
  readonly theme: ThemeUseCases;
};
