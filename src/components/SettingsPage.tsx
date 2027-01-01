import { readFloatingAgentPreferences, saveFloatingAgentPreferences } from "../runtime/floatingAgentPreferences";
import { useEffect, useRef, useState } from "react";
import { AccountSettings } from "./AccountIdentity";
import { HomePageHeader } from "./HomePageHeader";
import { buildIdentity } from "../runtime/buildIdentity";
import { useRuniumAccount } from "../runtime/runiumAccount";
import { Check, Copy, Download, Folder, Info, Plug, SlidersHorizontal, Upload, User } from "lucide-react";
import type { AppAppearance, SurfaceThemeOverride, ThemePreferences } from "../runtime/themePreferences";
import {
  applyImportedProfileBundle,
  DEVELOPMENT_VIEWS,
  exportProfileBundle,
  loadGitIdentity,
  loadViewPreferences,
  parseProfileBundle,
  profileInitials,
  saveGitIdentity,
  saveViewPreferences,
  validateAvatarDataUrl,
  type DevViewId,
  type DeveloperViewPreferences,
  type GitIdentityDefaults,
  type LocalProfile,
} from "../runtime/localProfile";

export type SettingsTab = "profile" | "preferences" | "connections" | "workspace" | "application";

interface SettingsPageProps {
  tab: SettingsTab;
  focusSetting?: { id: string; request: number };
  profile: LocalProfile;
  onUpdateProfile: (next: LocalProfile) => void;
  onSignInAccount: () => void;
  themePrefs: ThemePreferences;
  onUpdateTheme: (patch: Partial<ThemePreferences>) => void;
  storage: string;
  persisted: boolean | null;
  projectCount: number;
  onBackup: () => Promise<void>;
  onRestore: () => void;
  onRequestPersist: () => Promise<void>;
  onOpenIntegrations: () => void;
}

export const SETTINGS_TABS: [SettingsTab, string][] = [
  ["profile", "Profile"],
  ["preferences", "Preferences"],
  ["connections", "Connections"],
  ["workspace", "Workspace"],
  ["application", "Application"],
];

const VIEW_LABELS = DEVELOPMENT_VIEWS.map(({ id, label }) => [id, label] as const);

export function SettingsPage({
  tab,
  focusSetting,
  profile,
  onUpdateProfile,
  onSignInAccount,
  themePrefs,
  onUpdateTheme,
  storage,
  persisted,
  projectCount,
  onBackup,
  onRestore,
  onRequestPersist,
  onOpenIntegrations,
}: SettingsPageProps) {
  const account = useRuniumAccount();
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusSetting) return;
    const target = panelRef.current?.querySelector<HTMLElement>(`[data-setting-id="${focusSetting.id}"]`);
    if (!target) return;
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    target.scrollIntoView({ block: "nearest" });
    const control = target.querySelector<HTMLElement>("input, select, button");
    (control ?? target).focus({ preventScroll: true });
  }, [tab, focusSetting]);
  const avatarInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const [gitIdentity, setGitIdentity] = useState<GitIdentityDefaults>(loadGitIdentity);
  const [viewPrefs, setViewPrefs] = useState<DeveloperViewPreferences>(loadViewPreferences);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(false);

  function handleAvatarUpload(file: File | undefined) {
    if (!file) return;
    setError("");
    setMessage("");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      const validation = validateAvatarDataUrl(dataUrl, file.size);
      if (validation) { setError(validation); return; }
      onUpdateProfile({ ...profile, avatarDataUrl: dataUrl });
      setMessage("Avatar updated.");
    };
    reader.onerror = () => setError("Could not read avatar file.");
    reader.readAsDataURL(file);
  }

  function toggleView(id: DevViewId) {
    const exists = viewPrefs.visibleViews.includes(id);
    if (exists && viewPrefs.visibleViews.length <= 1) {
      setError("At least one development view must remain enabled.");
      return;
    }
    setError("");
    const visibleViews = exists
      ? viewPrefs.visibleViews.filter(v => v !== id)
      : [...viewPrefs.visibleViews, id];
    const next = saveViewPreferences({ visibleViews, defaultView: viewPrefs.defaultView });
    setViewPrefs(next);
  }

  function handleExportProfile() {
    const bundle = exportProfileBundle();
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "runium-profile.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Exported local profile (secrets and tokens excluded).");
  }

  function handleImportProfile(file: File | undefined) {
    if (!file) return;
    setError("");
    setMessage("");
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const bundle = parseProfileBundle(String(reader.result ?? ""));
        const next = applyImportedProfileBundle(bundle);
        onUpdateProfile(next);
        onUpdateTheme(bundle.theme);
        setViewPrefs(bundle.views);
        setGitIdentity(bundle.gitIdentity);
        setMessage("Profile and preferences imported.");
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not import profile.");
      }
    };
    reader.readAsText(file);
  }

  return (
    <section aria-label="Settings" className="home-settings-page">
      <HomePageHeader page="settings" />
      {error && <p role="alert" className="home-alert">{error}</p>}
      {message && <p role="status" className="home-notice">{message}</p>}
      <div className="home-settings-panel" ref={panelRef}>
        {tab === "profile" && (
          <><AccountSettings profile={profile} onSignIn={onSignInAccount} />
          <details className="account-device-profile" open={!account.account}>
          <summary>Device profile</summary>
          <section className="home-settings" aria-label="Device profile">
            <p>Stored only in this browser — not an authenticated cloud account. Changes save automatically.</p>
            <div data-setting-id="avatar" tabIndex={-1} style={{ display: "flex", alignItems: "center", gap: 16, margin: "16px 0" }}>
              <span
                aria-hidden="true"
                style={{
                  width: 64, height: 64, borderRadius: 999, display: "grid", placeItems: "center",
                  overflow: "hidden", background: "var(--rn-accent-soft)", color: "var(--rn-text)",
                  fontWeight: 600, fontSize: 22, flex: "none",
                }}
              >
                {profile.avatarDataUrl ? <img src={profile.avatarDataUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : profileInitials(profile.displayName)}
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button type="button" onClick={() => avatarInput.current?.click()}>Upload avatar</button>
                {profile.avatarDataUrl && <button type="button" onClick={() => onUpdateProfile({ ...profile, avatarDataUrl: undefined })}>Remove avatar</button>}
              </div>
              <input ref={avatarInput} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => { handleAvatarUpload(e.target.files?.[0]); e.currentTarget.value = ""; }} />
            </div>
            <div className="home-settings-rows">
              <label data-setting-id="display-name" className="home-setting-row">
                <span><strong>Display name</strong><small>Shown in the sidebar and local coordination.</small></span>
                <input className="home-setting-input" type="text" value={profile.displayName} onChange={e => onUpdateProfile({ ...profile, displayName: e.target.value })} placeholder="Local developer" />
              </label>
              <label data-setting-id="username" className="home-setting-row">
                <span><strong>Username (optional)</strong><small>Local handle only.</small></span>
                <input className="home-setting-input" type="text" value={profile.username ?? ""} onChange={e => onUpdateProfile({ ...profile, username: e.target.value || undefined })} placeholder="Optional" />
              </label>
              <label data-setting-id="email" className="home-setting-row">
                <span><strong>Email (optional)</strong><small>Never sent to Runium servers.</small></span>
                <input className="home-setting-input" type="email" value={profile.email ?? ""} onChange={e => onUpdateProfile({ ...profile, email: e.target.value || undefined })} placeholder="Optional" />
              </label>
            </div>
            <div data-setting-id="profile-transfer" tabIndex={-1} className="home-settings-actions" style={{ marginTop: 14 }}>
              <button type="button" onClick={handleExportProfile}><Download size={14} aria-hidden="true" style={{ marginRight: 6, verticalAlign: "-2px" }} />Export profile</button>
              <button type="button" onClick={() => importInput.current?.click()}><Upload size={14} aria-hidden="true" style={{ marginRight: 6, verticalAlign: "-2px" }} />Import profile</button>
              <input ref={importInput} hidden type="file" accept="application/json" onChange={e => { handleImportProfile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
            </div>
            <details style={{ marginTop: 16 }}>
              <summary style={{ cursor: "pointer", fontSize: 12, color: "var(--home-muted)" }}>Advanced</summary>
              <div className="home-setting-row" style={{ marginTop: 8 }}>
                <span><strong>Developer ID</strong><small>Stable local identifier for this browser profile.</small></span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <code>{profile.localId}</code>
                  <button type="button" onClick={() => { void navigator.clipboard?.writeText(profile.localId).then(() => { setCopiedId(true); setTimeout(() => setCopiedId(false), 1500); }); }} aria-label="Copy developer ID">
                    {copiedId ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </span>
              </div>
            </details>
          </section></details></>
        )}

        {tab === "preferences" && (
          <>
            <section className="home-settings" aria-label="Floating agent">
              <h2>Floating agent</h2>
              <div className="home-settings-rows">
                <label className="home-setting-row">
                  <span><strong>Show floating agent</strong><small>Access your Vibe Code conversation from other development views.</small></span>
                  <input type="checkbox" defaultChecked={readFloatingAgentPreferences().enabled}
                    onChange={event => saveFloatingAgentPreferences({ ...readFloatingAgentPreferences(), enabled: event.target.checked })}/>
                </label>
              </div>
            </section>
            <section className="home-settings" aria-label="Appearance">
              <h2>Appearance</h2>
              <p>Editor and terminal match the application theme by default. Changing appearance never resets open files or terminal sessions.</p>
              <div className="home-settings-rows">
                <label data-setting-id="app-theme" className="home-setting-row">
                  <span><strong>Application</strong><small>Choose light, dark, or follow system appearance.</small></span>
                  <select value={themePrefs.app} onChange={e => onUpdateTheme({ app: e.target.value as AppAppearance })} aria-label="Application appearance">
                    <option value="system">System</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
                <label data-setting-id="editor-theme" className="home-setting-row">
                  <span><strong>Editor</strong><small>Independent override for code editors.</small></span>
                  <select value={themePrefs.editor} onChange={e => onUpdateTheme({ editor: e.target.value as SurfaceThemeOverride })} aria-label="Editor theme override">
                    <option value="match">Match application</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
                <label data-setting-id="terminal-theme" className="home-setting-row">
                  <span><strong>Terminal</strong><small>Independent override for terminal panels.</small></span>
                  <select value={themePrefs.terminal} onChange={e => onUpdateTheme({ terminal: e.target.value as SurfaceThemeOverride })} aria-label="Terminal theme override">
                    <option value="match">Match application</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
              </div>
            </section>
            <section className="home-settings" aria-label="Development views" style={{ marginTop: 14 }}>
              <h2>Development views</h2>
              <p>Choose which workspace modes are visible. At least one view must stay enabled.</p>
              <div className="home-settings-rows" data-setting-id="views" tabIndex={-1}>
                {VIEW_LABELS.map(([id, label]) => (
                  <label key={id} className="home-setting-row">
                    <span><strong>{label}</strong></span>
                    <input type="checkbox" checked={viewPrefs.visibleViews.includes(id)} onChange={() => toggleView(id)} />
                  </label>
                ))}
                <label data-setting-id="default-view" className="home-setting-row">
                  <span><strong>Default view</strong><small>Initial mode for new sessions.</small></span>
                  <select value={viewPrefs.defaultView} onChange={e => setViewPrefs(saveViewPreferences({ ...viewPrefs, defaultView: e.target.value as DevViewId }))} aria-label="Default development view">
                    {VIEW_LABELS.filter(([id]) => viewPrefs.visibleViews.includes(id)).map(([id, label]) => (
                      <option key={id} value={id}>{label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
          </>
        )}

        {tab === "connections" && (
          <>
            <section className="home-settings" aria-label="Git identity">
              <h2>Git identity defaults</h2>
              <p>Separate from your Runium display name. Changing your display name never rewrites Git commit history.</p>
              <div className="home-settings-rows">
                <label data-setting-id="git-name" className="home-setting-row">
                  <span><strong>Author name</strong></span>
                  <input className="home-setting-input" type="text" value={gitIdentity.authorName} onChange={e => { const next = { ...gitIdentity, authorName: e.target.value }; setGitIdentity(next); saveGitIdentity(next); }} placeholder="Your Name" />
                </label>
                <label data-setting-id="git-email" className="home-setting-row">
                  <span><strong>Author email</strong></span>
                  <input className="home-setting-input" type="email" value={gitIdentity.authorEmail} onChange={e => { const next = { ...gitIdentity, authorEmail: e.target.value }; setGitIdentity(next); saveGitIdentity(next); }} placeholder="you@example.com" />
                </label>
              </div>
            </section>
            <section data-setting-id="connections" className="home-settings" aria-label="Connections" style={{ marginTop: 14 }}>
              <h2>Integrations</h2>
              <p>View and configure GitHub repositories, AI providers, local companion/MCP, and deployment options.</p>
              <button type="button" onClick={onOpenIntegrations}>Manage integrations</button>
            </section>
          </>
        )}

        {tab === "workspace" && (
          <section data-setting-id="storage" tabIndex={-1} className="home-settings" aria-label="Local storage and backups">
            <h2>Local storage &amp; backups</h2>
            <p>{storage || "Storage estimate unavailable"}. Projects are stored in this browser profile.</p>
            <p>{persisted === true ? "Persistent storage is enabled." : "Browser storage may be cleared. Keep a downloaded backup for recovery."}</p>
            <div className="home-settings-actions">
              <button type="button" disabled={projectCount === 0} onClick={() => void onBackup()}>Back up workspace</button>
              <button type="button" onClick={onRestore}>Restore backup</button>
              <button type="button" onClick={() => void onRequestPersist()}>Request persistent storage</button>
            </div>
          </section>
        )}

        {tab === "application" && (
          <section data-setting-id="about" tabIndex={-1} className="home-settings" aria-label="About Runium">
            <h2>About Runium</h2>
            <p className="home-brand-attribution">By Protheus Labs</p>
            <p>Browser-native development workspace with Simple Dev, Pro Dev, Vibe Code, and Development Coordination.</p>
            <dl className="home-muted">
              <dt>Version</dt><dd>{buildIdentity.version}</dd>
              <dt>Commit</dt><dd><code>{buildIdentity.commit}</code>{buildIdentity.dirty ? " (local changes)" : ""}</dd>
              <dt>Environment</dt><dd>{buildIdentity.environment}</dd>
              <dt>Built</dt><dd><time dateTime={buildIdentity.builtAt}>{buildIdentity.builtAt}</time></dd>
            </dl>
          </section>
        )}
      </div>
    </section>
  );
}
