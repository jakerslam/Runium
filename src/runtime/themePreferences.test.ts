import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_THEME_PREFERENCES,
  applyThemePreferences,
  loadThemePreferences,
  resolveAppTheme,
  resolveSurfaceTheme,
  saveThemePreferences,
} from "./themePreferences";

describe("themePreferences", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      clear: () => { store.clear(); },
    });
  });

  it("resolves system appearance from OS preference and preserves explicit choices", () => {
    expect(resolveAppTheme("system", true)).toBe("dark");
    expect(resolveAppTheme("system", false)).toBe("light");
    expect(resolveAppTheme("light", true)).toBe("light");
    expect(resolveAppTheme("dark", false)).toBe("dark");
  });

  it("defaults editor and terminal to matching the app theme while allowing overrides", () => {
    expect(resolveSurfaceTheme("match", "light")).toBe("light");
    expect(resolveSurfaceTheme("match", "dark")).toBe("dark");
    expect(resolveSurfaceTheme("dark", "light")).toBe("dark");
    expect(resolveSurfaceTheme("light", "dark")).toBe("light");
  });

  it("applies resolved data attributes to the root element without side effects", () => {
    const root = { dataset: {} as DOMStringMap } as HTMLElement;
    const resolved = applyThemePreferences(
      { app: "light", editor: "dark", terminal: "match" },
      true,
      root,
    );
    expect(resolved).toEqual({ app: "light", editor: "dark", terminal: "light" });
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.editorTheme).toBe("dark");
    expect(root.dataset.terminalTheme).toBe("light");
  });

  it("persists preferences safely and falls back to defaults on invalid storage", () => {
    expect(loadThemePreferences()).toEqual(DEFAULT_THEME_PREFERENCES);
    saveThemePreferences({ app: "system", editor: "light", terminal: "dark" });
    expect(loadThemePreferences()).toEqual({ app: "system", editor: "light", terminal: "dark" });
  });
});
