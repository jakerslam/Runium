import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type SimpleDevPreset = "classic" | "split" | "stacked" | "quad" | "focused" | "custom";

export interface SimpleDevPanel {
  id: string;
  fileId: string;
}

export interface SimpleDevLayoutState {
  version: 1;
  preset: SimpleDevPreset;
  panels: SimpleDevPanel[];
  previewVisible: boolean;
  maximizedPanelId?: string;
  recentFileIds?: string[];
  panelSizes?: Record<string, number>;
  arrangement?: "top" | "left" | "stacked" | "preview" | "editors";
  ratio?: number;
  fileViewOpen?: boolean;
  fileViewWidth?: number;
}

export type SimpleExplorerActions = { open: (id: string) => void; replace: (id: string) => void; newPanel?: (id: string) => void };

export const SIMPLE_DEV_PRESETS: [SimpleDevPreset, string][] = [
  ["classic", "Classic"],
  ["split", "Split"],
  ["stacked", "Stacked"],
  ["quad", "Quad"],
  ["focused", "Focused"],
  ["custom", "Custom"],
];

const PROJECT_LAYOUT_PREFIX = "runium:simple-dev:layout:v1:";
const DEFAULT_PRESET_KEY = "runium:simple-dev:default-preset:v1";

function newPanelId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `panel-${crypto.randomUUID().slice(0, 8)}`;
    }
  } catch { /* fallback */ }
  return `panel-${Math.random().toString(36).slice(2, 10)}`;
}

function textFiles(files: SandboxProject["files"]): SandboxProject["files"] {
  return files.filter(f => !f.content.startsWith("data:"));
}

function isDeprioritizedConfigFile(name: string): boolean {
  const leaf = name.split("/").at(-1) ?? name;
  return leaf.startsWith(".")
    || /\.(?:md|markdown|txt|sql|lock|jsonc?|ya?ml|toml|ini|cfg|conf|env|ps1|sh|csv|tsv)$/i.test(leaf)
    || /^(?:Dockerfile|Containerfile|Makefile|LICENSE|README|CHANGELOG|CONTRIBUTING)$/i.test(leaf);
}

/** Builds the default CodePen-style Classic layout (HTML, CSS, JS when available). */
export function createDefaultSimpleDevLayout(
  files: SandboxProject["files"],
  preset: SimpleDevPreset = "classic",
): SimpleDevLayoutState {
  const candidates = textFiles(files);
  const preferred = candidates.filter(f => !isDeprioritizedConfigFile(f.name));
  const picked: SandboxProject["files"] = [];
  const take = (predicate: (f: SandboxProject["files"][number]) => boolean) => {
    const match = preferred.find(f => !picked.includes(f) && predicate(f))
      ?? candidates.find(f => !picked.includes(f) && predicate(f));
    if (match) picked.push(match);
  };

  if (preset === "focused") {
    take(f => f.lang === "html");
    if (!picked.length && (preferred[0] ?? candidates[0])) picked.push((preferred[0] ?? candidates[0])!);
  } else {
    take(f => f.lang === "html");
    take(f => f.lang === "css");
    take(f => /\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(f.name));
    if (!picked.some(f => f.lang === "js")) take(f => f.lang === "js");
    if (preset === "quad") {
      for (const f of [...preferred, ...candidates]) {
        if (picked.length >= 4) break;
        if (!picked.includes(f)) picked.push(f);
      }
    }
    if (!picked.length && (preferred[0] ?? candidates[0])) picked.push((preferred[0] ?? candidates[0])!);
  }

  return {
    version: 1,
    preset,
    panels: picked.map(f => ({ id: newPanelId(), fileId: f.id })),
    previewVisible: true,
  };
}

/**
 * Reconciles a persisted Simple Dev layout against the project's current files.
 * Drops panels referencing deleted files without discarding surviving panels,
 * and falls back safely if no valid panels remain.
 */
export function reconcileSimpleDevLayout(
  layout: SimpleDevLayoutState,
  files: SandboxProject["files"],
): SimpleDevLayoutState {
  const validIds = new Set(files.map(f => f.id));
  const surviving = layout.panels.filter(panel => validIds.has(panel.fileId));
  if (surviving.length === 0) {
    return createDefaultSimpleDevLayout(files, layout.preset === "custom" ? "classic" : layout.preset);
  }
  const maximizedPanelId = layout.maximizedPanelId && surviving.some(p => p.id === layout.maximizedPanelId)
    ? layout.maximizedPanelId
    : undefined;
  const recentFileIds = [...new Set(layout.recentFileIds ?? [])].filter(id => validIds.has(id)).slice(0, 12);
  return { ...layout, version: 1, panels: surviving, maximizedPanelId, recentFileIds };
}

/** Adds a new panel referencing an existing file ID without duplicating document state. */
export function addSimpleDevPanel(layout: SimpleDevLayoutState, fileId: string): SimpleDevLayoutState {
  return {
    ...layout,
    preset: "custom",
    panels: [...layout.panels, { id: newPanelId(), fileId }],
  };
}

/** Removes a panel without deleting its file. Refuses to close the last remaining panel. */
export function removeSimpleDevPanel(layout: SimpleDevLayoutState, panelId: string): SimpleDevLayoutState {
  if (layout.panels.length <= 1) return layout;
  const panels = layout.panels.filter(p => p.id !== panelId);
  return {
    ...layout,
    preset: "custom",
    panels,
    maximizedPanelId: layout.maximizedPanelId === panelId ? undefined : layout.maximizedPanelId,
  };
}

/** Assigns any supported project file to an existing panel (allowing duplicate file views). */
export function assignSimpleDevPanelFile(
  layout: SimpleDevLayoutState,
  panelId: string,
  fileId: string,
): SimpleDevLayoutState {
  return {
    ...layout,
    panels: layout.panels.map(p => (p.id === panelId ? { ...p, fileId } : p)),
  };
}

/** Switches layout preset without modifying project files or unsaved document contents. */
export function setSimpleDevPreset(
  layout: SimpleDevLayoutState,
  preset: SimpleDevPreset,
  files: SandboxProject["files"],
): SimpleDevLayoutState {
  if (preset === "custom") return { ...layout, preset: "custom" };
  const panels = [...layout.panels];
  if (preset === "quad") {
    for (const file of textFiles(files)) {
      if (panels.length >= 4) break;
      if (!panels.some(panel => panel.fileId === file.id)) panels.push({ id: newPanelId(), fileId: file.id });
    }
  }
  return { ...layout, panels, preset, previewVisible: preset !== "focused", arrangement: preset === "split" ? "left" : preset === "stacked" ? "stacked" : preset === "focused" ? "editors" : "top" };
}

export function loadDefaultSimpleDevPreset(): SimpleDevPreset {
  try {
    const raw = localStorage.getItem(DEFAULT_PRESET_KEY) as SimpleDevPreset | null;
    if (raw && SIMPLE_DEV_PRESETS.some(([id]) => id === raw)) return raw;
  } catch { /* ignore */ }
  return "classic";
}

export function saveDefaultSimpleDevPreset(preset: SimpleDevPreset): void {
  try { localStorage.setItem(DEFAULT_PRESET_KEY, preset); } catch { /* ignore */ }
}

export function loadSimpleDevLayout(projectId: string, files: SandboxProject["files"]): SimpleDevLayoutState {
  try {
    const raw = localStorage.getItem(PROJECT_LAYOUT_PREFIX + projectId);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SimpleDevLayoutState>;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.panels)) {
        const preset = parsed.preset && SIMPLE_DEV_PRESETS.some(([id]) => id === parsed.preset)
          ? parsed.preset
          : "classic";
        const panels = parsed.panels.filter(
          (p): p is SimpleDevPanel => !!p && typeof p.id === "string" && typeof p.fileId === "string",
        );
        let legacy: { layout?: string; ratio?: number; panelSizes?: number[] } = {};
        try { legacy = JSON.parse(localStorage.getItem("lycium.code-studio.playground.layout.v1") ?? "{}"); } catch { /* optional legacy preferences */ }
        const arrangement = parsed.arrangement && ["top", "left", "stacked", "preview", "editors"].includes(parsed.arrangement)
          ? parsed.arrangement : legacy.layout === "left" || legacy.layout === "right" ? "left"
            : legacy.layout === "stacked" ? "stacked" : legacy.layout === "preview" ? "preview" : legacy.layout === "editors" ? "editors" : "top";
        const panelSizes = parsed.panelSizes ?? Object.fromEntries(panels.map((panel, index) => [panel.id, Math.max(0.25, Math.min(3, legacy.panelSizes?.[index] ?? 1))]));
        return reconcileSimpleDevLayout(
          {
            ...parsed,
            arrangement, panelSizes, ratio: Math.max(20, Math.min(80, parsed.ratio ?? legacy.ratio ?? 50)),
            version: 1,
            preset,
            panels,
            previewVisible: typeof parsed.previewVisible === "boolean" ? parsed.previewVisible : true,
            maximizedPanelId: typeof parsed.maximizedPanelId === "string" ? parsed.maximizedPanelId : undefined,
          },
          files,
        );
      }
    }
  } catch { /* fall back to default */ }
  return createDefaultSimpleDevLayout(files, loadDefaultSimpleDevPreset());
}

export function saveSimpleDevLayout(projectId: string, layout: SimpleDevLayoutState): void {
  try {
    localStorage.setItem(PROJECT_LAYOUT_PREFIX + projectId, JSON.stringify({ ...layout, version: 1 }));
  } catch { /* optional */ }
}

/** Track deliberate file navigation without changing document identity. */
export function recordSimpleDevRecent(layout: SimpleDevLayoutState, fileId: string): SimpleDevLayoutState {
  return { ...layout, recentFileIds: [fileId, ...(layout.recentFileIds ?? []).filter(id => id !== fileId)].slice(0, 12) };
}

export function simpleDevRecentFiles(layout: SimpleDevLayoutState, files: SandboxProject["files"]) {
  const byId = new Map(files.map(file => [file.id, file]));
  return [...new Set([...layout.recentFileIds ?? [], ...layout.panels.map(p => p.fileId)])]
    .flatMap(id => { const file = byId.get(id); return file ? [file] : []; }).slice(0, 12);
}
