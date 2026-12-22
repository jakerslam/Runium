"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Columns2, Rows2, X } from "lucide-react";
import type { IdeFile } from "./codePlaygroundHelpers";
import { CodeStudioEditorSurface } from "./CodeStudioEditorSurface";
import { FileIcon } from "./CodeStudioFileIcon";

export interface EditorNavigationRequest {
  sequence: number;
  fileId: string;
  targetInstanceId: string;
}

interface Props {
  projectId: string;
  instanceId: string;
  files: IdeFile[];
  initialFileId: string;
  navigation: EditorNavigationRequest | null;
  onRegister: (instanceId: string, fileId: string) => void;
  onUnregister: (instanceId: string) => void;
  onFocus: (instanceId: string) => void;
  onActiveFileChange: (instanceId: string, fileId: string) => void;
  onGroupStateChange: (instanceId: string, fileId: string) => void;
  onSplit: (instanceId: string, direction: "right" | "below") => void;
  onMove: (targetInstanceId: string, fileId: string) => void;
  onOpenInGroup: (targetInstanceId: string, fileId: string) => void;
  getOtherGroups: (instanceId: string) => string[];
  isDirty: (file: IdeFile) => boolean;
  renderEditor: (file: IdeFile, editorInstanceId: string, isActive: boolean) => React.ReactNode;
}

function readEditorGroupState(projectId: string, instanceId: string, files: IdeFile[], initialFileId: string) {
  const textFiles = files.filter((file) => !file.content.startsWith("data:"));
  const fallback = textFiles.find((file) => file.id === initialFileId)?.id ?? textFiles[0]?.id ?? "";
  try {
    const saved = JSON.parse(localStorage.getItem(`runium.editor-group.v1:${projectId}:${instanceId}`) ?? "null") as { version?: unknown; openFileIds?: unknown; activeFileId?: unknown } | null;
    const available = new Set(textFiles.map((file) => file.id));
    const openFileIds = saved?.version === 1 && Array.isArray(saved.openFileIds)
      ? [...new Set(saved.openFileIds.filter((id): id is string => typeof id === "string" && available.has(id)))] : [];
    const activeFileId = typeof saved?.activeFileId === "string" && openFileIds.includes(saved.activeFileId) ? saved.activeFileId : fallback;
    const restored = saved?.version === 1 && Array.isArray(saved.openFileIds);
    return { openFileIds: restored ? openFileIds : fallback ? [fallback] : [], activeFileId: restored ? (openFileIds.includes(activeFileId) ? activeFileId : openFileIds[0] ?? "") : fallback };
  } catch { return { openFileIds: fallback ? [fallback] : [], activeFileId: fallback }; }
}

export function CodeStudioEditorGroup({ projectId, instanceId, files, initialFileId, navigation, onRegister, onUnregister, onFocus, onActiveFileChange, onGroupStateChange, onSplit, onMove, onOpenInGroup, getOtherGroups, isDirty, renderEditor }: Props) {
  const availableIds = useMemo(() => new Set(files.map((file) => file.id)), [files]);
  const [initialState] = useState(() => readEditorGroupState(projectId, instanceId, files, initialFileId));
  const [openFileIds, setOpenFileIds] = useState<string[]>(initialState.openFileIds);
  const [activeFileId, setActiveFileId] = useState(initialState.activeFileId);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const closedTabs = useRef<string[]>([]);
  const [menu, setMenu] = useState<{ fileId: string; x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const dragType = "application/x-runium-editor-tab";
  const lastNavigationSequenceRef = useRef(0);
  const activeFile = files.find((file) => file.id === activeFileId && !file.content.startsWith("data:"));
  const persistState = (nextOpenFileIds: string[], nextActiveFileId: string) => {
    try { localStorage.setItem(`runium.editor-group.v1:${projectId}:${instanceId}`, JSON.stringify({ version: 1, openFileIds: nextOpenFileIds, activeFileId: nextActiveFileId })); }
    catch { /* Tabs still work when browser storage is unavailable. */ }
  };

  useEffect(() => {
    onRegister(instanceId, activeFileId);
    return () => onUnregister(instanceId);
  }, [instanceId, onRegister, onUnregister]);

  useEffect(() => {
    try { localStorage.setItem(`runium.editor-group.v1:${projectId}:${instanceId}`, JSON.stringify({ version: 1, openFileIds, activeFileId })); }
    catch { /* Tabs still work when browser storage is unavailable. */ }
  }, [activeFileId, instanceId, openFileIds, projectId]);

  useEffect(() => { onGroupStateChange(instanceId, activeFileId); }, [instanceId, activeFileId, onGroupStateChange]);

  useEffect(() => {
    tabButtonRefs.current.get(activeFileId)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeFileId, openFileIds]);

  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector("button")?.focus();
    const dismiss = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenu(null); };
    window.addEventListener("pointerdown", dismiss);
    return () => window.removeEventListener("pointerdown", dismiss);
  }, [menu]);

  useEffect(() => {
    setOpenFileIds((current) => current.filter((id) => availableIds.has(id)));
    if (activeFileId && !availableIds.has(activeFileId)) setActiveFileId(openFileIds.find(id => availableIds.has(id)) ?? "");
  }, [activeFileId, availableIds, files]);

  useEffect(() => {
    if (!navigation || navigation.targetInstanceId !== instanceId || navigation.sequence <= lastNavigationSequenceRef.current || !availableIds.has(navigation.fileId)) return;
    lastNavigationSequenceRef.current = navigation.sequence;
    setOpenFileIds((current) => current.includes(navigation.fileId) ? current : [...current, navigation.fileId]);
    setActiveFileId(navigation.fileId);
    onActiveFileChange(instanceId, navigation.fileId);
  }, [availableIds, instanceId, navigation, onActiveFileChange]);

  const selectFile = (fileId: string) => {
    const nextOpenFileIds = openFileIds.includes(fileId) ? openFileIds : [...openFileIds, fileId];
    setOpenFileIds(nextOpenFileIds);
    setActiveFileId(fileId);
    persistState(nextOpenFileIds, fileId);
    onFocus(instanceId);
    onActiveFileChange(instanceId, fileId);
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, fileId: string) => {
    const tabFileIds = openFileIds;
    if (!tabFileIds.length) return;
    const currentIndex = tabFileIds.indexOf(fileId);
    if (event.altKey && event.shiftKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      const destination = Math.max(0, Math.min(tabFileIds.length - 1, currentIndex + (event.key === "ArrowLeft" ? -1 : 1)));
      if (destination === currentIndex) return;
      const next = [...openFileIds];
      const [moved] = next.splice(currentIndex, 1);
      next.splice(destination, 0, moved!);
      setOpenFileIds(next);
      persistState(next, activeFileId);
      requestAnimationFrame(() => tabButtonRefs.current.get(fileId)?.focus());
      return;
    }
    const nextIndex = event.key === "ArrowRight" ? (currentIndex + 1) % tabFileIds.length
      : event.key === "ArrowLeft" ? (currentIndex - 1 + tabFileIds.length) % tabFileIds.length
        : event.key === "Home" ? 0 : event.key === "End" ? tabFileIds.length - 1 : -1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const nextFileId = tabFileIds[nextIndex]!;
    selectFile(nextFileId);
    tabButtonRefs.current.get(nextFileId)?.focus();
  };

  const closeFile = (fileId: string) => {
    if (!openFileIds.includes(fileId)) return;
    closedTabs.current.push(fileId);
    const closedIndex = openFileIds.indexOf(fileId);
    const next = openFileIds.filter((id) => id !== fileId);
    setOpenFileIds(next);
    const nextActive = activeFileId === fileId ? next[Math.min(closedIndex, next.length - 1)] ?? "" : activeFileId;
    persistState(next, nextActive);
    if (activeFileId === fileId) {
      setActiveFileId(nextActive);
      if (nextActive) onActiveFileChange(instanceId, nextActive);
      requestAnimationFrame(() => {
        if (nextActive) tabButtonRefs.current.get(nextActive)?.focus();
        else tabListRef.current?.focus();
      });
    }
  };

  const closeMany = (ids: string[]) => {
    closedTabs.current.push(...ids);
    const next = openFileIds.filter(id => !ids.includes(id));
    const nextActive = next.includes(activeFileId) ? activeFileId : next.at(-1) ?? "";
    setOpenFileIds(next);
    setActiveFileId(nextActive);
    persistState(next, nextActive);
    if (nextActive !== activeFileId) onActiveFileChange(instanceId, nextActive);
    setMenu(null);
    requestAnimationFrame(() => (tabButtonRefs.current.get(nextActive) ?? tabListRef.current)?.focus());
  };

  const reopen = () => {
    let id: string | undefined;
    while ((id = closedTabs.current.pop())) {
      if (availableIds.has(id) && !openFileIds.includes(id)) { selectFile(id); break; }
    }
    setMenu(null);
  };

  useEffect(() => {
    const removeMoved = (event: Event) => {
      const detail = (event as CustomEvent<{ instanceId: string; fileId: string; projectId: string }>).detail;
      if (detail.projectId !== projectId || detail.instanceId !== instanceId) return;
      const next = openFileIds.filter(id => id !== detail.fileId);
      const nextActive = activeFileId === detail.fileId ? next.at(-1) ?? "" : activeFileId;
      setOpenFileIds(next);
      setActiveFileId(nextActive);
      persistState(next, nextActive);
    };
    window.addEventListener("runium-editor-tab-moved", removeMoved);
    return () => window.removeEventListener("runium-editor-tab-moved", removeMoved);
  }, [activeFileId, instanceId, openFileIds, projectId]);

  const moveTab = (fileId: string, targetFileId: string) => {
    const from = openFileIds.indexOf(fileId);
    const to = openFileIds.indexOf(targetFileId);
    if (from < 0 || to < 0 || from === to) return;
    const next = [...openFileIds];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved!);
    setOpenFileIds(next);
    persistState(next, activeFileId);
  };

  return <div className="cp-editor-pane cp-dock-panel" data-workbench-instance={instanceId} onFocusCapture={() => onFocus(instanceId)} onKeyDown={event => {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "t" && closedTabs.current.length) {
      event.preventDefault(); event.stopPropagation(); reopen();
    }
  }}>
    <div className="cp-tabs-bar">
      <div ref={tabListRef} className="cp-tabs-list" role="group" aria-label="Open files" tabIndex={-1} onDragOver={event => { if (event.dataTransfer.types.includes(dragType)) event.preventDefault(); }} onDrop={event => {
        event.preventDefault();
        try {
          const source = JSON.parse(event.dataTransfer.getData(dragType)) as { fileId: string; instanceId: string; projectId: string };
          if (source.projectId === projectId && source.instanceId !== instanceId) { selectFile(source.fileId); onMove(source.instanceId, source.fileId); }
        } catch { /* Ignore unrelated drops. */ }
      }}>
        {openFileIds.map((fileId) => files.find((file) => file.id === fileId)).filter((file): file is IdeFile => Boolean(file && !file.content.startsWith("data:"))).map((file) => <div key={file.id} className="cp-tab-item" draggable onDragStart={(event) => { event.dataTransfer.setData(dragType, JSON.stringify({ fileId: file.id, instanceId, projectId })); event.dataTransfer.effectAllowed = "move"; }} onDragOver={(event) => { if (event.dataTransfer.types.includes(dragType)) event.preventDefault(); }} onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          try {
            const source = JSON.parse(event.dataTransfer.getData(dragType)) as { fileId: string; instanceId: string; projectId: string };
            if (source.projectId !== projectId) return;
            if (source.instanceId === instanceId) moveTab(source.fileId, file.id);
            else { selectFile(source.fileId); onMove(source.instanceId, source.fileId); }
          } catch { /* Ignore unrelated drops. */ }
        }}>
          <button ref={(element) => { if (element) tabButtonRefs.current.set(file.id, element); else tabButtonRefs.current.delete(file.id); }} className={`cp-tab ${activeFileId === file.id ? "is-active" : ""}`} type="button" aria-pressed={activeFileId === file.id} aria-label={file.name} title={file.name} tabIndex={activeFileId === file.id ? 0 : -1} onClick={() => selectFile(file.id)} onContextMenu={(event) => { event.preventDefault(); setMenu({ fileId: file.id, x: event.clientX, y: event.clientY }); }} onKeyDown={(event) => {
            if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
              event.preventDefault(); const rect = event.currentTarget.getBoundingClientRect(); setMenu({ fileId: file.id, x: rect.left, y: rect.bottom });
            } else handleTabKeyDown(event, file.id);
          }}>
            <FileIcon name={file.name} /><span className="cp-tab-name">{file.name}</span>
            {isDirty(file) && <span className="cp-tab-dirty" aria-label="Unsaved changes">●</span>}
          </button>
          <button className="cp-tab-close" type="button" onClick={() => closeFile(file.id)} title={`Close ${file.name}`} aria-label={`Close ${file.name}`}><X size={12} /></button>
        </div>)}
      </div>
      <div className="cp-tab-split-actions" role="group" aria-label="Split editor">
        <button type="button" onClick={() => onSplit(instanceId, "right")} title="Split editor right" aria-label="Split editor right"><Columns2 size={14} /></button>
        <button type="button" onClick={() => onSplit(instanceId, "below")} title="Split editor down" aria-label="Split editor down"><Rows2 size={14} /></button>
      </div>
    </div>
    {menu && createPortal(<div ref={menuRef} className="cp-editor-tab-menu" role="menu" aria-label="Editor tab actions" style={{ left: Math.min(menu.x, window.innerWidth - 190), top: Math.min(menu.y, window.innerHeight - 190) }} onKeyDown={event => {
      if (event.key === "Escape") { setMenu(null); tabButtonRefs.current.get(menu.fileId)?.focus(); }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault(); const buttons = [...(menuRef.current?.querySelectorAll("button") ?? [])];
        buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + (event.key === "ArrowDown" ? 1 : buttons.length - 1)) % buttons.length]?.focus();
      }
    }}>
      <button role="menuitem" onClick={() => { closeFile(menu.fileId); setMenu(null); }}>Close tab</button>
      <button role="menuitem" onClick={() => closeMany(openFileIds.filter(id => id !== menu.fileId))}>Close other tabs</button>
      <button role="menuitem" onClick={() => closeMany(openFileIds.slice(openFileIds.indexOf(menu.fileId) + 1))}>Close tabs to the right</button>
      <button role="menuitem" onClick={() => closeMany(openFileIds)}>Close all tabs</button>
      <button role="menuitem" disabled={!closedTabs.current.length} onClick={reopen}>Reopen closed tab</button>
      {getOtherGroups(instanceId).map((group, index) => <button key={group} role="menuitem" onClick={() => {
        onOpenInGroup(group, menu.fileId); onMove(instanceId, menu.fileId); setMenu(null);
      }}>Move to editor group {index + 1}</button>)}
    </div>, document.body)}
    {!activeFile || openFileIds.length === 0 ? <div className="cp-editor-empty">Select a file from Explorer to start editing</div>
      : activeFile.content.startsWith("data:") ? <div className="cp-editor-empty">Select a text file from Explorer to edit it.</div>
        : <CodeStudioEditorSurface>{renderEditor(activeFile, `${instanceId}:${activeFile.id}`, true)}</CodeStudioEditorSurface>}
  </div>;
}
