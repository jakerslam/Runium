"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Folder } from "lucide-react";
import { createPortal } from "react-dom";
import { FileIcon } from "./CodeStudioFileIcon";
import type { IdeFile } from "./codePlaygroundHelpers";

export function EditorBreadcrumbs({ file, files, onOpen }: { file: IdeFile; files: IdeFile[]; onOpen: (id: string) => void }) {
  const [directory, setDirectory] = useState<string | null>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const trigger = useRef<HTMLButtonElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const parts = file.name.split("/");
  const parent = parts.slice(0, -1).join("/");
  const entries = useMemo(() => {
    if (directory === null) return [];
    const prefix = directory ? directory + "/" : "";
    const children = new Map<string, { name: string; path: string; fileId?: string }>();
    for (const item of files) {
      if (!item.name.startsWith(prefix)) continue;
      const relative = item.name.slice(prefix.length);
      if (!relative) continue;
      const slash = relative.indexOf("/");
      const name = slash < 0 ? relative : relative.slice(0, slash);
      const path = prefix + name;
      children.set(path, { name, path, fileId: slash < 0 ? item.id : undefined });
    }
    return [...children.values()].sort((a, b) => Number(Boolean(a.fileId)) - Number(Boolean(b.fileId)) || a.name.localeCompare(b.name));
  }, [directory, files]);
  useEffect(() => {
    if (directory === null) return;
    popup.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!popup.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setDirectory(null);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setDirectory(null); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", close);
    function close() { setDirectory(null); }
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", key); window.removeEventListener("resize", close); };
  }, [directory]);
  const show = (path: string, button: HTMLButtonElement) => {
    trigger.current = button;
    const rect = button.getBoundingClientRect();
    setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 280)), top: Math.min(rect.bottom + 3, Math.max(8, window.innerHeight - 260)) });
    setDirectory(directory === path ? null : path);
  };
  const crumbs = [{ label: "Project", path: "" }, ...parts.slice(0, -1).map((label, index) => ({ label, path: parts.slice(0, index + 1).join("/") })), { label: parts.at(-1) ?? file.name, path: parent }];
  return <nav className="cp-editor-breadcrumbs" aria-label="File path">
    {crumbs.map((crumb, index) => <span className="cp-editor-crumb" key={index}>
      {index > 0 && <ChevronRight size={12} aria-hidden="true" />}
      <button type="button" title={index === crumbs.length - 1 ? file.name : crumb.path || "Project root"} aria-current={index === crumbs.length - 1 ? "page" : undefined}
        aria-expanded={directory === crumb.path && trigger.current?.textContent === crumb.label} onClick={event => show(crumb.path, event.currentTarget)}>{crumb.label}</button>
    </span>)}
    {directory !== null && createPortal(<div ref={popup} className="cp-breadcrumb-popup" role="dialog" aria-label={`Browse ${directory || "project root"}`} style={position}>
      <strong>{directory || "Project root"}</strong>
      {directory && <button type="button" onClick={() => setDirectory(directory.split("/").slice(0, -1).join("/"))}>↑ Parent folder</button>}
      {entries.length ? entries.map(entry => <button type="button" key={entry.path} onClick={() => {
        if (!entry.fileId) { setDirectory(entry.path); return; }
        onOpen(entry.fileId); setDirectory(null); trigger.current?.focus();
      }}>{entry.fileId ? <FileIcon name={entry.name} /> : <Folder size={14} aria-hidden="true" />}<span>{entry.name}</span></button>) : <span>No files</span>}
    </div>, trigger.current?.closest(".cp-ide") ?? document.body)}
  </nav>;
}
