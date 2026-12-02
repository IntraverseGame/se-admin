import { type ReactNode, createContext, use } from "react";

import type { PreferencesModule } from "../application/preferences-module.ts";

const PreferencesContext = createContext<PreferencesModule | undefined>(
  undefined,
);

export type PreferencesProviderProps = {
  readonly module: PreferencesModule;
  readonly children: ReactNode;
};

export const PreferencesProvider = ({
  module,
  children,
}: PreferencesProviderProps) => (
  <PreferencesContext value={module}>{children}</PreferencesContext>
);

export const usePreferences = (): PreferencesModule => {
  const module = use(PreferencesContext);
  if (module === undefined) {
    throw new Error("usePreferences needs a PreferencesProvider above it.");
  }
  return module;
};
