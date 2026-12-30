import { DEFAULT_THEME_PREFERENCES, loadThemePreferences, saveThemePreferences, type ThemePreferences } from "./themePreferences";

export const DEVELOPMENT_VIEWS = [
  { id: "simple", label: "Simple Dev" },
  { id: "advanced", label: "Pro Dev" },
  { id: "vibe", label: "Vibe Code" },
  { id: "visual", label: "Visual Dev" },
] as const;
export type DevViewId = typeof DEVELOPMENT_VIEWS[number]["id"];

export interface LocalProfile {
  version: 1;
  localId: string;
  displayName: string;
  username?: string;
  email?: string;
  avatarDataUrl?: string;
}

export interface GitIdentityDefaults {
  authorName: string;
  authorEmail: string;
}

export interface DeveloperViewPreferences {
  visibleViews: DevViewId[];
  defaultView: DevViewId;
}

export interface PortableProfileBundle {
  format: "runium-local-profile";
  version: 1;
  exportedAt: string;
  profile: Omit<LocalProfile, "localId">;
  theme: ThemePreferences;
  views: DeveloperViewPreferences;
  gitIdentity: GitIdentityDefaults;
}

export const PROFILE_KEY = "runium:profile:v1";
export const VIEWS_KEY = "runium:dev-views:v1";
export const GIT_IDENTITY_KEY = "runium:git-identity:v1";
export const MAX_AVATAR_BYTES = 256 * 1024; // 256 KB

const ALL_VIEWS: DevViewId[] = DEVELOPMENT_VIEWS.map(view => view.id);

function createLocalId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `local-${crypto.randomUUID().slice(0, 12)}`;
    }
  } catch { /* fallback below */ }
  return `local-${Math.random().toString(36).slice(2, 14)}`;
}

export function profileInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LP";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export function validateAvatarDataUrl(dataUrl: string, byteLength: number): string | null {
  if (!/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(dataUrl)) {
    return "Avatar must be a PNG, JPEG, WebP, or GIF image.";
  }
  if (byteLength > MAX_AVATAR_BYTES) {
    return `Avatar must be ${Math.round(MAX_AVATAR_BYTES / 1024)} KB or smaller.`;
  }
  return null;
}

export function loadLocalProfile(): LocalProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalProfile>;
      if (parsed && typeof parsed.localId === "string" && parsed.localId.trim()) {
        return {
          version: 1,
          localId: parsed.localId,
          displayName: typeof parsed.displayName === "string" && parsed.displayName.trim() ? parsed.displayName.trim() : "Local developer",
          username: typeof parsed.username === "string" && parsed.username.trim() ? parsed.username.trim() : undefined,
          email: typeof parsed.email === "string" && parsed.email.trim() ? parsed.email.trim() : undefined,
          avatarDataUrl: typeof parsed.avatarDataUrl === "string" && parsed.avatarDataUrl.startsWith("data:image/") ? parsed.avatarDataUrl : undefined,
        };
      }
    }
  } catch { /* fall through to default */ }
  const initial: LocalProfile = { version: 1, localId: createLocalId(), displayName: "Local developer" };
  saveLocalProfile(initial);
  return initial;
}

export function saveLocalProfile(profile: LocalProfile): void {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...profile, version: 1 })); } catch { /* optional */ }
}

export function loadViewPreferences(): DeveloperViewPreferences {
  const fallback: DeveloperViewPreferences = { visibleViews: [...ALL_VIEWS], defaultView: "simple" };
  try {
    const raw = localStorage.getItem(VIEWS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DeveloperViewPreferences> & { viewsVersion?: number };
    const valid = Array.isArray(parsed.visibleViews)
      ? ALL_VIEWS.filter(v => parsed.visibleViews!.includes(v) || (v === "visual" && parsed.viewsVersion !== 2))
      : [...ALL_VIEWS];
    const visibleViews = valid.length > 0 ? valid : [...ALL_VIEWS];
    const defaultView = parsed.defaultView && visibleViews.includes(parsed.defaultView)
      ? parsed.defaultView
      : visibleViews[0]!;
    return { visibleViews, defaultView };
  } catch {
    return fallback;
  }
}

export function saveViewPreferences(prefs: DeveloperViewPreferences): DeveloperViewPreferences {
  const valid = ALL_VIEWS.filter(v => prefs.visibleViews.includes(v));
  const visibleViews = valid.length > 0 ? valid : ["advanced" as DevViewId];
  const defaultView = visibleViews.includes(prefs.defaultView) ? prefs.defaultView : visibleViews[0]!;
  const normalized = { visibleViews, defaultView };
  try { localStorage.setItem(VIEWS_KEY, JSON.stringify({ ...normalized, viewsVersion: 2 })); } catch { /* optional */ }
  return normalized;
}

export function loadGitIdentity(): GitIdentityDefaults {
  try {
    const raw = localStorage.getItem(GIT_IDENTITY_KEY);
    if (!raw) return { authorName: "", authorEmail: "" };
    const parsed = JSON.parse(raw) as Partial<GitIdentityDefaults>;
    return {
      authorName: typeof parsed.authorName === "string" ? parsed.authorName : "",
      authorEmail: typeof parsed.authorEmail === "string" ? parsed.authorEmail : "",
    };
  } catch {
    return { authorName: "", authorEmail: "" };
  }
}

export function saveGitIdentity(identity: GitIdentityDefaults): void {
  try { localStorage.setItem(GIT_IDENTITY_KEY, JSON.stringify(identity)); } catch { /* optional */ }
}

/** Builds a portable, secret-free JSON bundle for local profile & preference export. */
export function exportProfileBundle(): PortableProfileBundle {
  const { localId: _ignored, ...profile } = loadLocalProfile();
  return {
    format: "runium-local-profile",
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    theme: loadThemePreferences(),
    views: loadViewPreferences(),
    gitIdentity: loadGitIdentity(),
  };
}

/** Validates an imported profile bundle before applying it. Throws on malformed or incompatible input. */
export function parseProfileBundle(raw: string): PortableProfileBundle {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Invalid JSON file. Choose a Runium profile export.");
  }
  if (!data || typeof data !== "object") throw new Error("Profile export must be a JSON object.");
  const obj = data as Partial<PortableProfileBundle>;
  if (obj.format !== "runium-local-profile" || obj.version !== 1) {
    throw new Error("Unsupported or incompatible profile export format.");
  }
  if (!obj.profile || typeof obj.profile.displayName !== "string" || !obj.profile.displayName.trim()) {
    throw new Error("Profile export is missing a valid display name.");
  }
  if (obj.profile.avatarDataUrl && !/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(obj.profile.avatarDataUrl)) {
    throw new Error("Profile export contains an invalid avatar image.");
  }
  const theme: ThemePreferences = {
    app: obj.theme?.app === "system" || obj.theme?.app === "light" || obj.theme?.app === "dark" ? obj.theme.app : DEFAULT_THEME_PREFERENCES.app,
    editor: obj.theme?.editor === "match" || obj.theme?.editor === "light" || obj.theme?.editor === "dark" ? obj.theme.editor : DEFAULT_THEME_PREFERENCES.editor,
    terminal: obj.theme?.terminal === "match" || obj.theme?.terminal === "light" || obj.theme?.terminal === "dark" ? obj.theme.terminal : DEFAULT_THEME_PREFERENCES.terminal,
  };
  const validViews = Array.isArray(obj.views?.visibleViews) ? ALL_VIEWS.filter(v => obj.views!.visibleViews.includes(v)) : [...ALL_VIEWS];
  const visibleViews = validViews.length > 0 ? validViews : [...ALL_VIEWS];
  const defaultView = obj.views?.defaultView && visibleViews.includes(obj.views.defaultView) ? obj.views.defaultView : visibleViews[0]!;
  return {
    format: "runium-local-profile",
    version: 1,
    exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : new Date().toISOString(),
    profile: {
      version: 1,
      displayName: obj.profile.displayName.trim().slice(0, 80),
      username: typeof obj.profile.username === "string" && obj.profile.username.trim() ? obj.profile.username.trim().slice(0, 60) : undefined,
      email: typeof obj.profile.email === "string" && obj.profile.email.trim() ? obj.profile.email.trim().slice(0, 120) : undefined,
      avatarDataUrl: obj.profile.avatarDataUrl,
    },
    theme,
    views: { visibleViews, defaultView },
    gitIdentity: {
      authorName: typeof obj.gitIdentity?.authorName === "string" ? obj.gitIdentity.authorName.trim().slice(0, 80) : "",
      authorEmail: typeof obj.gitIdentity?.authorEmail === "string" ? obj.gitIdentity.authorEmail.trim().slice(0, 120) : "",
    },
  };
}

export function applyImportedProfileBundle(bundle: PortableProfileBundle): LocalProfile {
  const current = loadLocalProfile();
  const nextProfile: LocalProfile = { ...bundle.profile, localId: current.localId, version: 1 };
  saveLocalProfile(nextProfile);
  saveThemePreferences(bundle.theme);
  saveViewPreferences(bundle.views);
  saveGitIdentity(bundle.gitIdentity);
  return nextProfile;
}
