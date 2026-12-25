"use client";
import { LocalCompletionSettings } from "./LocalCompletionSettings";

import React, { useEffect, useState } from "react";
import { ChevronDown, GitBranch, Maximize2, Minimize2, Plus, RotateCcw, Settings, X } from "lucide-react";
import {
  SIMPLE_DEV_PRESETS,
  addSimpleDevPanel,
  assignSimpleDevPanelFile,
  createDefaultSimpleDevLayout,
  loadSimpleDevLayout,
  reconcileSimpleDevLayout,
  removeSimpleDevPanel,
  saveSimpleDevLayout,
  setSimpleDevPreset,
  type SimpleDevLayoutState,
  type SimpleDevPreset,
} from "../../runtime/simpleDevLayout";
import { CodeStudioEditorSurface } from "./CodeStudioEditorSurface";
import { RuniumSelect } from "./RuniumSelect";
import { CodeStudioSimpleFiles, type SimpleFileOperation } from "./CodeStudioSimpleFiles";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { PLAYGROUND_LIBRARIES, playgroundConfig, resourceVersion, safeResourceUrl, type PlaygroundConfig, type PlaygroundResource } from "./playgroundPipeline";
import { DEFAULT_PLAYGROUND_PLUGINS } from "./playgroundPlugins";
import { CodeStudioPluginSettings } from "./CodeStudioPluginSettings";
import { CodeStudioPackageSettings } from "./CodeStudioPackageSettings";
import "./codeStudioPlayground.css";

type Layout = "top" | "left" | "stacked" | "preview" | "editors";
const layouts: [Layout, string][] = [["top", "Classic"], ["left", "Side by side"], ["stacked", "Stacked"], ["editors", "Editor only"], ["preview", "Preview only"]];
const storageKey = "lycium.code-studio.playground.layout.v1";

export function CodeStudioPlayground({ project, update, renderEditor, preview, consolePanel, onAddFile, onSelectFile, onFileOperation, activeFileId, editorPreferences, fullscreen, error, onDismissError, resourceStates, locked = false, openGit, advancedOnSmallScreens, setAdvancedOnSmallScreens }: {
  openGit?: () => void;
  advancedOnSmallScreens?: boolean;
  setAdvancedOnSmallScreens?: (value: boolean) => void;
  project: SandboxProject;
  resourceStates: Record<string,string>;
  locked?: boolean;
  update: (fn: (p: SandboxProject) => SandboxProject) => void;
  renderEditor: (file: SandboxProject["files"][number], id: string, active: boolean) => React.ReactNode;
  preview: React.ReactNode;
  consolePanel: React.ReactNode;
  onAddFile: (lang: "html" | "css" | "js") => void;
  editorPreferences?: {
    wordWrap: boolean; setWordWrap: (value: boolean) => void;
    fontSize: number; setFontSize: (value: number) => void;
    indentSize: number; setIndentSize: (value: number) => void;
    indentStyle: "spaces" | "tabs"; setIndentStyle: (value: "spaces" | "tabs") => void;
    editorTheme: "dark" | "light"; setEditorTheme: (value: "dark" | "light") => void;
  };
  activeFileId?: string;
  onSelectFile?: (id: string) => void;
  onFileOperation?: (operation: SimpleFileOperation, path: string, destination?: string) => boolean;
  fullscreen: () => void;
  error: string;
  onDismissError: () => void;
}) {
  const [layout, setLayout] = useState<Layout>("top");
  const [ratio, setRatio] = useState(50);
  const [panelSizes, setPanelSizes] = useState([1, 1, 1]);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [mobileEditor, setMobileEditor] = useState<"html" | "css" | "js">("html");
  const [selectedFiles, setSelectedFiles] = useState<Partial<Record<"html" | "css" | "js", string>>>({});
  const [maximized, setMaximized] = useState<string | null>(null);
  const [panelLayout, setPanelLayout] = useState<SimpleDevLayoutState>(() => loadSimpleDevLayout(project.id, project.files));
  useEffect(() => {
    setPanelLayout(loadSimpleDevLayout(project.id, project.files));
  }, [project.id]);
  const textFiles = project.files.filter(f => !f.content.startsWith("data:"));
  const activePanels = reconcileSimpleDevLayout(panelLayout, project.files).panels;
  const updatePanelLayout = (next: SimpleDevLayoutState) => {
    setPanelLayout(next);
    saveSimpleDevLayout(project.id, next);
  };
  const [settings, setSettings] = useState(false);
  const [contextJson, setContextJson] = useState(() => JSON.stringify(project.playground?.context ?? {}, null, 2));
  const [contextError, setContextError] = useState("");
  const [tailwindConfigJson, setTailwindConfigJson] = useState(() => JSON.stringify(project.playground?.tailwindConfig ?? {}, null, 2));
  const [tailwindConfigError, setTailwindConfigError] = useState("");
  useEffect(() => {
    setTailwindConfigJson(JSON.stringify(project.playground?.tailwindConfig ?? {}, null, 2));
    setTailwindConfigError("");
  }, [project.id]);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [resourceUrl, setResourceUrl] = useState("");
  const [resourceKind, setResourceKind] = useState<PlaygroundResource["kind"]>("css");
  const [resourceError, setResourceError] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [blockFilePath, setBlockFilePath] = useState("");
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      if (saved.layout === "right") setLayout("left");
      else if (layouts.some(([id]) => id === saved.layout)) setLayout(saved.layout);
      if (typeof saved.ratio === "number") setRatio(Math.max(20, Math.min(80, saved.ratio)));
      if (Array.isArray(saved.panelSizes) && saved.panelSizes.length === 3 && saved.panelSizes.every((n: unknown) => typeof n === "number" && n >= 0.25 && n <= 3)) setPanelSizes(saved.panelSizes);
    } catch { /* use defaults */ }
    setReady(true);
  }, []);
  useEffect(() => {
    const openSettings = () => setSettings(true);
    window.addEventListener("lycium-playground-settings", openSettings);
    return () => window.removeEventListener("lycium-playground-settings", openSettings);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(storageKey, JSON.stringify({ layout, ratio, panelSizes })); }, [layout, ratio, panelSizes, ready]);
  const config = playgroundConfig(project);
  const blockFiles = project.files.filter(file => (file.lang === "css" || file.lang === "js") && !file.content.startsWith("data:"));
  const selectedBlockFile = blockFiles.find(file => file.name === blockFilePath) ?? blockFiles.find(file => file.id === activeFileId) ?? blockFiles[0];
  const change = (patch: Partial<PlaygroundConfig>) => update(p => ({ ...p, playground: { ...playgroundConfig(p), ...patch } }));
  const resources = config.resources;
  const changeResources = (next: PlaygroundResource[]) => change({ resources: next });
  const addResource = (url: string, kind: PlaygroundResource["kind"]) => {
    const valid = safeResourceUrl(url);
    if (!valid) { setResourceError("Enter a valid HTTPS URL without credentials."); return; }
    if (resources.some(r => safeResourceUrl(r.url) === valid && r.kind === kind)) { setResourceError("This resource is already listed."); return; }
    changeResources([...resources, { id: crypto.randomUUID(), url: valid, kind, enabled: true }]);
    setResourceUrl(""); setResourceError("");
  };
  const moveResource = (index: number, direction: number) => {
    const next = [...resources]; const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]]; changeResources(next);
  };
  const resize = (event: React.PointerEvent<HTMLDivElement>) => {
    const parent = event.currentTarget.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const vertical = layout !== "left";
    const percent = vertical ? (event.clientY - rect.top) / rect.height * 100 : (event.clientX - rect.left) / rect.width * 100;
    setRatio(Math.max(20, Math.min(80, percent)));
  };
  const resizePanels = (index: number, delta: number) => setPanelSizes(old => {
    const total = old[index] + old[index + 1];
    const first = Math.max(0.25, Math.min(total - 0.25, old[index] + delta));
    return old.map((size, i) => i === index ? first : i === index + 1 ? total - first : size);
  });
  const panelDrag = React.useRef<{ coordinate: number; size: number } | null>(null);
  const resizePreview = (direction: number) => setRatio(value =>
    Math.max(20, Math.min(80, value + direction * 2)));
  return <section className="cs-playground" aria-label="Playground">
    <header className="cs-playground-bar">
      {!locked && onSelectFile && onFileOperation && <CodeStudioSimpleFiles project={project} onSelect={onSelectFile} onOperation={onFileOperation} />}
      <label><RuniumSelect aria-label="Workspace layout" value={panelLayout.preset} onChange={e => {
        const preset = e.target.value as SimpleDevPreset;
        updatePanelLayout(setSimpleDevPreset(panelLayout, preset, project.files));
        setLayout(preset === "split" ? "left" : preset === "stacked" ? "stacked" : preset === "focused" ? "editors" : "top");
        setMaximized(null);
      }}>{SIMPLE_DEV_PRESETS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</RuniumSelect></label>
      {!locked && textFiles.length > 0 && <button type="button" onClick={() => updatePanelLayout(addSimpleDevPanel(panelLayout, activeFileId && textFiles.some(f => f.id === activeFileId) ? activeFileId : textFiles[0]!.id))} title="Add editor panel" aria-label="Add editor panel"><Plus size={14} /></button>}
      <button type="button" onClick={() => { setLayout("top"); setRatio(50); setPanelSizes([1, 1, 1]); setCollapsed([]); setMaximized(null); updatePanelLayout(createDefaultSimpleDevLayout(project.files, "classic")); }} title="Reset layout" aria-label="Reset layout"><RotateCcw size={14} /></button>
      {!locked && <button type="button" onClick={() => setSettings(!settings)} aria-label="Settings" title="Settings" aria-expanded={settings}><Settings size={16}/></button>}
      {!locked && openGit && <button type="button" onClick={openGit} aria-label="Git" title="Git"><GitBranch size={16}/></button>}
      <button type="button" onClick={fullscreen} title="Fullscreen preview" aria-label="Fullscreen preview"><Maximize2 size={14} /></button>
    </header>
    {settings && !locked && <section className="cs-playground-settings" aria-label="Playground settings">
      <header><strong>Playground settings</strong><button type="button" onClick={() => setSettings(false)} aria-label="Close settings"><X size={15} /></button></header>
      <div className="cs-playground-fields">
        <label className="cs-wide"><input type="checkbox" checked={advancedOnSmallScreens ?? false} onChange={event => setAdvancedOnSmallScreens?.(event.target.checked)} /> Allow Advanced Dev on phone-sized screens</label>
        <label className="cs-wide">Nunjucks template context<textarea aria-label="Nunjucks template context" value={contextJson} onChange={event => {
          const value = event.target.value;
          setContextJson(value);
          try {
            const parsed: unknown = JSON.parse(value);
            if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error("Context must be a JSON object.");
            setContextError("");
            change({ context: parsed as Record<string, unknown> });
          } catch (error) {
            setContextError(error instanceof Error ? error.message : "Invalid JSON.");
          }
        }} aria-invalid={Boolean(contextError)} />{contextError && <span role="alert">Invalid template context: {contextError}</span>}</label>
        <label className="cs-wide">Tailwind {project.tailwindMode === "build" ? "build theme" : "Play CDN"} configuration<textarea aria-label="Tailwind configuration" value={tailwindConfigJson} onChange={event => {
          const value = event.target.value;
          setTailwindConfigJson(value);
          try {
            if (value.length > 20_000) throw new Error("Configuration must be 20 KB or smaller.");
            const parsed: unknown = JSON.parse(value);
            if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error("Configuration must be a JSON object.");
            setTailwindConfigError("");
            change({ tailwindConfig: parsed as Record<string, unknown> });
          } catch (error) {
            setTailwindConfigError(error instanceof Error ? error.message : "Invalid JSON.");
          }
        }} aria-invalid={Boolean(tailwindConfigError)} />{tailwindConfigError && <span role="alert">Invalid Tailwind configuration: {tailwindConfigError}</span>}<span>{project.tailwindMode === "build" ? "Build mode reads tailwind.config.json and these settings, mapping JSON theme colors and screens to Tailwind v4 tokens. Node config and plugins are not run." : "Applied after the development CDN loads; this is runtime generation, not build-time CSS compilation."}</span></label>
        <label>HTML <RuniumSelect aria-label="HTML preprocessor" value={config.html} onChange={e => change({ html: e.target.value as PlaygroundConfig["html"] })}><option value="html">HTML</option><option value="markdown">Markdown</option><option value="pug">Pug</option></RuniumSelect></label>
        <label>CSS <RuniumSelect aria-label="CSS preprocessor" value={config.css} onChange={e => change({ css: e.target.value as PlaygroundConfig["css"] })}>{["css", "scss", "sass", "less", "stylus"].map(v => <option key={v}>{v}</option>)}</RuniumSelect></label>
        <label>JavaScript <RuniumSelect aria-label="JavaScript preprocessor" value={config.javascript} onChange={e => change({ javascript: e.target.value as PlaygroundConfig["javascript"] })}>{["javascript", "typescript", "jsx", "tsx", "coffee"].map(v => <option key={v}>{v}</option>)}</RuniumSelect></label>
        {(["title", "language", "htmlClass", "bodyClass"] as const).map(key => <label key={key}>{({ title: "Page title", language: "Language", htmlClass: "HTML classes", bodyClass: "Body classes" })[key]}<input value={config[key]} onChange={e => change({ [key]: e.target.value })} /></label>)}
        <label className="cs-wide">Head content<textarea value={config.head} onChange={e => change({ head: e.target.value })} /></label>
        <label><input type="checkbox" checked={config.viewport} onChange={e => change({ viewport: e.target.checked })} /> Viewport metadata</label>
      </div>
      <LocalCompletionSettings />
      {editorPreferences && <><h3>Editor</h3><div className="cs-playground-fields">
        <label><input type="checkbox" checked={editorPreferences.wordWrap} onChange={e => editorPreferences.setWordWrap(e.target.checked)} /> Word wrap</label>
        <label>Font size <RuniumSelect value={editorPreferences.fontSize} onChange={e => editorPreferences.setFontSize(Number(e.target.value))}>{[12, 13, 14, 16].map(n => <option key={n} value={n}>{n}px</option>)}</RuniumSelect></label>
        <label>Indent using <RuniumSelect value={editorPreferences.indentStyle} onChange={e => editorPreferences.setIndentStyle(e.target.value as "spaces" | "tabs")}><option value="spaces">Spaces</option><option value="tabs">Tabs</option></RuniumSelect></label>
        <label>Indent width <RuniumSelect value={editorPreferences.indentSize} onChange={e => editorPreferences.setIndentSize(Number(e.target.value))}>{[2, 4, 8].map(n => <option key={n} value={n}>{n}</option>)}</RuniumSelect></label>
        <label>Theme <RuniumSelect aria-label="Editor theme" value={editorPreferences.editorTheme} onChange={e => editorPreferences.setEditorTheme(e.target.value as "dark" | "light")}><option value="dark">Dark</option><option value="light">Light</option></RuniumSelect></label>
      </div></>}
      <h3>CSS processing</h3>
      <div className="cs-playground-fields">
        <label>Reset <RuniumSelect aria-label="CSS reset" value={config.cssProcessing?.reset ?? "none"} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, reset: e.target.value as "none" | "normalize" | "reset" } })}>
          <option value="none">No reset</option><option value="normalize">Normalize.css</option><option value="reset">Minimal reset</option>
        </RuniumSelect></label>
        <label>Order <RuniumSelect value={config.cssProcessing?.order ?? "reset-first"} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, order: e.target.value as "reset-first" | "reset-last" } })}>
          <option value="reset-first">Reset before source</option><option value="reset-last">Reset after source</option>
        </RuniumSelect></label>
        <label><input type="checkbox" checked={config.cssProcessing?.prefixes ?? false} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, prefixes: e.target.checked } })} /> Browser prefixes</label>
        <label><input type="checkbox" checked={config.cssProcessing?.nesting ?? false} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, nesting: e.target.checked } })} /> PostCSS nesting</label>
      </div>
      <CodeStudioPluginSettings
        plugins={config.plugins ?? DEFAULT_PLAYGROUND_PLUGINS}
        onChange={plugins => change({ plugins })}
      />
      <h3>File Blocks</h3>
      <p>File Blocks run only for the selected file, after project-wide Babel plugins and before project-wide CSS processing.</p>
      {selectedBlockFile && <>
        <label>File <RuniumSelect aria-label="Block file" value={selectedBlockFile.name} onChange={event => setBlockFilePath(event.target.value)}>
          {blockFiles.map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
        </RuniumSelect></label>
        <CodeStudioPluginSettings
          key={selectedBlockFile.name}
          title={`Blocks for ${selectedBlockFile.name}`}
          kind={selectedBlockFile.lang === "css" ? "postcss" : "babel"}
          plugins={config.filePlugins?.[selectedBlockFile.name] ?? DEFAULT_PLAYGROUND_PLUGINS}
          onChange={plugins => change({ filePlugins: { ...config.filePlugins, [selectedBlockFile.name]: plugins } })}
        />
      </>}
      <CodeStudioPackageSettings
        project={project}
        onUpdatePackages={packages => update(p => ({ ...p, packages }))}
      />
      <h3>External resources</h3>
      <p>Scripts run only in the sandbox. External resources require network access.</p>
      {resources.map((resource, index) => <div className="cs-resource-row" key={resource.id}>
        <span className="cs-resource-state" role="status">{resource.enabled ? resourceStates[resource.id] ?? "Awaiting load result" : "Disabled"}</span>
        <small>{resourceVersion(resource.url) ? `Version ${resourceVersion(resource.url)}` : "Unpinned version"}</small>
        <input aria-label="Enable resource" type="checkbox" checked={resource.enabled} onChange={e => changeResources(resources.map(r => r.id === resource.id ? { ...r, enabled: e.target.checked } : r))} />
        <RuniumSelect aria-label="Resource type" value={resource.kind} onChange={e => changeResources(resources.map(r => r.id === resource.id ? { ...r, kind: e.target.value as PlaygroundResource["kind"] } : r))}>{["css", "script", "module", "asset"].map(v => <option key={v}>{v}</option>)}</RuniumSelect>
        <input aria-label="Resource URL" value={resource.url} onChange={e => changeResources(resources.map(r => r.id === resource.id ? { ...r, url: e.target.value } : r))} onBlur={() => { if (!safeResourceUrl(resource.url)) setResourceError("Resource URLs must use HTTPS without credentials."); }} />
        <button type="button" onClick={() => { void navigator.clipboard?.writeText(resource.url).catch(() => setResourceError("Clipboard unavailable.")); }} aria-label="Copy resource URL">Copy</button>
        <button type="button" onClick={() => moveResource(index, -1)} disabled={!index} aria-label="Move resource up">↑</button>
        <button type="button" onClick={() => moveResource(index, 1)} disabled={index === resources.length - 1} aria-label="Move resource down">↓</button>
        <button type="button" onClick={() => changeResources(resources.filter(r => r.id !== resource.id))} aria-label="Remove resource">×</button>
      </div>)}
      <form className="cs-resource-row" onSubmit={e => { e.preventDefault(); addResource(resourceUrl, resourceKind); }}>
        <RuniumSelect aria-label="New resource type" value={resourceKind} onChange={e => setResourceKind(e.target.value as PlaygroundResource["kind"])}>{["css", "script", "module", "asset"].map(v => <option key={v}>{v}</option>)}</RuniumSelect>
        <input type="url" required placeholder="https://…" aria-label="New resource URL" value={resourceUrl} onChange={e => setResourceUrl(e.target.value)} /><button type="submit">Add</button>
      </form>
      {resourceError && <p role="alert">{resourceError}</p>}
      <details><summary>Keyboard shortcuts</summary><p>Ctrl/Cmd+S saves · Ctrl/Cmd+Enter runs · Ctrl/Cmd+Shift+F formats · Ctrl/Cmd+F searches · Tab expands HTML and CSS abbreviations.</p></details>
      <details><summary>Library presets</summary><input placeholder="Search libraries" aria-label="Search libraries" value={libraryQuery} onChange={e => setLibraryQuery(e.target.value)} />
        {PLAYGROUND_LIBRARIES.filter(lib => lib.name.toLowerCase().includes(libraryQuery.toLowerCase())).map(lib => <button type="button" key={lib.name} onClick={() => addResource(lib.url, lib.kind)}>+ {lib.name} · {lib.license}</button>)}
      </details>
    </section>}
    <div className={`cs-playground-layout cs-layout-${layout}`} style={{ "--cs-ratio": `${ratio}%` } as React.CSSProperties}>
      {layout !== "preview" && <div className="cs-mobile-tabs" role="group" aria-label="Editor tabs">
        {(["html", "css", "js"] as const).map(lang => <button type="button" key={lang} aria-pressed={mobileEditor === lang} onClick={() => setMobileEditor(lang)}>{lang === "js" ? "JavaScript" : lang.toUpperCase()}</button>)}
      </div>}
      {<div hidden={layout === "preview"} className={`cs-playground-editors ${maximized ? "has-max" : ""}`}>
        {activePanels.map((panel, index) => {
          const file = textFiles.find(f => f.id === panel.fileId) ?? textFiles[0];
          const isCollapsed = collapsed.includes(panel.id);
          const hiddenByMax = Boolean(maximized && maximized !== panel.id);
          const vertical = layout === "left" || layout === "stacked";
          return <React.Fragment key={panel.id}><section hidden={hiddenByMax} style={{ flexGrow: panelSizes[index] ?? 1 }} data-mobile-active={mobileEditor === (file?.lang ?? "html")} className={`cs-playground-editor ${isCollapsed ? "is-collapsed" : ""}`}>
            <header>
              <RuniumSelect className="cs-simple-file-picker" aria-label={`Select file for panel ${index + 1}`} value={file?.id ?? ""} onChange={event => { updatePanelLayout(assignSimpleDevPanelFile(panelLayout, panel.id, event.target.value)); onSelectFile?.(event.target.value); }}>
                {textFiles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </RuniumSelect>
              <div className="cs-playground-panel-actions" style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <button type="button" aria-label={maximized === panel.id ? "Restore editor panel" : "Maximize editor panel"} onClick={() => { setMaximized(maximized === panel.id ? null : panel.id); setCollapsed(old => old.filter(v => v !== panel.id)); }}>{maximized === panel.id ? <Minimize2 size={13} /> : <Maximize2 size={13} />}</button>
                {!locked && activePanels.length > 1 && <button type="button" aria-label={`Close ${file?.name ?? "panel"}`} title="Close panel (keeps file)" onClick={() => { updatePanelLayout(removeSimpleDevPanel(panelLayout, panel.id)); if (maximized === panel.id) setMaximized(null); }}><X size={13} /></button>}
              </div>
            </header>
            {!isCollapsed && <div className="cs-playground-editor-body">{file ? <CodeStudioEditorSurface>{renderEditor(file, `${project.id}:playground:${panel.id}:${file.id}`, true)}</CodeStudioEditorSurface> : !locked ? <button type="button" onClick={() => onAddFile("js")}>Add file</button> : <p>No source file</p>}</div>}
          </section>{index < activePanels.length - 1 && !maximized && !isCollapsed && <div className="cs-editor-divider" role="separator" tabIndex={0} aria-label={`Resize panel ${index + 1}`} aria-orientation={vertical ? "horizontal" : "vertical"}
            aria-valuemin={25} aria-valuemax={Math.round(((panelSizes[index] ?? 1) + (panelSizes[index + 1] ?? 1) - 0.25) * 100)}
            aria-valuenow={Math.round((panelSizes[index] ?? 1) * 100)} aria-valuetext={`${Math.round((panelSizes[index] ?? 1) * 100)} relative size`}
            onKeyDown={e => { const negative = vertical ? "ArrowUp" : "ArrowLeft"; const positive = vertical ? "ArrowDown" : "ArrowRight"; if (e.key === negative || e.key === positive) { e.preventDefault(); resizePanels(index, e.key === negative ? -0.15 : 0.15); } }}
            onPointerDown={e => { const rect = e.currentTarget.parentElement!.getBoundingClientRect(); panelDrag.current = { coordinate: vertical ? e.clientY : e.clientX, size: vertical ? rect.height : rect.width }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => { const drag = panelDrag.current; if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return; const coordinate = vertical ? e.clientY : e.clientX; resizePanels(index, (coordinate - drag.coordinate) / Math.max(1, drag.size) * 3); drag.coordinate = coordinate; }}
            onLostPointerCapture={() => { panelDrag.current = null; }} />}</React.Fragment>;
        })}
      </div>}
      {layout !== "preview" && layout !== "editors" && <div className="cs-playground-resizer" role="separator" aria-label="Resize editors and preview" tabIndex={0}
        aria-orientation={layout === "left" ? "vertical" : "horizontal"} aria-valuemin={20} aria-valuemax={80} aria-valuenow={Math.round(ratio)}
        aria-valuetext={`Editors ${Math.round(ratio)} percent`}
        onKeyDown={e => {
          const negative = layout === "left" ? "ArrowLeft" : "ArrowUp";
          const positive = layout === "left" ? "ArrowRight" : "ArrowDown";
          if (e.key === negative || e.key === positive) { e.preventDefault(); resizePreview(e.key === negative ? -1 : 1); }
          else if (e.key === "Home" || e.key === "End") { e.preventDefault(); setRatio(e.key === "Home" ? 20 : 80); }
        }}
        onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(e); }} />}
      {<div hidden={layout === "editors"} className="cs-playground-results">
        {error && <div className="cs-playground-error" role="alert"><span>{error}</span><button type="button" onClick={() => setConsoleOpen(true)}>Console</button><button type="button" onClick={onDismissError} aria-label="Dismiss preview error">×</button></div>}
        <div className="cs-playground-preview">{preview}</div>
        <button type="button" className="cs-console-toggle" onClick={() => setConsoleOpen(!consoleOpen)} aria-expanded={consoleOpen}><ChevronDown size={13} /> Console</button>
        <div hidden={!consoleOpen}>{consolePanel}</div>
      </div>}
    </div>
  </section>;
}
