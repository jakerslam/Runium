export type AppAppearance = "system" | "light" | "dark";
export type SurfaceThemeOverride = "match" | "light" | "dark";

export interface ThemePreferences {
  app: AppAppearance;
  editor: SurfaceThemeOverride;
  terminal: SurfaceThemeOverride;
}

export const THEME_PREFS_KEY = "runium:theme:v1";
export const THEME_CHANGE_EVENT = "runium:theme-change";

export const DEFAULT_THEME_PREFERENCES: ThemePreferences = {
  app: "system",
  editor: "match",
  terminal: "match",
};

function isAppAppearance(value: unknown): value is AppAppearance {
  return value === "system" || value === "light" || value === "dark";
}

function isSurfaceOverride(value: unknown): value is SurfaceThemeOverride {
  return value === "match" || value === "light" || value === "dark";
}

export function resolveAppTheme(
  appearance: AppAppearance,
  prefersDark: boolean,
): "light" | "dark" {
  if (appearance === "system") return prefersDark ? "dark" : "light";
  return appearance;
}

export function resolveSurfaceTheme(
  override: SurfaceThemeOverride,
  appTheme: "light" | "dark",
): "light" | "dark" {
  return override === "match" ? appTheme : override;
}

export function loadThemePreferences(): ThemePreferences {
  try {
    const raw = localStorage.getItem(THEME_PREFS_KEY);
    if (!raw) return { ...DEFAULT_THEME_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<ThemePreferences>;
    return {
      app: isAppAppearance(parsed.app) ? parsed.app : DEFAULT_THEME_PREFERENCES.app,
      editor: isSurfaceOverride(parsed.editor) ? parsed.editor : DEFAULT_THEME_PREFERENCES.editor,
      terminal: isSurfaceOverride(parsed.terminal) ? parsed.terminal : DEFAULT_THEME_PREFERENCES.terminal,
    };
  } catch {
    return { ...DEFAULT_THEME_PREFERENCES };
  }
}

export function saveThemePreferences(prefs: ThemePreferences): void {
  try {
    localStorage.setItem(THEME_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* storage may be unavailable */
  }
}

/**
 * Applies theme preferences purely via root data-attributes so React never
 * remounts the editor, terminal sessions, open files, or workspace layout.
 */
export function applyThemePreferences(
  prefs: ThemePreferences,
  prefersDark = typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : true,
  root: HTMLElement | null = typeof document !== "undefined" ? document.documentElement : null,
): { app: "light" | "dark"; editor: "light" | "dark"; terminal: "light" | "dark" } {
  const app = resolveAppTheme(prefs.app, prefersDark);
  const editor = resolveSurfaceTheme(prefs.editor, app);
  const terminal = resolveSurfaceTheme(prefs.terminal, app);

  if (root) {
    root.dataset.theme = app;
    root.dataset.editorTheme = editor;
    root.dataset.terminalTheme = terminal;
  }

  const resolved = { app, editor, terminal };
  if (typeof window !== "undefined" && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: resolved }));
  }

  return resolved;
}
