import {
  type ResolvedTheme,
  type ThemeChoice,
  nextThemeChoice,
  resolveTheme,
} from "../domain/theme.ts";
import type { SystemTheme, ThemeApplier, ThemeStore } from "./ports.ts";

export type ThemeUseCases = {
  /** The current choice (`system` until one is saved). */
  readonly current: () => ThemeChoice;
  /** Applies the stored choice to the page; run once at start-up. */
  readonly applyStored: () => ResolvedTheme;
  /** Saves a choice, applies it, and tells subscribers. */
  readonly choose: (choice: ThemeChoice) => void;
  /** Moves to the next choice in the toggle's cycle. */
  readonly cycle: () => ThemeChoice;
  /** Calls the listener when the choice or the system preference changes. */
  readonly subscribe: (listener: () => void) => () => void;
};

export type ThemeDependencies = {
  readonly store: ThemeStore;
  readonly system: SystemTheme;
  readonly applier: ThemeApplier;
};

export const createThemeUseCases = ({
  store,
  system,
  applier,
}: ThemeDependencies): ThemeUseCases => {
  const listeners = new Set<() => void>();
  let cached: ThemeChoice | undefined;

  const current = (): ThemeChoice => (cached ??= store.read() ?? "system");

  const applyCurrent = (): ResolvedTheme => {
    const resolved = resolveTheme(current(), system.prefersDark());
    applier.apply(resolved);
    return resolved;
  };

  const notify = (): void => {
    for (const listener of listeners) listener();
  };

  const choose = (choice: ThemeChoice): void => {
    cached = choice;
    store.write(choice);
    applyCurrent();
    notify();
  };

  return {
    current,
    applyStored: applyCurrent,
    choose,
    cycle: () => {
      const next = nextThemeChoice(current());
      choose(next);
      return next;
    },
    subscribe: listener => {
      listeners.add(listener);
      const stopSystem = system.subscribe(() => {
        if (current() === "system") applyCurrent();
        listener();
      });
      return () => {
        listeners.delete(listener);
        stopSystem();
      };
    },
  };
};
