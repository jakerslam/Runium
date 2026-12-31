"use client";
import { LocalCompletionSettings } from "./LocalCompletionSettings";

import React, { useEffect, useState } from "react";
import { ChevronDown, CircleAlert, FolderTree, Maximize2, Minimize2, X } from "lucide-react";
import {
  SIMPLE_DEV_PRESETS,
  addSimpleDevPanel,
  assignSimpleDevPanelFile,
  loadSimpleDevLayout,
  reconcileSimpleDevLayout,
  removeSimpleDevPanel,
  recordSimpleDevRecent,
  simpleDevRecentFiles,
  type SimpleExplorerActions,
  saveSimpleDevLayout,
  setSimpleDevPreset,
  type SimpleDevLayoutState,
  type SimpleDevPreset,
} from "../../runtime/simpleDevLayout";
import { CodeStudioEditorSurface } from "./CodeStudioEditorSurface";
import { SimpleDevLayoutPicker } from "./SimpleDevLayoutPicker";
import { RuniumSelect } from "./RuniumSelect";
import { SimpleDevFilePicker } from "./SimpleDevFilePicker";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { PLAYGROUND_LIBRARIES, playgroundConfig, resourceVersion, safeResourceUrl, type PlaygroundConfig, type PlaygroundResource } from "./playgroundPipeline";
import { DEFAULT_PLAYGROUND_PLUGINS } from "./playgroundPlugins";
import { CodeStudioPluginSettings } from "./CodeStudioPluginSettings";
import { CodeStudioPackageSettings } from "./CodeStudioPackageSettings";
import "./codeStudioPlayground.css";

type Layout = "top" | "left" | "stacked" | "preview" | "editors";
const layouts: [Layout, string][] = [["top", "Classic"], ["left", "Side by side"], ["stacked", "Stacked"], ["editors", "Editor only"], ["preview", "Preview only"]];


export function CodeStudioPlayground({ project, update, renderEditor, preview, consolePanel, onAddFile, onSelectFile, renderFileView, activeFileId, editorPreferences, error, onDismissError, resourceStates, locked = false, settingsOnly = false, advancedOnSmallScreens, setAdvancedOnSmallScreens }: {
  settingsOnly?: boolean;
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
  renderFileView?: (actions: SimpleExplorerActions) => React.ReactNode;
  activeFileId?: string;
  onSelectFile?: (id: string) => void;
  error: string;
  onDismissError: () => void;
}) {
  const [panelLayout, setPanelLayout] = useState<SimpleDevLayoutState>(() => loadSimpleDevLayout(project.id, project.files));
  const [desktopLayout, setLayout] = useState<Layout>(panelLayout.arrangement ?? "top");
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 700px), (max-width: 1000px) and (max-height: 500px) and (pointer: coarse)").matches);
  const [mobileSurface, setMobileSurface] = useState<"editor" | "preview" | "split">("editor");
  const [keyboardOpen, setKeyboardOpen] = useState(() => document.documentElement.dataset.mobileKeyboard === "open");
  const [keepSplit, setKeepSplit] = useState(false);
  const layout: Layout = mobile
    ? (mobileSurface === "preview" ? "preview" : mobileSurface === "split" && (!keyboardOpen || keepSplit) ? "stacked" : "editors")
    : desktopLayout;
  useEffect(() => {
    const query = window.matchMedia("(max-width: 700px), (max-width: 1000px) and (max-height: 500px) and (pointer: coarse)");
    const resize = () => setMobile(query.matches);
    const keyboard = () => {
      const open = document.documentElement.dataset.mobileKeyboard === "open";
      setKeyboardOpen(open);
    };
    query.addEventListener("change", resize);
    window.addEventListener("runium-mobile-keyboard", keyboard);
    return () => { query.removeEventListener("change", resize); window.removeEventListener("runium-mobile-keyboard", keyboard); };
  }, []);
  const [ratio, setRatio] = useState(panelLayout.ratio ?? 50);
  const [panelSizes, setPanelSizes] = useState<Record<string, number>>(panelLayout.panelSizes ?? {});
  const [fileViewOpen, setFileViewOpen] = useState(panelLayout.fileViewOpen ?? false);
  const [fileViewWidth, setFileViewWidth] = useState(panelLayout.fileViewWidth ?? 260);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [activePanel, setActivePanel] = useState<string | undefined>(panelLayout.panels[0]?.id);
  const [browseTarget, setBrowseTarget] = useState<string | null>(null);
  const [maximized, setMaximized] = useState<string | null>(null);
  const textFiles = project.files;
  const activePanels = reconcileSimpleDevLayout(panelLayout, project.files).panels;
  const updatePanelLayout = (next: SimpleDevLayoutState) => setPanelLayout(next);
  const fileIdentity = project.files.map(file => file.id).join("|");
  const previousFileIds = React.useRef(new Set(project.files.map(file => file.id)));
  useEffect(() => {
    setPanelLayout(current => {
      const next = reconcileSimpleDevLayout(current, project.files);
      return JSON.stringify(next) === JSON.stringify(current) ? current : next;
    });
    // File content edits do not change panel assignments.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileIdentity]);
  useEffect(() => {
    if (settingsOnly) return;
    saveSimpleDevLayout(project.id, { ...panelLayout, arrangement: desktopLayout, ratio, panelSizes, fileViewOpen, fileViewWidth });
  }, [settingsOnly, project.id, panelLayout, desktopLayout, ratio, panelSizes, fileViewOpen, fileViewWidth]);
  const focusFile = (id: string, target?: string) => {
    if (mobile && mobileSurface === "preview") setMobileSurface("editor");
    const existing = activePanels.find(p => p.fileId === id);
    let next = panelLayout;
    if (existing && !target) { setActivePanel(existing.id); setMaximized(null); }
    else if (target) { next = assignSimpleDevPanelFile(next, target, id); setActivePanel(target); }
    else { next = addSimpleDevPanel(next, id); setActivePanel(next.panels.at(-1)?.id); setMaximized(null); }
    updatePanelLayout(recordSimpleDevRecent(next, id));
    onSelectFile?.(id);
    setBrowseTarget(null);
    if (window.matchMedia("(max-width: 700px), (max-width: 1000px) and (max-height: 500px) and (pointer: coarse)").matches) setFileViewOpen(false);
    const panelId = target ?? existing?.id ?? next.panels.at(-1)?.id;
    if (panelId) requestAnimationFrame(() => {
      const panel = document.querySelector<HTMLElement>(`[data-simple-panel-id="${CSS.escape(panelId)}"]`);
      panel?.scrollIntoView({ block: "nearest", inline: "nearest" });
      panel?.querySelector<HTMLElement>(".cm-content")?.focus();
    });
  };
  useEffect(() => {
    const added = project.files.find(file => !previousFileIds.current.has(file.id));
    previousFileIds.current = new Set(project.files.map(file => file.id));
    if (added && mobile && fileViewOpen) focusFile(added.id, browseTarget ?? undefined);
    // File identities change when a file is created, renamed or removed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileIdentity, mobile, fileViewOpen]);
  const explorerActions: SimpleExplorerActions = {
    open: id => focusFile(id),
    newPanel: id => {
      const next = recordSimpleDevRecent(addSimpleDevPanel(panelLayout, id), id);
      updatePanelLayout(next); setActivePanel(next.panels.at(-1)?.id); setMaximized(null); onSelectFile?.(id);
    },
    replace: id => focusFile(id, activePanel ?? activePanels[0]?.id),
  };
  const [contextJson, setContextJson] = useState(() => JSON.stringify(project.playground?.context ?? {}, null, 2));
  const [contextError, setContextError] = useState("");
  const [tailwindConfigJson, setTailwindConfigJson] = useState(() => JSON.stringify(project.playground?.tailwindConfig ?? {}, null, 2));
  const [tailwindConfigError, setTailwindConfigError] = useState("");
  useEffect(() => {
    setTailwindConfigJson(JSON.stringify(project.playground?.tailwindConfig ?? {}, null, 2));
    setTailwindConfigError("");
  }, [project.id]);
  const [consoleOpen, setConsoleOpen] = useState(false);

  const [resourceUrl, setResourceUrl] = useState("");
  const [resourceKind, setResourceKind] = useState<PlaygroundResource["kind"]>("css");
  const [resourceError, setResourceError] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [blockFilePath, setBlockFilePath] = useState("");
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
    const firstId = activePanels[index]?.id, secondId = activePanels[index + 1]?.id;
    if (!firstId || !secondId) return old;
    const first = old[firstId] ?? 1, second = old[secondId] ?? 1, total = first + second;
    const size = Math.max(0.25, Math.min(total - 0.25, first + delta));
    return { ...old, [firstId]: size, [secondId]: total - size };
  });
  const panelDrag = React.useRef<{ coordinate: number; size: number } | null>(null);
  const resizePreview = (direction: number) => setRatio(value =>
    Math.max(20, Math.min(80, value + direction * 2)));
  const settingsPanel = <section className="cs-playground-settings" aria-label="Playground settings">
      <section className="cs-settings-section"><h3>Workspace</h3>
      <div className="cs-playground-fields">
        <label className="cs-wide"><input type="checkbox" checked={advancedOnSmallScreens ?? false} onChange={event => setAdvancedOnSmallScreens?.(event.target.checked)} /> Allow Pro Dev on phone-sized screens</label>
      </div></section>
      <section className="cs-settings-section"><h3>Languages</h3><div className="cs-playground-fields">
        <label>HTML <RuniumSelect aria-label="HTML preprocessor" value={config.html} onChange={e => change({ html: e.target.value as PlaygroundConfig["html"] })}><option value="html">HTML</option><option value="markdown">Markdown</option><option value="pug">Pug</option></RuniumSelect></label>
        <label>CSS <RuniumSelect aria-label="CSS preprocessor" value={config.css} onChange={e => change({ css: e.target.value as PlaygroundConfig["css"] })}>{["css", "scss", "sass", "less", "stylus"].map(v => <option key={v}>{v}</option>)}</RuniumSelect></label>
        <label>JavaScript <RuniumSelect aria-label="JavaScript preprocessor" value={config.javascript} onChange={e => change({ javascript: e.target.value as PlaygroundConfig["javascript"] })}>{["javascript", "typescript", "jsx", "tsx", "coffee"].map(v => <option key={v}>{v}</option>)}</RuniumSelect></label>
      </div></section>
      <details className="cs-settings-section"><summary>Templates and page settings</summary><div className="cs-playground-fields">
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
        {(["title", "language", "htmlClass", "bodyClass"] as const).map(key => <label key={key}>{({ title: "Page title", language: "Language", htmlClass: "HTML classes", bodyClass: "Body classes" })[key]}<input value={config[key]} onChange={e => change({ [key]: e.target.value })} /></label>)}
        <label className="cs-wide">Head content<textarea value={config.head} onChange={e => change({ head: e.target.value })} /></label>
        <label><input type="checkbox" checked={config.viewport} onChange={e => change({ viewport: e.target.checked })} /> Viewport metadata</label>
      </div></details>
      <details className="cs-settings-section"><summary>Local AI completion</summary><LocalCompletionSettings /></details>
      {editorPreferences && <section className="cs-settings-section"><h3>Editor</h3><div className="cs-playground-fields">
        <label><input type="checkbox" checked={editorPreferences.wordWrap} onChange={e => editorPreferences.setWordWrap(e.target.checked)} /> Word wrap</label>
        <label>Font size <RuniumSelect value={editorPreferences.fontSize} onChange={e => editorPreferences.setFontSize(Number(e.target.value))}>{[12, 13, 14, 16].map(n => <option key={n} value={n}>{n}px</option>)}</RuniumSelect></label>
        <label>Indent using <RuniumSelect value={editorPreferences.indentStyle} onChange={e => editorPreferences.setIndentStyle(e.target.value as "spaces" | "tabs")}><option value="spaces">Spaces</option><option value="tabs">Tabs</option></RuniumSelect></label>
        <label>Indent width <RuniumSelect value={editorPreferences.indentSize} onChange={e => editorPreferences.setIndentSize(Number(e.target.value))}>{[2, 4, 8].map(n => <option key={n} value={n}>{n}</option>)}</RuniumSelect></label>
        <label>Theme <RuniumSelect aria-label="Editor theme" value={editorPreferences.editorTheme} onChange={e => editorPreferences.setEditorTheme(e.target.value as "dark" | "light")}><option value="dark">Dark</option><option value="light">Light</option></RuniumSelect></label>
      </div></section>}
      <details className="cs-settings-section"><summary>CSS processing</summary>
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
      </details>
      <details className="cs-settings-section"><summary>Plugin settings</summary><CodeStudioPluginSettings
        plugins={config.plugins ?? DEFAULT_PLAYGROUND_PLUGINS}
        onChange={plugins => change({ plugins })}
      /></details>
      <details className="cs-settings-section"><summary>File Blocks</summary>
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
      </details>
      <details className="cs-settings-section"><summary>Packages</summary><CodeStudioPackageSettings
        project={project}
        onUpdatePackages={packages => update(p => ({ ...p, packages }))}
      /></details>
      <details className="cs-settings-section"><summary>External resources</summary>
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
      </details>
      <details className="cs-settings-section"><summary>Keyboard shortcuts</summary><p>Ctrl/Cmd+S saves · Ctrl/Cmd+Enter runs · Ctrl/Cmd+Shift+F formats · Ctrl/Cmd+F searches · Tab expands HTML and CSS abbreviations.</p></details>
      <details className="cs-settings-section"><summary>Library presets</summary><input placeholder="Search libraries" aria-label="Search libraries" value={libraryQuery} onChange={e => setLibraryQuery(e.target.value)} />
        {PLAYGROUND_LIBRARIES.filter(lib => lib.name.toLowerCase().includes(libraryQuery.toLowerCase())).map(lib => <button type="button" key={lib.name} onClick={() => addResource(lib.url, lib.kind)}>+ {lib.name} · {lib.license}</button>)}
      </details>
    </section>;
  if (settingsOnly) return settingsPanel;
  return <section className="cs-playground" aria-label="Playground">
    <header className="cs-playground-bar">
      {!locked && <button type="button" aria-label="Files" aria-expanded={fileViewOpen} title="Toggle FileView" onClick={() => { setFileViewOpen(!fileViewOpen); setBrowseTarget(null); }}><FolderTree size={16}/> Files</button>}
      <SimpleDevLayoutPicker value={panelLayout.preset} onChange={preset => {
        updatePanelLayout(setSimpleDevPreset(panelLayout, preset, project.files));
        setLayout(preset === "split" ? "left" : preset === "stacked" ? "stacked" : preset === "focused" ? "editors" : "top");
        setMaximized(null);
      }} />
      <nav className="cs-mobile-surfaces" aria-label="Simple Dev surfaces">
        {(["editor", "preview", "split"] as const).map(surface => <button key={surface} type="button"
          aria-pressed={surface === "editor" ? layout === "editors" : surface === "preview" ? layout === "preview" : layout === "stacked"}
          onClick={() => { setMobileSurface(surface); if (surface !== "split") setKeepSplit(false); setConsoleOpen(false); }}>
          {surface === "editor" ? "Editor" : surface === "preview" ? "Preview" : "Split"}
        </button>)}
        <button type="button" aria-expanded={consoleOpen} onClick={() => setConsoleOpen(value => !value)}>Console</button>
        {mobileSurface === "split" && <button type="button" aria-pressed={keepSplit} onClick={() => setKeepSplit(value => !value)}>Pin preview</button>}
      </nav>
    </header>
    <div className="cs-simple-canvas">
    {fileViewOpen && !locked && <>
      <button type="button" className="cs-simple-fileview-backdrop" aria-label="Close file browser" onClick={() => { setFileViewOpen(false); setBrowseTarget(null); }}/>
      <div className="cs-simple-fileview" style={{ width: fileViewWidth }}>
        <div className="cs-simple-target">{browseTarget ? "Replace panel" : "Files"} <button type="button" aria-label={browseTarget ? "Cancel panel replacement" : "Close FileView"} title={browseTarget ? "Cancel panel replacement" : "Close FileView"} onClick={() => { if (browseTarget) setBrowseTarget(null); else setFileViewOpen(false); }}><X size={14} aria-hidden="true" /></button></div>
        {renderFileView?.({ ...explorerActions, open: id => focusFile(id, browseTarget ?? undefined) })}
      </div>
      <div className="cs-simple-fileview-resize" role="separator" aria-label="Resize FileView" aria-orientation="vertical" tabIndex={0}
        aria-valuemin={180} aria-valuemax={480} aria-valuenow={fileViewWidth}
        onKeyDown={e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setFileViewWidth(w => Math.max(180, Math.min(480, w + (e.key === "ArrowLeft" ? -16 : 16)))); } }}
        onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setFileViewWidth(Math.max(180, Math.min(480, e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left))); }}/>
    </>}
    <div className={`cs-playground-layout cs-layout-${layout} ${activePanels.length > 4 && (layout === "top" || layout === "editors") && !maximized ? "has-horizontal-overflow" : ""}`} style={{ "--cs-ratio": `${ratio}%` } as React.CSSProperties}>
      {layout !== "preview" && <div className="cs-mobile-tabs" role="group" aria-label="Editor panels">
        {activePanels.map(panel => <button type="button" key={panel.id} aria-pressed={activePanel === panel.id}
          onClick={() => {
            setActivePanel(panel.id);
            onSelectFile?.(panel.fileId);
            updatePanelLayout(recordSimpleDevRecent(panelLayout, panel.fileId));
          }}>{textFiles.find(f => f.id === panel.fileId)?.name.split("/").at(-1) ?? "Panel"}</button>)}
      </div>}
      {<div hidden={layout === "preview"} className={`cs-playground-editors ${maximized ? "has-max" : ""}`}>
        {activePanels.map((panel, index) => {
          const file = textFiles.find(f => f.id === panel.fileId) ?? textFiles[0];
          const isCollapsed = collapsed.includes(panel.id);
          const hiddenByMax = Boolean(maximized && maximized !== panel.id);
          const vertical = layout === "left" || layout === "stacked";
          return <React.Fragment key={panel.id}><section hidden={hiddenByMax} style={{ flexGrow: panelSizes[panel.id] ?? 1 }} data-simple-panel-id={panel.id} data-mobile-active={activePanel === panel.id} onFocusCapture={() => { if (activePanel !== panel.id) { setActivePanel(panel.id); if (file) { updatePanelLayout(recordSimpleDevRecent(panelLayout, file.id)); onSelectFile?.(file.id); } } }} className={`cs-playground-editor ${isCollapsed ? "is-collapsed" : ""}`}>
            <header>
              <SimpleDevFilePicker file={file} recent={simpleDevRecentFiles(panelLayout, project.files)} panelNumber={index + 1}
                onSelect={id => { updatePanelLayout(recordSimpleDevRecent(assignSimpleDevPanelFile(panelLayout, panel.id, id), id)); setActivePanel(panel.id); onSelectFile?.(id); }}
                onBrowse={() => { setBrowseTarget(panel.id); setFileViewOpen(true); }}/>
              <div className="cs-playground-panel-actions" style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <button type="button" aria-label={maximized === panel.id ? "Restore editor panel" : "Maximize editor panel"} onClick={() => { setMaximized(maximized === panel.id ? null : panel.id); setCollapsed(old => old.filter(v => v !== panel.id)); }}>{maximized === panel.id ? <Minimize2 size={13} /> : <Maximize2 size={13} />}</button>
                {!locked && activePanels.length > 1 && <button type="button" aria-label={`Close ${file?.name ?? "panel"}`} title="Close panel (keeps file)" onClick={() => { updatePanelLayout(removeSimpleDevPanel(panelLayout, panel.id)); if (maximized === panel.id) setMaximized(null); }}><X size={13} /></button>}
              </div>
            </header>
            {!isCollapsed && <div className="cs-playground-editor-body">{file ? <CodeStudioEditorSurface>{renderEditor(file, `${project.id}:playground:${panel.id}:${file.id}`, true)}</CodeStudioEditorSurface> : !locked ? <button type="button" onClick={() => onAddFile("js")}>Add file</button> : <p>No source file</p>}</div>}
          </section>{index < activePanels.length - 1 && !maximized && !isCollapsed && <div className="cs-editor-divider" role="separator" tabIndex={0} aria-label={`Resize panel ${index + 1}`} aria-orientation={vertical ? "horizontal" : "vertical"}
            aria-valuemin={25} aria-valuemax={Math.round(((panelSizes[panel.id] ?? 1) + (panelSizes[activePanels[index + 1]?.id ?? ""] ?? 1) - 0.25) * 100)}
            aria-valuenow={Math.round((panelSizes[panel.id] ?? 1) * 100)} aria-valuetext={`${Math.round((panelSizes[panel.id] ?? 1) * 100)} relative size`}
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
        {error && <div className="cs-playground-error" role="alert">
          <CircleAlert size={17} aria-hidden="true"/>
          <div><strong>Preview could not update</strong><span>{error}</span></div>
          <button type="button" onClick={() => setConsoleOpen(true)}>Console</button>
          <button type="button" onClick={onDismissError} aria-label="Dismiss preview error"><X size={15}/></button>
        </div>}
        <div className="cs-playground-preview">{preview}</div>
        <div className="cs-desktop-console">
          <button type="button" className="cs-console-toggle" onClick={() => setConsoleOpen(!consoleOpen)} aria-expanded={consoleOpen}><ChevronDown size={13} /> Console</button>
          <div hidden={!consoleOpen}>{consolePanel}</div>
        </div>
      </div>}
    </div>
    {mobile && consoleOpen && <section className="cs-mobile-console" aria-label="Console">
      <header><strong>Console</strong><button type="button" onClick={() => setConsoleOpen(false)} aria-label="Close console"><X size={16} /></button></header>
      {consolePanel}
    </section>}
    </div>
  </section>;
}
