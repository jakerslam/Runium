"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { IdeFile } from "./codePlaygroundHelpers";

export interface EditorNavigationRequest {
  sequence: number;
  fileId: string;
  targetInstanceId: string;
}

interface Props {
  instanceId: string;
  files: IdeFile[];
  initialFileId: string;
  navigation: EditorNavigationRequest | null;
  onRegister: (instanceId: string) => void;
  onUnregister: (instanceId: string) => void;
  onFocus: (instanceId: string) => void;
  onActiveFileChange: (instanceId: string, fileId: string) => void;
  isDirty: (file: IdeFile) => boolean;
  renderEditor: (file: IdeFile, editorInstanceId: string, isActive: boolean) => React.ReactNode;
}

export function CodeStudioEditorGroup({ instanceId, files, initialFileId, navigation, onRegister, onUnregister, onFocus, onActiveFileChange, isDirty, renderEditor }: Props) {
  const availableIds = useMemo(() => new Set(files.map((file) => file.id)), [files]);
  const [openFileIds, setOpenFileIds] = useState<string[]>(() => availableIds.has(initialFileId) ? [initialFileId] : files[0] ? [files[0].id] : []);
  const [activeFileId, setActiveFileId] = useState(() => availableIds.has(initialFileId) ? initialFileId : files[0]?.id ?? "");
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const activeFile = files.find((file) => file.id === activeFileId) ?? files[0];

  useEffect(() => { onRegister(instanceId); return () => onUnregister(instanceId); }, [instanceId, onRegister, onUnregister]);

  useEffect(() => {
    setOpenFileIds((current) => current.filter((id) => availableIds.has(id)));
    if (!availableIds.has(activeFileId)) setActiveFileId(files[0]?.id ?? "");
  }, [activeFileId, availableIds, files]);

  useEffect(() => {
    if (!navigation || navigation.targetInstanceId !== instanceId || !availableIds.has(navigation.fileId)) return;
    setOpenFileIds((current) => current.includes(navigation.fileId) ? current : [...current, navigation.fileId]);
    setActiveFileId(navigation.fileId);
    onActiveFileChange(instanceId, navigation.fileId);
  }, [availableIds, instanceId, navigation, onActiveFileChange]);

  const selectFile = (fileId: string) => {
    setOpenFileIds((current) => current.includes(fileId) ? current : [...current, fileId]);
    setActiveFileId(fileId);
    onFocus(instanceId);
    onActiveFileChange(instanceId, fileId);
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, fileId: string) => {
    const tabFileIds = files.filter((file) => openFileIds.includes(file.id) && !file.content.startsWith("data:")).map((file) => file.id);
    if (!tabFileIds.length) return;
    const currentIndex = tabFileIds.indexOf(fileId);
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
    const next = openFileIds.filter((id) => id !== fileId);
    setOpenFileIds(next);
    if (activeFileId === fileId) {
      const nextActive = next.at(-1) ?? "";
      setActiveFileId(nextActive);
      if (nextActive) onActiveFileChange(instanceId, nextActive);
      requestAnimationFrame(() => {
        if (nextActive) tabButtonRefs.current.get(nextActive)?.focus();
        else tabListRef.current?.focus();
      });
    }
  };

  return <div className="cp-editor-pane cp-dock-panel" data-workbench-instance={instanceId} onFocusCapture={() => onFocus(instanceId)}>
    <div className="cp-tabs-bar">
      <div ref={tabListRef} className="cp-tabs-list" role="tablist" aria-label="Open files" tabIndex={-1}>
        {files.filter((file) => openFileIds.includes(file.id) && !file.content.startsWith("data:")).map((file) => <button key={file.id} ref={(element) => { if (element) tabButtonRefs.current.set(file.id, element); else tabButtonRefs.current.delete(file.id); }} className={`cp-tab ${activeFileId === file.id ? "is-active" : ""}`} type="button" role="tab" tabIndex={activeFileId === file.id ? 0 : -1} aria-selected={activeFileId === file.id} onClick={() => selectFile(file.id)} onKeyDown={(event) => handleTabKeyDown(event, file.id)}>
          <span>{file.name}</span>
          {isDirty(file) && <span className="cp-tab-dirty" aria-label="Unsaved changes">●</span>}
        </button>)}
      </div>
      {activeFile && openFileIds.length > 0 && <button className="cp-tab-close-active" type="button" onClick={() => closeFile(activeFile.id)} title={`Close ${activeFile.name}`} aria-label={`Close ${activeFile.name}`}><X size={12} /></button>}
    </div>
    {!activeFile || openFileIds.length === 0 ? <div className="cp-editor-empty">Select a file from Explorer to start editing</div>
      : activeFile.content.startsWith("data:") ? <div className="cp-editor-empty">Select a text file from Explorer to edit it.</div>
        : <div className="cp-editor-body"><div className="cp-editor-surface">{renderEditor(activeFile, `${instanceId}:${activeFile.id}`, true)}</div></div>}
  </div>;
}
