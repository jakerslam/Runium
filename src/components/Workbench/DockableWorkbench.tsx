"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DockviewDefaultTab, DockviewReact, type DockviewApi, type IDockviewHeaderActionsProps, type IDockviewPanelHeaderProps, type IDockviewPanelProps } from "dockview-react";
import { PanelLeftClose, Plus, Save, Search, X } from "lucide-react";
import { RuniumSelect } from "../Utilities/RuniumSelect";
import { studioPrompt } from "../Utilities/RuniumDialog";
import { enableWorkbenchSashKeyboard } from "./workbenchSashKeyboard";
import { WorkbenchInlineHeaderContext } from "./WorkbenchInlineHeader";
import "dockview-react/dist/styles/dockview.css";
import "./dockableWorkbench.css";
import { isWorkbenchLayoutCompatible, makeWorkbenchPanelId, validateWorkbenchPreset, type WorkbenchPanelDefinition, type WorkbenchPanelParams, type WorkbenchPanelPlacement, type WorkbenchPreset } from "../../runtime/workbenchModel";

interface WorkbenchPanelContentProps { type: string; instanceId: string; visible: boolean; onClose: () => void }
export interface WorkbenchActivityItem { type: string; label: string; icon: React.ReactNode; tooltip?: string }
interface SavedWorkbenchLayout { id: string; label: string; layout: ReturnType<DockviewApi["toJSON"]> }
interface WorkbenchContextValue { renderPanel: (panel: WorkbenchPanelContentProps) => React.ReactNode; addPanelToGroup: (groupId: string) => void; renderGroupActions?: (activeType: string | undefined) => React.ReactNode }

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);
const CUSTOM_LAYOUT = "custom";

function syncActivityGroup(api: DockviewApi, activityTypes: Set<string>, externalSidebar = false) {
  const sidebar = externalSidebar ? undefined : (
    api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === "explorer")
    ?? api.panels.find((panel) => activityTypes.has((panel.params as WorkbenchPanelParams).type))
  );
  for (const group of api.groups) {
    const types = group.panels.map((panel) => (panel.params as WorkbenchPanelParams).type);
    group.element.dataset.workbenchPanelTypes = types.join(" ");
    group.element.classList.toggle("ly-workbench-sidebar-group", group.id === sidebar?.group.id);
    // A restored or moved group can retain a vertical header. Keep the
    // activity sidebar header above its content so it cannot leave a gutter.
    if (group.id === sidebar?.group.id && group.api.getHeaderPosition() !== "top") {
      group.api.setHeaderPosition("top");
    }
  }
  for (const panel of api.panels) {
    const wrapper = document.querySelector<HTMLElement>(`.ly-workbench-panel-content[data-workbench-instance="${CSS.escape(panel.id)}"]`);
    wrapper?.classList.toggle("ly-workbench-sidebar-panel", panel.group.id === sidebar?.group.id);
  }
  window.dispatchEvent(new Event("runium-workbench-headers-changed"));
}

function readSavedLayouts(storageKey: string): SavedWorkbenchLayout[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is SavedWorkbenchLayout => Boolean(item && typeof item === "object" && typeof (item as SavedWorkbenchLayout).id === "string" && typeof (item as SavedWorkbenchLayout).label === "string" && (item as SavedWorkbenchLayout).layout)) : [];
  } catch { return []; }
}

function PanelContent({ params, api }: IDockviewPanelProps<WorkbenchPanelParams>) {
  const context = useContext(WorkbenchContext);
  const [visible, setVisible] = useState(api.isVisible);
  const [inlineHeader, setInlineHeader] = useState<HTMLElement | null>(null);
  const [inSidebar, setInSidebar] = useState(() => api.group.element.classList.contains("ly-workbench-sidebar-group"));
  useEffect(() => {
    setVisible(api.isVisible);
    const subscription = api.onDidVisibilityChange((event) => setVisible(event.isVisible));
    return () => subscription.dispose();
  }, [api]);
  useEffect(() => {
    const update = () => {
      const group = api.group;
      const inline = api.isVisible && group.panels.length === 1 &&
        (params.type === "editor" || params.type === "preview") &&
        (params.type !== "preview" || group.element.clientWidth >= 440) &&
        !group.element.classList.contains("ly-workbench-sidebar-group") &&
        group.api.getHeaderPosition() === "top";
      setInlineHeader(inline ? group.element.querySelector<HTMLElement>(".dv-tabs-and-actions-container") : null);
    };
    update();
    const resize = new ResizeObserver(update);
    resize.observe(api.group.element);
    const subscription = api.onDidGroupChange(() => {
      resize.disconnect();
      resize.observe(api.group.element);
      update();
    });
    const visibility = api.onDidVisibilityChange(update);
    window.addEventListener("runium-workbench-headers-changed", update);
    return () => {
      resize.disconnect();
      subscription.dispose();
      visibility.dispose();
      window.removeEventListener("runium-workbench-headers-changed", update);
    };
  }, [api, params.type]);
  useEffect(() => {
    const update = () => setInSidebar(api.group.element.classList.contains("ly-workbench-sidebar-group"));
    update();
    const subscription = api.onDidGroupChange(update);
    return () => subscription.dispose();
  }, [api]);
  if (!context) return null;
  return <div className={`ly-workbench-panel-content${inSidebar ? " ly-workbench-sidebar-panel" : ""}`} data-workbench-panel-type={params.type} data-workbench-instance={params.instanceId}>
    <WorkbenchInlineHeaderContext.Provider value={inlineHeader}>
      {context.renderPanel({ type: params.type, instanceId: params.instanceId, visible, onClose: () => api.close() })}
    </WorkbenchInlineHeaderContext.Provider>
  </div>;
}

function GroupPanelActions({ group }: IDockviewHeaderActionsProps) {
  const context = useContext(WorkbenchContext);
  const [, refresh] = useState(0);
  useEffect(() => {
    const activeSubscription = group.api.onDidActivePanelChange(() => refresh(value => value + 1));
    const locationSubscription = group.api.onDidLocationChange(() => refresh(value => value + 1));
    return () => {
      activeSubscription.dispose();
      locationSubscription.dispose();
    };
  }, [group]);
  const collapsed = group.api.isCollapsed();
  const canCollapse = group.api.location.type === "edge";
  const activeType = (group.activePanel?.params as WorkbenchPanelParams | undefined)?.type;
  return <div className="ly-workbench-group-actions">
    <span className="ly-workbench-group-active-title">{group.activePanel?.title}</span>
    {context?.renderGroupActions?.(activeType)}
    {canCollapse && <button type="button" className="ly-workbench-group-tool" aria-label={collapsed ? `Expand group ${group.id}` : `Collapse edge group ${group.id}`} title={collapsed ? "Expand group" : "Collapse edge group"} onClick={() => collapsed ? group.api.expand() : group.api.collapse()}><PanelLeftClose size={13} /></button>}
    <button type="button" className="ly-workbench-group-tool" aria-label={`Add panel to group ${group.id}`} title="Add panel to this group" onClick={() => context?.addPanelToGroup(group.id)}><Plus size={14} /></button>
    {group.activePanel && <button type="button" className="ly-workbench-group-tool" aria-label={`Close ${group.activePanel.title}`} title={`Close ${group.activePanel.title}`} onClick={() => group.activePanel?.api.close()}><X size={13} /></button>}
  </div>;
}

function WorkbenchTab(props: IDockviewPanelHeaderProps) {
  return <DockviewDefaultTab {...props} hideClose />;
}

type WorkbenchOpenPanelRequest = { type: string; projectId: string; requestId: string };

export interface DockableWorkbenchProps {
  id: string;
  projectId?: string;
  openPanelRequest?: WorkbenchOpenPanelRequest | null;
  layoutStorageKey: string;
  layoutVersion?: number;
  definitions: WorkbenchPanelDefinition[];
  presets: WorkbenchPreset[];
  defaultPresetId: string;
  popoutUrl?: string;
  className?: string;
  activityItems?: WorkbenchActivityItem[];
  toolbarActions?: React.ReactNode;
  renderPanel: (panel: WorkbenchPanelContentProps) => React.ReactNode;
  renderGroupActions?: (activeType: string | undefined) => React.ReactNode;
  onLayoutRestored?: () => void;
  onActivePanelChange?: (panelId: string | null, type: string | null) => void;
}

export function DockableWorkbench({ id, projectId, openPanelRequest, layoutStorageKey, layoutVersion = 1, definitions, presets, defaultPresetId, popoutUrl, className, activityItems = [], toolbarActions, renderPanel, renderGroupActions, onLayoutRestored, onActivePanelChange }: DockableWorkbenchProps) {
  const apiRef = useRef<DockviewApi | null>(null);
  const [dockviewApi, setDockviewApi] = useState<DockviewApi | null>(null);
  const panelSequence = useRef(0);
  const handledOpenRequest = useRef("");
  const catalogTargetGroup = useRef<string | null>(null);
  const applyingLayout = useRef(false);
  const presetIdRef = useRef(defaultPresetId);
  const customLayoutsKey = `${layoutStorageKey}:saved-layouts`;
  const activityViewKey = `${layoutStorageKey}:activity-view`;
  const sidebarOpenKey = `${layoutStorageKey}:sidebar-open`;
  const sidebarWidthKey = `${layoutStorageKey}:sidebar-width`;
  const [focusMode, setFocusMode] = useState(false);
  const focusPanelRef = useRef<ReturnType<DockviewApi["getPanel"]> | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    try { return window.localStorage.getItem(sidebarOpenKey) !== "false"; } catch { return true; }
  });
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    if (typeof window === "undefined") return 240;
    try {
      const parsed = Number(window.localStorage.getItem(sidebarWidthKey));
      return Number.isFinite(parsed) && parsed >= 160 && parsed <= 480 ? parsed : 240;
    } catch { return 240; }
  });
  const sidebarResizeRef = useRef<{ startX: number; startWidth: number } | null>(null);
  useEffect(() => {
    try { window.localStorage.setItem(sidebarOpenKey, String(sidebarOpen)); } catch { /* ignore */ }
  }, [sidebarOpen, sidebarOpenKey]);
  useEffect(() => {
    try { window.localStorage.setItem(sidebarWidthKey, String(Math.round(sidebarWidth))); } catch { /* ignore */ }
  }, [sidebarWidth, sidebarWidthKey]);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const catalogSearchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!catalogOpen) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    catalogSearchRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [catalogOpen]);
  const [presetId, setPresetIdState] = useState(defaultPresetId);
  const [activeType, setActiveType] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const savedType = window.localStorage.getItem(activityViewKey);
        if (savedType && activityItems.some((item) => item.type === savedType)) return savedType;
      } catch { /* Use the default destination when browser storage is unavailable. */ }
    }
    return activityItems.find((item) => item.type === "explorer")?.type ?? activityItems[0]?.type ?? "";
  });
  const [mobilePanelId, setMobilePanelId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [layoutMessage, setLayoutMessage] = useState("");
  useEffect(() => {
    if (!layoutMessage || /could not|blocked|unavailable|failed/i.test(layoutMessage)) return;
    const timer = window.setTimeout(() => setLayoutMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [layoutMessage]);
  const [savedLayouts, setSavedLayouts] = useState<SavedWorkbenchLayout[]>(() => readSavedLayouts(customLayoutsKey));
  const activityButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const workbenchRootRef = useRef<HTMLElement | null>(null);
  const contextMenuInvokerRef = useRef<{ panelId: string | null; element: HTMLElement | null }>({ panelId: null, element: null });
  const restoreContextMenuFocus = () => {
    const { panelId, element } = contextMenuInvokerRef.current;
    const currentTab = panelId
      ? workbenchRootRef.current?.querySelector<HTMLElement>(`.dv-tab[data-tab-panel-id="${CSS.escape(panelId)}"]`)
      : null;
    (currentTab ?? element)?.focus();
  };
  const setPresetId = (value: string) => { presetIdRef.current = value; setPresetIdState(value); };
  const sidebarDockedTypes = useMemo(() => {
    const bottomTypes = new Set(definitions.filter((item) => item.activityDock === "bottom").map((item) => item.id));
    return new Set(activityItems.filter((item) => !bottomTypes.has(item.type)).map((item) => item.type));
  }, [activityItems, definitions]);
  const activeSidebarType = sidebarDockedTypes.has(activeType) ? activeType : (sidebarDockedTypes.has("explorer") ? "explorer" : [...sidebarDockedTypes][0] ?? "");
  const activeSidebarDef = definitions.find((def) => def.id === activeSidebarType);
  const supportedTypes = useMemo(() => new Set(definitions.map((definition) => definition.id)), [definitions]);
  const presetById = useMemo(() => new Map(presets.map((preset) => [preset.id, preset])), [presets]);

  const contextValue = useMemo<WorkbenchContextValue>(() => ({
    renderPanel,
    renderGroupActions,
    addPanelToGroup: (groupId) => { catalogTargetGroup.current = groupId; setCatalogQuery(""); setCatalogOpen(true); },
  }), [renderPanel, renderGroupActions]);

  const setPanel = useCallback((placement: WorkbenchPanelPlacement, referenceGroup?: string, viewportDefault = false) => {
    const api = apiRef.current;
    if (!api || !supportedTypes.has(placement.type)) return;
    const position = referenceGroup
      ? { referenceGroup, direction: "within" as const }
      : placement.referencePanelId
        ? { referencePanel: placement.referencePanelId, direction: placement.direction === "within" ? "within" as const : placement.direction ?? "right" }
        : viewportDefault ? { direction: "right" as const } : undefined;
    const panelId = placement.id || makeWorkbenchPanelId(placement.type, ++panelSequence.current);
    const numericSuffix = Number(panelId.split("-").at(-1));
    if (Number.isFinite(numericSuffix)) panelSequence.current = Math.max(panelSequence.current, numericSuffix);
    api.addPanel({ id: panelId, component: "lycium-workbench-panel", title: placement.title, params: { type: placement.type, instanceId: panelId } satisfies WorkbenchPanelParams, renderer: "always", ...(position ? { position } : {}) });
    api.panels.find((panel) => panel.id === panelId)?.api.setActive();
  }, [supportedTypes]);

  const ensureExplorerEdgeGroup = useCallback((api: DockviewApi) => {
    const explorer = api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === "explorer");
    if (!explorer) return;
    const edgeGroupApi = api.getEdgeGroup("left") ?? api.addEdgeGroup("left", {
      id: `${id}-left-activity`,
      initialSize: 230,
      minimumSize: 160,
      collapsedSize: 36,
    });
    edgeGroupApi.setHeaderPosition("top");
    const edgeGroup = api.groups.find((group) => group.api === edgeGroupApi);
    if (edgeGroup && explorer.group.id !== edgeGroup.id) explorer.api.moveTo({ group: edgeGroup, position: "center", skipSetActive: true });
  }, [id]);

  const openDefinition = useCallback((definition: WorkbenchPanelDefinition, preferSidebar = true) => {
    const api = apiRef.current;
    if (!api) return;
    if (preferSidebar && sidebarDockedTypes.has(definition.id) && !window.matchMedia("(max-width: 760px)").matches) {
      setActiveType(definition.id);
      try { window.localStorage.setItem(activityViewKey, definition.id); } catch { /* ignore */ }
      setSidebarOpen(true);
      setCatalogOpen(false);
      catalogTargetGroup.current = null;
      return;
    }
    if (!definition.multiple) {
      const existing = api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === definition.id);
      if (existing) { existing.api.setActive(); setCatalogOpen(false); return; }
    }
    const panelId = makeWorkbenchPanelId(definition.id, ++panelSequence.current);
    const targetGroup = catalogTargetGroup.current;
    catalogTargetGroup.current = null;
    const target = targetGroup ? api.groups.find(group => group.id === targetGroup) : undefined;
    const targetIsViewport = Boolean(target && target.api.location.type === "grid" && !target.element.classList.contains("ly-workbench-sidebar-group"));
    if (targetIsViewport && targetGroup) {
      setPanel({ id: panelId, type: definition.id, title: definition.title }, targetGroup);
      setCatalogOpen(false);
      return;
    }
    // Toolbar and sidebar catalog additions belong in the viewport. Dockview
    // otherwise inserts the new panel into the active Explorer edge group.
    const explorer = api.panels.find(panel => (panel.params as WorkbenchPanelParams).type === "explorer");
    const auxiliaryTypes = new Set(definitions.filter(item => item.activityDock === "bottom").map(item => item.id));
    const auxiliaryIds = new Set<string>();
    for (const placement of presetById.get(defaultPresetId)?.placements ?? []) {
      if (placement.direction === "below" || (placement.referencePanelId && auxiliaryIds.has(placement.referencePanelId))) {
        auxiliaryIds.add(placement.id);
        auxiliaryTypes.add(placement.type);
      }
    }
    const isViewport = (panel: typeof api.panels[number]) => panel.group.api.location.type === "grid"
      && panel.group.id !== explorer?.group.id
      && !panel.group.element.classList.contains("ly-workbench-sidebar-group")
      && panel.group.panels.some(item => !auxiliaryTypes.has((item.params as WorkbenchPanelParams).type));
    const candidates = api.panels.filter(isViewport);
    const reference = candidates.find(panel => panel.id === api.activePanel?.id && panel.group.panels.some(item =>
      ["editor", "preview"].includes((item.params as WorkbenchPanelParams).type)))
      ?? candidates.find(panel => ["editor", "preview"].includes((panel.params as WorkbenchPanelParams).type))
      ?? candidates.find(panel => panel.id === api.activePanel?.id)
      ?? candidates[0];
    setPanel({
      id: panelId,
      type: definition.id,
      title: definition.title,
      ...(reference ? { referencePanelId: reference.id, direction: "within" as const } : {}),
    }, undefined, true);
    setCatalogOpen(false);
  }, [activeSidebarType, activityViewKey, defaultPresetId, definitions, presetById, setPanel, sidebarDockedTypes]);

  const focusActivityDefinition = useCallback((definition: WorkbenchPanelDefinition) => {
    if (sidebarDockedTypes.has(definition.id) && !window.matchMedia("(max-width: 760px)").matches) {
      const viewportPanel = apiRef.current?.panels.find(panel => (panel.params as WorkbenchPanelParams).type === definition.id);
      if (viewportPanel) {
        viewportPanel.api.setActive();
        setCatalogOpen(false);
        return;
      }
      if (sidebarOpen && activeSidebarType === definition.id) {
        setSidebarOpen(false);
      } else {
        setActiveType(definition.id);
        try { window.localStorage.setItem(activityViewKey, definition.id); } catch { /* ignore */ }
        setSidebarOpen(true);
      }
      setCatalogOpen(false);
      catalogTargetGroup.current = null;
      return;
    }
    const api = apiRef.current;
    if (!api) return;
    setActiveType(definition.id);
    try { window.localStorage.setItem(activityViewKey, definition.id); } catch { /* optional preference */ }
    if (definition.activityDock === "bottom") {
      const existing = api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === definition.id);
      if (existing) {
        existing.api.setActive();
        const diagnosticsGroup = api.panels.find(panel => (panel.params as WorkbenchPanelParams).type === "problems")?.group;
        if (existing.group.id === diagnosticsGroup?.id && existing.group.element.getBoundingClientRect().height < 180
          && !existing.group.element.classList.contains("ly-workbench-sidebar-group")) {
          existing.group.api.setSize({ height: definition.id === "terminal" ? 240 : 140 });
        }
      }
      else {
        const problems = api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === "problems");
        const reference = problems ?? api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === "editor") ?? api.panels[0];
        setPanel({ id: makeWorkbenchPanelId(definition.id, ++panelSequence.current), type: definition.id, title: definition.title,
          ...(reference ? { referencePanelId: reference.id, direction: problems ? "within" as const : "below" as const } : {}) });
      }
      setCatalogOpen(false);
      return;
    }
    const dockedTypes = new Set(definitions.filter((item) => item.activityDock === "bottom").map((item) => item.id));
    const activityTypes = new Set(activityItems.filter((item) => !dockedTypes.has(item.type)).map((item) => item.type));
    const getType = (panel: typeof api.panels[number]) => (panel.params as WorkbenchPanelParams).type;
    let target = api.panels.find((panel) => getType(panel) === definition.id);
    let sidebar = api.panels.find((panel) => getType(panel) === "explorer")
      ?? api.panels.find((panel) => activityTypes.has(getType(panel)));
    const nextId = (type: string) => makeWorkbenchPanelId(type, ++panelSequence.current);

    // A custom layout may have closed Explorer. Reuse another existing
    // activity destination if one remains; otherwise restore the Files anchor
    // next to the editor before adding the requested destination.
    if (!sidebar && definition.id === "explorer") {
      const reference = api.panels.find((panel) => getType(panel) === "editor") ?? api.panels[0];
      setPanel({ id: nextId(definition.id), type: definition.id, title: definition.title, ...(reference ? { referencePanelId: reference.id, direction: "left" as const } : {}) });
      sidebar = api.panels.find((panel) => getType(panel) === definition.id);
      target = sidebar;
    } else if (!sidebar && !target) {
      const explorer = definitions.find((candidate) => candidate.id === "explorer");
      const reference = api.panels.find((panel) => getType(panel) === "editor") ?? api.panels[0];
      if (explorer) {
        setPanel({ id: nextId(explorer.id), type: explorer.id, title: explorer.title, ...(reference ? { referencePanelId: reference.id, direction: "left" as const } : {}) });
        sidebar = api.panels.find((panel) => getType(panel) === explorer.id);
      }
    }

    if (!target && sidebar) {
      setPanel({ id: nextId(definition.id), type: definition.id, title: definition.title, referencePanelId: sidebar.id, direction: "within" });
      target = api.panels.find((panel) => getType(panel) === definition.id);
    }
    if (!target) {
      openDefinition(definition);
      return;
    }
    if (sidebar && target.id !== sidebar.id && target.group.id !== sidebar.group.id) {
      const targetId = target.id;
      target.api.moveTo({ group: sidebar.group, position: "center", skipSetActive: true });
      target = api.panels.find((panel) => panel.id === targetId) ?? target;
    }
    if (definition.id === "explorer") ensureExplorerEdgeGroup(api);
    if (target.group.api.isCollapsed()) target.group.api.expand();
    syncActivityGroup(api, activityTypes, sidebarDockedTypes.size > 0 && !window.matchMedia("(max-width: 760px)").matches);
    target.api.setActive();
    setCatalogOpen(false);
    catalogTargetGroup.current = null;
  }, [activeSidebarType, activityItems, activityViewKey, defaultPresetId, definitions, ensureExplorerEdgeGroup, openDefinition, setPanel, sidebarDockedTypes, sidebarOpen]);

  const applyPreset = useCallback((nextPresetId: string, silent = false) => {
    const api = apiRef.current;
    const preset = presetById.get(nextPresetId);
    if (!api || !preset) return;
    const errors = validateWorkbenchPreset(preset, supportedTypes);
    if (errors.length) { setLayoutMessage(errors.join(" ")); return; }
    const previousPreset = presetById.get(presetIdRef.current);
    applyingLayout.current = true;
    const isDesktop = typeof window !== "undefined" && !window.matchMedia("(max-width: 760px)").matches;
    const activePlacements = isDesktop
      ? preset.placements.filter((placement) => !sidebarDockedTypes.has(placement.type))
      : preset.placements;
    const dockingPosition = (direction: WorkbenchPanelPlacement["direction"]) => direction === "above" ? "top" : direction === "below" ? "bottom" : direction === "within" ? "center" : direction ?? "right";
    for (const placement of activePlacements) {
      const sanitized = placement.referencePanelId && !activePlacements.some((p) => p.id === placement.referencePanelId)
        ? { ...placement, referencePanelId: undefined, direction: undefined }
        : placement;
      const existing = api.panels.find((panel) => panel.id === sanitized.id);
      if (!existing) {
        setPanel(sanitized);
        continue;
      }
      if (existing.title !== sanitized.title) existing.api.setTitle(sanitized.title);
      if (sanitized.type === "explorer") continue;
      if (!sanitized.referencePanelId) continue;
      const previousPlacement = previousPreset?.placements.find((candidate) => candidate.id === sanitized.id);
      if (previousPlacement?.referencePanelId === sanitized.referencePanelId && previousPlacement.direction === sanitized.direction) continue;
      const reference = api.panels.find((panel) => panel.id === sanitized.referencePanelId);
      if (!reference) continue;
      const position = dockingPosition(sanitized.direction);
      if (existing.group.id === reference.group.id && position === "center") continue;
      existing.api.moveTo({ group: reference.group, position, skipSetActive: true });
    }
    const visiblePanelIds = new Set(activePlacements.map((placement) => placement.id));
    api.panels.filter((panel) => !visiblePanelIds.has(panel.id)).forEach((panel) => panel.api.close());
    if (!isDesktop && activePlacements.some((placement) => placement.type === "explorer")) ensureExplorerEdgeGroup(api);
    if (preset.id === "default-development") {
      // Size only on explicit preset application, never when restoring a saved layout.
      const sizeDefault = () => {
        const width = api.width;
        const height = api.height;
        if (width < 700 || height < 300) return;
        if (!isDesktop) api.panels.find(p => p.id === "cs-explorer")?.group.api.setSize({ width: Math.min(230, Math.round(width * .2)) });
        const previewWidth = isDesktop ? Math.round(width * .42) : Math.round((width - Math.min(230, width * .2)) * .45);
        api.panels.find(p => p.id === "cs-preview")?.group.api.setSize({ width: previewWidth });
        api.panels.find(p => p.id === "cs-problems")?.group.api.setSize({ height: Math.max(140, Math.round(height * .115)) });
      };
      requestAnimationFrame(sizeDefault);
    }
    if (preset.id === "default-development") api.panels.find(panel => panel.id === "cs-problems")?.api.setActive();
    api.panels.find((panel) => panel.id === activePlacements[0]?.id)?.api.setActive();
    setPresetId(preset.id);
    if (!silent) setLayoutMessage(`${preset.label} layout loaded`);
    requestAnimationFrame(() => { applyingLayout.current = false; savePresetLayout(); });
    function savePresetLayout() {
      try { localStorage.setItem(layoutStorageKey, JSON.stringify({ version: layoutVersion, layout: api!.toJSON(), selectedLayoutId: nextPresetId })); }
      catch { setLayoutMessage("Workspace layout could not be saved in this browser."); }
    }
  }, [ensureExplorerEdgeGroup, presetById, setPanel, setPresetId, supportedTypes, layoutStorageKey, layoutVersion]);

  const restoreSavedLayout = useCallback((savedId: string) => {
    const saved = savedLayouts.find((layout) => layout.id === savedId);
    const api = apiRef.current;
    if (!saved || !api) return;
    if (!isWorkbenchLayoutCompatible(saved.layout, supportedTypes)) {
      setLayoutMessage(`“${saved.label}” uses a panel that is no longer available.`);
      return;
    }
    applyingLayout.current = true;
    try {
      api.fromJSON(saved.layout);
      setPresetId(saved.id);
      setLayoutMessage(`${saved.label} layout loaded`);
    } catch {
      setLayoutMessage(`“${saved.label}” could not be restored. Choose another layout.`);
    } finally {
      window.setTimeout(() => { applyingLayout.current = false; }, 0);
    }
  }, [savedLayouts, setPresetId, supportedTypes]);

  const saveCurrentLayout = useCallback((api: DockviewApi) => {
    if (focusPanelRef.current) return;
    try { localStorage.setItem(layoutStorageKey, JSON.stringify({ version: layoutVersion, layout: api.toJSON(), selectedLayoutId: presetIdRef.current })); }
    catch { setLayoutMessage("Workspace layout could not be saved in this browser."); }
  }, [layoutStorageKey, layoutVersion]);

  const handleReady = useCallback(({ api }: { api: DockviewApi }) => {
    apiRef.current = api;
    setDockviewApi(api);
    let restored = false;
    try {
      const stored = JSON.parse(localStorage.getItem(layoutStorageKey) ?? "null") as { version?: number; layout?: unknown; selectedLayoutId?: string } | null;
      if (stored?.layout && typeof stored.version === "number" && stored.version <= layoutVersion) {
        if (isWorkbenchLayoutCompatible(stored.layout, supportedTypes)) {
          if (stored.version < layoutVersion && stored.selectedLayoutId === defaultPresetId) {
            localStorage.setItem(layoutStorageKey, JSON.stringify({ ...stored, version: layoutVersion }));
          } else {
            const isDesktop = typeof window !== "undefined" && !window.matchMedia("(max-width: 760px)").matches;
            const layoutData = structuredClone(stored.layout) as Record<string, unknown>;
            if (isDesktop && layoutData.edgeGroups && typeof layoutData.edgeGroups === "object") {
              delete (layoutData.edgeGroups as Record<string, unknown>).left;
            }
            api.fromJSON(layoutData as unknown as ReturnType<DockviewApi["toJSON"]>);
            if (isDesktop) {
              for (const panel of [...api.panels]) {
                if (sidebarDockedTypes.has((panel.params as WorkbenchPanelParams).type)) panel.api.close();
              }
              const leftEdge = api.getEdgeGroup("left");
              if (leftEdge) {
                const groupObj = api.groups.find(g => g.api === leftEdge);
                if (groupObj) api.removeGroup(groupObj);
              }
            } else if (stored.selectedLayoutId === defaultPresetId) {
              ensureExplorerEdgeGroup(api);
            }
            const selected = stored.selectedLayoutId;
            setPresetId(selected && (presetById.has(selected) || savedLayouts.some((layout) => layout.id === selected)) ? selected : CUSTOM_LAYOUT);
            if (stored.version < layoutVersion) localStorage.setItem(layoutStorageKey, JSON.stringify({ ...stored, version: layoutVersion }));
            restored = true;
          }
        } else {
          setLayoutMessage("Saved workspace used unavailable panels; the default layout was loaded.");
        }
      }
    } catch { setLayoutMessage("Saved workspace could not be restored; the default layout was loaded."); }
    if (!restored) applyPreset(defaultPresetId, true);
    onLayoutRestored?.();
  }, [applyPreset, defaultPresetId, ensureExplorerEdgeGroup, layoutStorageKey, layoutVersion, onLayoutRestored, presetById, savedLayouts, setPresetId, supportedTypes]);

  useEffect(() => {
    if (!dockviewApi) return;
    const root = workbenchRootRef.current;
    if (!root) return;
    const disableSashKeyboard = enableWorkbenchSashKeyboard(root, dockviewApi);
    const popoutFailure = dockviewApi.onDidOpenPopoutWindowFail(({ reason }) => {
      setLayoutMessage(reason === "blocked" ? "Pop-up blocked. Allow pop-ups for Runium and try again. The panel remains in the workspace."
        : "The panel could not open in a new window. It remains in the workspace.");
    });
    const popoutClose = dockviewApi.onWillClosePopoutWindow(() => {
      setLayoutMessage("Window closed. Its panels returned to the workspace.");
    });
    const dockedTypes = new Set(definitions.filter((item) => item.activityDock === "bottom").map((item) => item.id));
    const activityTypes = new Set(activityItems.filter((item) => !dockedTypes.has(item.type)).map((item) => item.type));
    const isExternalSidebar = sidebarDockedTypes.size > 0 && !window.matchMedia("(max-width: 760px)").matches;
    syncActivityGroup(dockviewApi, activityTypes, isExternalSidebar);
    const layoutSubscription = dockviewApi.onDidLayoutChange(() => {
      syncActivityGroup(dockviewApi, activityTypes, isExternalSidebar);
      if (!focusPanelRef.current && !applyingLayout.current && !window.matchMedia("(max-width: 760px)").matches) { setPresetId(CUSTOM_LAYOUT); saveCurrentLayout(dockviewApi); }
    });
    const activeSubscription = dockviewApi.onDidActivePanelChange((event) => {
      const params = event.panel?.params as WorkbenchPanelParams | undefined;
      if (params && activityItems.some((item) => item.type === params.type) && !(isExternalSidebar && sidebarDockedTypes.has(params.type))) {
        setActiveType(params.type);
        try { window.localStorage.setItem(activityViewKey, params.type); } catch { /* The visible activity state still updates in memory. */ }
      }
      if (window.matchMedia("(max-width: 760px)").matches) setMobilePanelId(event.panel?.id ?? null);
      onActivePanelChange?.(event.panel?.id ?? null, params?.type ?? null);
      if (!applyingLayout.current) saveCurrentLayout(dockviewApi);
    });
    return () => {
      disableSashKeyboard();
      popoutFailure.dispose();
      popoutClose.dispose();
      layoutSubscription.dispose();
      activeSubscription.dispose();
    };
  }, [activityItems, activityViewKey, definitions, dockviewApi, onActivePanelChange, saveCurrentLayout, sidebarDockedTypes]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!dockviewApi || !isMobile) return;
    const panels = dockviewApi.panels;
    if (!panels.length) return;
    const current = panels.find(panel => panel.id === mobilePanelId);
    const active = dockviewApi.activePanel;
    const selected = current ?? (active && panels.includes(active) ? active : panels[0]);
    if (selected.id !== mobilePanelId) setMobilePanelId(selected.id);
    if (selected !== active) selected.api.setActive();
  }, [dockviewApi, isMobile, mobilePanelId, presetId]);


  const selectMobilePanel = (panelId: string) => {
    setMobilePanelId(panelId);
    const panel = apiRef.current?.panels.find(item => item.id === panelId);
    if (!panel) return;
    panel.api.setActive();
  };

  useEffect(() => {
    try { localStorage.setItem(customLayoutsKey, JSON.stringify(savedLayouts)); }
    catch { setLayoutMessage("Saved layouts could not be written to browser storage."); }
  }, [customLayoutsKey, savedLayouts]);

  useEffect(() => {
    const onOpenPanel = (event: Event) => {
      const type = (event as CustomEvent<unknown>).detail;
      if (typeof type !== "string") return;
      const definition = definitions.find((candidate) => candidate.id === type);
      // On small screens, open requested panels as tabs in the active group
      // so split panes remain usable and their controls cannot overlap sashes.
      if (definition && window.matchMedia("(max-width: 760px)").matches) {
        const active = apiRef.current?.activePanel;
        if (active) {
          catalogTargetGroup.current = active.group.id;
          const existing = apiRef.current?.panels.find(panel => (panel.params as WorkbenchPanelParams).type === definition.id);
          if (existing && existing.group.id !== active.group.id) existing.api.moveTo({ group: active.group, position: "center" });
        }
      }
      if (definition) openDefinition(definition);
    };
    window.addEventListener("lycium-workbench-open-panel", onOpenPanel);
    const onRevealEditor = (event: Event) => {
      const api = apiRef.current;
      if (!api) return;
      const target = (event as CustomEvent<string | undefined>).detail;
      const editor = api.panels.find(panel => panel.id === target && (panel.params as WorkbenchPanelParams).type === "editor")
        ?? api.panels.find(panel => (panel.params as WorkbenchPanelParams).type === "editor");
      if (editor) editor.api.setActive();
      else {
        const reference = api.panels.find(panel => (panel.params as WorkbenchPanelParams).type === "problems" && !panel.group.element.classList.contains("ly-workbench-sidebar-group"))
          ?? api.panels.find(panel => !panel.group.element.classList.contains("ly-workbench-sidebar-group"))
          ?? api.panels[0];
        setPanel({ id: makeWorkbenchPanelId("editor", ++panelSequence.current), type: "editor", title: "Editor",
          ...(reference ? { referencePanelId: reference.id, direction: "left" as const } : {}) });
      }
    };
    window.addEventListener("runium-reveal-editor", onRevealEditor);
    const toggleFocus = () => {
      const api = apiRef.current;
      if (!api) return;
      if (focusPanelRef.current) {
        focusPanelRef.current.api.exitMaximized();
        setFocusMode(false);
        requestAnimationFrame(() => { focusPanelRef.current = null; });
        return;
      }
      const active = api.activePanel;
      const editor = active && (active.params as WorkbenchPanelParams).type === "editor" ? active
        : api.panels.find(panel => (panel.params as WorkbenchPanelParams).type === "editor");
      if (!editor) return;
      focusPanelRef.current = editor;
      editor.api.setActive();
      editor.api.maximize();
      setFocusMode(true);
    };
    window.addEventListener("runium-toggle-editor-focus", toggleFocus);
    const onSplitEditor = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!detail || typeof detail !== "object") return;
      const request = detail as { instanceId?: unknown; direction?: unknown };
      if (typeof request.instanceId !== "string" || (request.direction !== "right" && request.direction !== "below")) return;
      const source = apiRef.current?.panels.find((panel) => panel.id === request.instanceId && (panel.params as WorkbenchPanelParams).type === "editor");
      if (!source) return;
      setPanel({ id: makeWorkbenchPanelId("editor", ++panelSequence.current), type: "editor", title: "Editor", referencePanelId: source.id, direction: request.direction });
    };
    window.addEventListener("lycium-workbench-split-editor", onSplitEditor);
    return () => {
      window.removeEventListener("lycium-workbench-open-panel", onOpenPanel);
      window.removeEventListener("runium-reveal-editor", onRevealEditor);
      window.removeEventListener("runium-toggle-editor-focus", toggleFocus);
      window.removeEventListener("lycium-workbench-split-editor", onSplitEditor);
    };
  }, [definitions, openDefinition, setPanel]);

  useEffect(() => {
    if (!dockviewApi || !openPanelRequest || openPanelRequest.projectId !== projectId || handledOpenRequest.current === openPanelRequest.requestId) return;
    const definition = definitions.find((candidate) => candidate.id === openPanelRequest.type);
    if (!definition) return;
    handledOpenRequest.current = openPanelRequest.requestId;
    openDefinition(definition);
  }, [definitions, dockviewApi, openDefinition, openPanelRequest, projectId]);

  const saveNamedLayout = async () => {
    const api = apiRef.current;
    if (!api) return;
    const label = (await studioPrompt("Name this workspace layout"))?.trim();
    if (!label) return;
    const id = `saved-${crypto.randomUUID()}`;
    const layout = api.toJSON();
    const next = [...savedLayouts.filter((item) => item.label.toLowerCase() !== label.toLowerCase()), { id, label, layout }];
    setSavedLayouts(next);
    setPresetId(id);
    setLayoutMessage(`Saved “${label}” layout`);
  };

  const filteredDefinitions = definitions.filter((definition) => {
    const query = catalogQuery.trim().toLowerCase();
    return !query || `${definition.title} ${definition.description} ${definition.keywords.join(" ")}`.toLowerCase().includes(query);
  });
  const selectedSaved = savedLayouts.find((layout) => layout.id === presetId);

  return <WorkbenchContext.Provider value={contextValue}>
    <section
      ref={workbenchRootRef}
      className={`ly-workbench ${focusMode ? "is-editor-focused" : ""} ${className ?? ""}`}
      aria-label={`${id} workspace`}
      onContextMenuCapture={(event) => {
        if (!(event.target instanceof HTMLElement)) return;
        const tab = event.target.closest<HTMLElement>(".dv-tab");
        if (!tab) return;
        contextMenuInvokerRef.current = { panelId: tab.getAttribute("data-tab-panel-id"), element: tab };
        tab.setAttribute("aria-keyshortcuts", "Shift+F10, ContextMenu");
        window.requestAnimationFrame(() => {
          const menu = workbenchRootRef.current?.querySelector<HTMLElement>(".dv-context-menu");
          if (!menu) return;
          const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')];
          items.forEach((item, index) => { item.tabIndex = index === 0 ? 0 : -1; });
          menu.addEventListener("click", () => window.requestAnimationFrame(restoreContextMenuFocus), { once: true });
          items[0]?.focus();
        });
      }}
      onKeyDownCapture={(event) => {
        const target = event.target instanceof HTMLElement ? event.target : null;
        const menu = target?.closest<HTMLElement>(".dv-context-menu");
        if (menu) {
          const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')];
          const activeIndex = items.indexOf(document.activeElement as HTMLElement);
          const focusItem = (index: number) => {
            if (!items.length) return;
            const bounded = (index + items.length) % items.length;
            items.forEach((item, itemIndex) => { item.tabIndex = itemIndex === bounded ? 0 : -1; });
            items[bounded]?.focus();
          };
          if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
            event.preventDefault();
            focusItem(event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : activeIndex + (event.key === "ArrowDown" ? 1 : -1));
            return;
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            items[activeIndex]?.click();
            window.requestAnimationFrame(restoreContextMenuFocus);
            return;
          }
          if (event.key === "Escape") window.requestAnimationFrame(restoreContextMenuFocus);
        }
        const requestsContextMenu = event.key === "ContextMenu" || (event.shiftKey && event.key === "F10");
        if (!requestsContextMenu || !target) return;
        const tab = target.closest<HTMLElement>(".dv-tab");
        if (!tab) return;
        event.preventDefault();
        const bounds = tab.getBoundingClientRect();
        tab.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: bounds.left + Math.min(bounds.width / 2, 24),
          clientY: bounds.bottom,
        }));
      }}
    >
      <aside className="ly-workbench-left">
        {activityItems.length > 0 && <nav className="ly-workbench-activity" role="toolbar" aria-label="Workspace views" aria-orientation="vertical" data-active-panel-type={sidebarOpen ? activeSidebarType : activeType}>
          {activityItems.map((item, index) => {
            const isSidebarItem = sidebarDockedTypes.has(item.type);
            const pressed = isSidebarItem ? (sidebarOpen && activeSidebarType === item.type) : (activeType === item.type);
            return <button
              type="button"
              key={item.type}
              ref={(element) => { activityButtonRefs.current[index] = element; }}
              tabIndex={pressed || (!activeType && index === 0) ? 0 : -1}
              aria-label={item.label}
              aria-pressed={pressed}
              title={item.tooltip ?? item.label}
              onKeyDown={(event) => {
                const next = event.key === "Home" ? 0 : event.key === "End" ? activityItems.length - 1
                  : event.key === "ArrowDown" ? (index + 1) % activityItems.length
                    : event.key === "ArrowUp" ? (index - 1 + activityItems.length) % activityItems.length : -1;
                if (next < 0) return;
                event.preventDefault();
                activityButtonRefs.current[next]?.focus();
              }}
              onClick={() => { const definition = definitions.find((entry) => entry.id === item.type); if (definition) focusActivityDefinition(definition); }}
            ><span aria-hidden="true">{item.icon}</span></button>;
          })}
        </nav>}
        {!isMobile && sidebarOpen && activeSidebarType && (
          <>
            <div className="ly-workbench-sidebar-pane" style={{ width: sidebarWidth }}>
              <header className="ly-workbench-sidebar-header">
                <span>{activeSidebarDef?.title ?? "Files"}</span>
                <button type="button" className="ly-workbench-group-tool" aria-label="Collapse sidebar" title="Collapse sidebar" onClick={() => setSidebarOpen(false)}><PanelLeftClose size={13} /></button>
              </header>
              <div className="ly-workbench-sidebar-body ly-workbench-sidebar-panel" data-workbench-panel-type={activeSidebarType} data-workbench-instance={`sidebar-${activeSidebarType}`}>
                {renderPanel({ type: activeSidebarType, instanceId: `sidebar-${activeSidebarType}`, visible: true, onClose: () => setSidebarOpen(false) })}
              </div>
            </div>
            <div
              className="ly-workbench-sidebar-sash"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize sidebar"
              aria-valuemin={160}
              aria-valuemax={480}
              aria-valuenow={sidebarWidth}
              tabIndex={0}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                sidebarResizeRef.current = { startX: event.clientX, startWidth: sidebarWidth };
              }}
              onPointerMove={(event) => {
                const drag = sidebarResizeRef.current;
                if (!drag) return;
                setSidebarWidth(Math.max(160, Math.min(480, drag.startWidth + event.clientX - drag.startX)));
              }}
              onPointerUp={() => { sidebarResizeRef.current = null; }}
              onPointerCancel={() => { sidebarResizeRef.current = null; }}
              onKeyDown={(event) => {
                const step = event.shiftKey ? 32 : 12;
                if (event.key === "ArrowLeft") setSidebarWidth((w) => Math.max(160, w - step));
                if (event.key === "ArrowRight") setSidebarWidth((w) => Math.min(480, w + step));
              }}
            />
          </>
        )}
      </aside>
      <div className="ly-workbench-main">
        <header className="ly-workbench-toolbar">
          <div className="ly-workbench-toolbar-start">
            <label className="ly-workbench-layout-label">
              <RuniumSelect aria-label="Workspace layout" value={presetId} onChange={(event) => presetById.has(event.target.value) ? applyPreset(event.target.value) : restoreSavedLayout(event.target.value)}>
                {presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
                {savedLayouts.map((layout) => <option key={layout.id} value={layout.id}>{layout.label}</option>)}
                {!presetById.has(presetId) && !selectedSaved && <option value={CUSTOM_LAYOUT}>Custom layout</option>}
              </RuniumSelect>
            </label>
          </div>
          <div className="ly-workbench-toolbar-end">
            {toolbarActions}
            {focusMode && <button type="button" className="ly-workbench-toolbar-button" onClick={() => window.dispatchEvent(new Event("runium-toggle-editor-focus"))}>Exit editor focus</button>}
            {layoutMessage && <span role="status" className="ly-workbench-status">{layoutMessage}</span>}
            <button type="button" aria-label="Add panel" className="ly-workbench-toolbar-button ly-workbench-add" onClick={() => { catalogTargetGroup.current = null; setCatalogQuery(""); setCatalogOpen(true); }}><Plus size={15} /><span>Add panel</span></button>
          </div>
        </header>
        <div className="ly-workbench-canvas">
          {isMobile && dockviewApi && <nav className="ly-workbench-mobile-panes" aria-label="Workspace panes">
            <label><span>Panel</span>
              <select aria-label="Workspace panel" value={mobilePanelId ?? ""} onChange={event => selectMobilePanel(event.target.value)}>
                {dockviewApi.panels.map(panel => <option key={panel.id} value={panel.id}>{panel.title}</option>)}
              </select>
            </label>
          </nav>}
          <DockviewReact
            components={{ "lycium-workbench-panel": PanelContent }}
            defaultTabComponent={WorkbenchTab}
            rightHeaderActionsComponent={GroupPanelActions}
            onReady={handleReady}
            popoutUrl={popoutUrl}
            className="lycium-dockview-theme"
            defaultRenderer="always"
            proportionalLayout
            dndStrategy="pointer"
            getTabContextMenuItems={({ panel, group }) => [
              "close",
              "closeOthers",
              "closeAll",
              "separator",
              { label: "Move to new group on the left", action: () => { panel.api.moveTo({ group, position: "left" }); setLayoutMessage(`${panel.title ?? "Panel"} moved to a new group on the left.`); } },
              { label: "Move to new group on the right", action: () => { panel.api.moveTo({ group, position: "right" }); setLayoutMessage(`${panel.title ?? "Panel"} moved to a new group on the right.`); } },
              { label: "Move to new group above", action: () => { panel.api.moveTo({ group, position: "top" }); setLayoutMessage(`${panel.title ?? "Panel"} moved to a new group above.`); } },
              { label: "Move to new group below", action: () => { panel.api.moveTo({ group, position: "bottom" }); setLayoutMessage(`${panel.title ?? "Panel"} moved to a new group below.`); } },
              "separator",
              "maximize",
              "float",
              "popout",
            ]}
          />
        </div>
      </div>
      {catalogOpen && <div className="ly-workbench-catalog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCatalogOpen(false); }}>
        <section className="ly-workbench-catalog" role="dialog" aria-modal="true" aria-label="Add a workspace panel" onKeyDown={(event) => {
          if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setCatalogOpen(false); return; }
          if (event.key !== "Tab") return;
          const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)"));
          const first = controls[0], last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }}>
          <header><div><strong>Add panel</strong><span>Open another view in this workspace.</span></div><button type="button" aria-label="Close panel catalog" onClick={() => setCatalogOpen(false)}><X size={16} /></button></header>
          <label className="ly-workbench-catalog-search"><Search size={15} /><input ref={catalogSearchRef} type="search" value={catalogQuery} onChange={(event) => setCatalogQuery(event.target.value)} placeholder="Search panels…" aria-label="Search panels" /></label>
          <div className="ly-workbench-catalog-list">{filteredDefinitions.map((definition) => <button type="button" key={definition.id} onClick={() => openDefinition(definition, false)}><span><strong>{definition.title}</strong><small>{definition.description}</small></span><Plus size={15} /></button>)}{!filteredDefinitions.length && <p>No matching panels.</p>}</div>
        </section>
      </div>}
    </section>
  </WorkbenchContext.Provider>;
}
