import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_AVATAR_BYTES,
  VIEWS_KEY,
  applyImportedProfileBundle,
  exportProfileBundle,
  loadGitIdentity,
  loadLocalProfile,
  loadViewPreferences,
  parseProfileBundle,
  profileInitials,
  saveGitIdentity,
  saveLocalProfile,
  saveViewPreferences,
  validateAvatarDataUrl,
} from "./localProfile";

describe("localProfile", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      clear: () => { store.clear(); },
    });
  });

  it("generates concise initials from display names", () => {
    expect(profileInitials("Jay")).toBe("JA");
    expect(profileInitials("Ada Lovelace")).toBe("AL");
    expect(profileInitials("Grace Brewster Hopper")).toBe("GH");
    expect(profileInitials("   ")).toBe("LP");
  });

  it("validates avatar MIME type and size limit", () => {
    expect(validateAvatarDataUrl("data:image/png;base64,AA==", 100)).toBeNull();
    expect(validateAvatarDataUrl("data:text/html;base64,AA==", 100)).toMatch(/PNG, JPEG/i);
    expect(validateAvatarDataUrl("data:image/png;base64,AA==", MAX_AVATAR_BYTES + 1)).toMatch(/256 KB/i);
  });

  it("never allows saving zero visible development views", () => {
    const saved = saveViewPreferences({ visibleViews: [], defaultView: "simple" });
    expect(saved.visibleViews.length).toBeGreaterThanOrEqual(1);
    expect(saved.visibleViews).toContain(saved.defaultView);
  });

  it("adds Visual Dev to older preferences and preserves an explicit choice to hide it", () => {
    localStorage.setItem(VIEWS_KEY, JSON.stringify({ visibleViews: ["advanced", "vibe"], defaultView: "advanced" }));
    expect(loadViewPreferences().visibleViews).toEqual(["advanced", "vibe", "visual"]);
    saveViewPreferences({ visibleViews: ["advanced", "vibe"], defaultView: "advanced" });
    expect(loadViewPreferences().visibleViews).toEqual(["advanced", "vibe"]);
    saveViewPreferences({ visibleViews: ["visual"], defaultView: "visual" });
    expect(loadViewPreferences()).toEqual({ visibleViews: ["visual"], defaultView: "visual" });
  });

  it("keeps Git identity separate from local profile display name", () => {
    const profile = loadLocalProfile();
    saveLocalProfile({ ...profile, displayName: "New Display Name" });
    saveGitIdentity({ authorName: "Commit Author", authorEmail: "author@example.com" });
    expect(loadLocalProfile().displayName).toBe("New Display Name");
    expect(loadGitIdentity()).toEqual({ authorName: "Commit Author", authorEmail: "author@example.com" });
  });

  it("exports secret-free bundles and rejects malformed imports", () => {
    const profile = loadLocalProfile();
    saveLocalProfile({ ...profile, displayName: "Ada Lovelace", username: "ada" });
    saveViewPreferences({ visibleViews: ["advanced", "vibe"], defaultView: "advanced" });
    const bundle = exportProfileBundle();
    const raw = JSON.stringify(bundle);
    expect(raw).not.toMatch(/apiKey|token|password|secret/i);

    const parsed = parseProfileBundle(raw);
    expect(parsed.profile.displayName).toBe("Ada Lovelace");
    expect(parsed.views.defaultView).toBe("advanced");

    const applied = applyImportedProfileBundle(parsed);
    expect(applied.localId).toBe(profile.localId);
    expect(loadViewPreferences().defaultView).toBe("advanced");

    expect(() => parseProfileBundle("{bad json")).toThrow(/Invalid JSON/i);
    expect(() => parseProfileBundle(JSON.stringify({ format: "other", version: 99 }))).toThrow(/Unsupported/i);
  });
});
