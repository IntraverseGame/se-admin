import { describe, expect, it } from "vitest";

import { createDocumentThemeApplier } from "./document-theme-applier.ts";
import {
  THEME_STORAGE_KEY,
  createLocalStorageThemeStore,
} from "./local-storage-theme-store.ts";
import { createMediaQuerySystemTheme } from "./media-query-system-theme.ts";

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
};

describe("local storage theme store", () => {
  it("reads only a valid choice", () => {
    expect(
      createLocalStorageThemeStore(memoryStorage()).read(),
    ).toBeUndefined();
    const garbage = memoryStorage({ [THEME_STORAGE_KEY]: "<script>" });
    expect(createLocalStorageThemeStore(garbage).read()).toBeUndefined();
    const saved = memoryStorage({ [THEME_STORAGE_KEY]: "dark" });
    expect(createLocalStorageThemeStore(saved).read()).toBe("dark");
  });

  it("writes under the one key, and that is the only value it writes", () => {
    const storage = memoryStorage();
    createLocalStorageThemeStore(storage).write("light");
    expect([...storage.data.entries()]).toEqual([[THEME_STORAGE_KEY, "light"]]);
  });

  it("survives blocked storage", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const store = createLocalStorageThemeStore(blocked);
    expect(store.read()).toBeUndefined();
    expect(() => {
      store.write("dark");
    }).not.toThrow();
  });
});

describe("document theme applier", () => {
  it("sets the dark class and the color scheme", () => {
    const root = document.createElement("html");
    const applier = createDocumentThemeApplier(root);
    applier.apply("dark");
    expect(root.classList.contains("dark")).toBe(true);
    expect(root.style.colorScheme).toBe("dark");
    applier.apply("light");
    expect(root.classList.contains("dark")).toBe(false);
    expect(root.style.colorScheme).toBe("light");
  });
});

describe("media query system theme", () => {
  it("reads the preference and unsubscribes cleanly", () => {
    const listeners = new Set<() => void>();
    const query = {
      matches: true,
      addEventListener: (_type: string, listener: () => void) => {
        listeners.add(listener);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        listeners.delete(listener);
      },
    } as unknown as MediaQueryList;
    const system = createMediaQuerySystemTheme(() => query);
    expect(system.prefersDark()).toBe(true);
    let calls = 0;
    const stop = system.subscribe(() => {
      calls += 1;
    });
    for (const listener of listeners) listener();
    expect(calls).toBe(1);
    stop();
    expect(listeners.size).toBe(0);
  });
});
