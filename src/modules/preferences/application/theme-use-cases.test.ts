import { describe, expect, it } from "vitest";

import type { ResolvedTheme, ThemeChoice } from "../domain/theme.ts";
import type { SystemTheme, ThemeApplier, ThemeStore } from "./ports.ts";
import { createThemeUseCases } from "./theme-use-cases.ts";

// The use cases run against fakes of the three ports: no browser, no React.

const setup = (stored?: ThemeChoice, systemDark = false) => {
  const state = { stored, systemDark, applied: [] as ResolvedTheme[] };
  const systemListeners = new Set<() => void>();
  const store: ThemeStore = {
    read: () => state.stored,
    write: choice => {
      state.stored = choice;
    },
  };
  const system: SystemTheme = {
    prefersDark: () => state.systemDark,
    subscribe: listener => {
      systemListeners.add(listener);
      return () => {
        systemListeners.delete(listener);
      };
    },
  };
  const applier: ThemeApplier = {
    apply: theme => {
      state.applied.push(theme);
    },
  };
  const useCases = createThemeUseCases({ store, system, applier });
  return {
    state,
    useCases,
    systemListeners,
    changeSystem: (dark: boolean) => {
      state.systemDark = dark;
      for (const listener of systemListeners) listener();
    },
  };
};

describe("theme use cases", () => {
  it("starts on system when nothing is stored, and on the stored choice otherwise", () => {
    expect(setup().useCases.current()).toBe("system");
    expect(setup("dark").useCases.current()).toBe("dark");
  });

  it("applies the stored choice at start-up, resolving system through the OS", () => {
    const dark = setup(undefined, true);
    expect(dark.useCases.applyStored()).toBe("dark");
    expect(dark.state.applied).toEqual(["dark"]);
    expect(setup("light", true).useCases.applyStored()).toBe("light");
  });

  it("saves, applies, and announces a choice", () => {
    const { useCases, state } = setup();
    let announced = 0;
    useCases.subscribe(() => {
      announced += 1;
    });
    useCases.choose("dark");
    expect(state.stored).toBe("dark");
    expect(state.applied).toEqual(["dark"]);
    expect(useCases.current()).toBe("dark");
    expect(announced).toBe(1);
  });

  it("cycles through the choices", () => {
    const { useCases } = setup("light");
    expect(useCases.cycle()).toBe("dark");
    expect(useCases.cycle()).toBe("system");
    expect(useCases.cycle()).toBe("light");
  });

  it("re-applies on a system change only while the choice is system", () => {
    const system = setup();
    system.useCases.subscribe(() => undefined);
    system.changeSystem(true);
    expect(system.state.applied).toEqual(["dark"]);

    const explicit = setup("light");
    explicit.useCases.subscribe(() => undefined);
    explicit.changeSystem(true);
    expect(explicit.state.applied).toEqual([]);
  });

  it("stops listening when unsubscribed", () => {
    const { useCases, systemListeners } = setup();
    const stop = useCases.subscribe(() => undefined);
    expect(systemListeners.size).toBe(1);
    stop();
    expect(systemListeners.size).toBe(0);
  });
});
