import { useState } from "react";
import type { AppAppearance, SurfaceThemeOverride, ThemePreferences } from "../runtime/themePreferences";

type SettingsTab = "preferences" | "connections" | "workspace" | "application";

interface SettingsPageProps {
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

const TABS: [SettingsTab, string][] = [
  ["preferences", "Preferences"],
  ["connections", "Connections"],
  ["workspace", "Workspace"],
  ["application", "Application"],
];

export function SettingsPage({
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
  const [tab, setTab] = useState<SettingsTab>("preferences");

  return (
    <section aria-label="Settings">
      <h1>Settings</h1>
      <p className="home-subtitle">Manage appearance, connections, and local workspace storage.</p>
      <div className="home-settings-layout">
        <nav className="home-settings-nav" aria-label="Settings categories">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="home-settings-panel">
          {tab === "preferences" && (
            <section className="home-settings" aria-label="Appearance">
              <h2>Appearance</h2>
              <p>Editor and terminal match the application theme by default. Changing appearance never resets open files or terminal sessions.</p>
              <div className="home-settings-rows">
                <label className="home-setting-row">
                  <span><strong>Application</strong><small>Choose light, dark, or follow system appearance.</small></span>
                  <select value={themePrefs.app} onChange={e => onUpdateTheme({ app: e.target.value as AppAppearance })} aria-label="Application appearance">
                    <option value="system">System</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
                <label className="home-setting-row">
                  <span><strong>Editor</strong><small>Independent override for code editors.</small></span>
                  <select value={themePrefs.editor} onChange={e => onUpdateTheme({ editor: e.target.value as SurfaceThemeOverride })} aria-label="Editor theme override">
                    <option value="match">Match application</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
                <label className="home-setting-row">
                  <span><strong>Terminal</strong><small>Independent override for terminal panels.</small></span>
                  <select value={themePrefs.terminal} onChange={e => onUpdateTheme({ terminal: e.target.value as SurfaceThemeOverride })} aria-label="Terminal theme override">
                    <option value="match">Match application</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
              </div>
            </section>
          )}

          {tab === "connections" && (
            <section className="home-settings" aria-label="Connections">
              <h2>Connections</h2>
              <p>View and configure GitHub repositories, AI providers, local companion/MCP, and deployment options.</p>
              <button type="button" onClick={onOpenIntegrations}>Manage integrations</button>
            </section>
          )}

          {tab === "workspace" && (
            <section className="home-settings" aria-label="Local storage and backups">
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
            <section className="home-settings" aria-label="About Runium">
              <h2>About Runium</h2>
              <p>Browser-native development workspace with Simple Dev, Advanced Dev, Vibe Code, and Development Coordination.</p>
              <p className="home-muted">Version 0.1.0 · No account required for local projects.</p>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}
