import type { SettingsTab } from "./SettingsPage";

export const HOME_SETTING_INDEX: { id: string; tab: SettingsTab; label: string; description: string; keywords: string }[] = [
  { id: "avatar", tab: "profile", label: "Avatar", description: "Upload or remove your local picture", keywords: "image photo profile" },
  { id: "display-name", tab: "profile", label: "Display name", description: "Name shown in Runium", keywords: "profile account" },
  { id: "username", tab: "profile", label: "Username", description: "Optional local handle", keywords: "profile account" },
  { id: "email", tab: "profile", label: "Email", description: "Optional local email", keywords: "profile account" },
  { id: "profile-transfer", tab: "profile", label: "Import or export profile", description: "Transfer local preferences", keywords: "backup restore download" },
  { id: "app-theme", tab: "preferences", label: "Application appearance", description: "Light, dark or system theme", keywords: "color theme" },
  { id: "editor-theme", tab: "preferences", label: "Editor theme", description: "Override code editor appearance", keywords: "color light dark" },
  { id: "terminal-theme", tab: "preferences", label: "Terminal theme", description: "Override terminal appearance", keywords: "color light dark" },
  { id: "views", tab: "preferences", label: "Visible development views", description: "Simple Dev, Pro Dev and Vibe Code", keywords: "enable disable workspace" },
  { id: "default-view", tab: "preferences", label: "Default development view", description: "Initial mode for new sessions", keywords: "simple pro vibe workspace" },
  { id: "git-name", tab: "connections", label: "Git author name", description: "Default commit author", keywords: "identity source control" },
  { id: "git-email", tab: "connections", label: "Git author email", description: "Default commit email", keywords: "identity source control" },
  { id: "connections", tab: "connections", label: "Manage integrations", description: "Open connection settings", keywords: "github ai provider mcp agent" },
  { id: "storage", tab: "workspace", label: "Storage and backups", description: "Back up or restore your workspace", keywords: "persist browser quota download import" },
  { id: "about", tab: "application", label: "About Runium", description: "Version, commit and build information", keywords: "release environment timestamp" },
];

export function searchHomeSettings(query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return words.length ? HOME_SETTING_INDEX.filter(item =>
    words.every(word => (item.label + " " + item.description + " " + item.keywords + " " + item.tab).toLowerCase().includes(word))
  ) : [];
}
