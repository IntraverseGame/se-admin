import { useSyncExternalStore } from "react";

import type { ThemeChoice } from "../domain/theme.ts";
import { usePreferences } from "./preferences-context.tsx";

/** The current theme choice and the actions on it. */
export const useTheme = (): {
  readonly choice: ThemeChoice;
  readonly choose: (choice: ThemeChoice) => void;
  readonly cycle: () => ThemeChoice;
} => {
  const { theme } = usePreferences();
  const choice = useSyncExternalStore(
    theme.subscribe,
    theme.current,
    () => "system" as const,
  );
  return { choice, choose: theme.choose, cycle: theme.cycle };
};
