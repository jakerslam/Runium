import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, FolderTree } from "lucide-react";
import { FileIcon } from "./CodeStudioFileIcon";
import type { SandboxProject } from "./codePlaygroundHelpers";

export function SimpleDevFilePicker({ file, recent, panelNumber, onSelect, onBrowse }: {
  file?: SandboxProject["files"][number];
  recent: SandboxProject["files"];
  panelNumber: number;
  onSelect: (id: string) => void;
  onBrowse: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    root.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const close = () => { setOpen(false); trigger.current?.focus(); };
  return <div className="cs-simple-picker" ref={root} onKeyDown={event => {
    if (!open) return;
    if (event.key === "Escape") { event.preventDefault(); close(); }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const items = [...root.current!.querySelectorAll<HTMLButtonElement>("[role=menuitem]")];
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  }}>
    <button ref={trigger} type="button" className="cs-simple-picker-trigger" aria-label={"Select file for panel " + panelNumber + ": " + (file?.name.split("/").at(-1) ?? "Select file")}
      aria-haspopup="menu" aria-expanded={open} title={file?.name} onClick={() => {
        const rect = trigger.current!.getBoundingClientRect();
        setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 250)), top: Math.min(rect.bottom + 4, Math.max(8, window.innerHeight - 300)) });
        setOpen(!open);
      }}>
      {file && <FileIcon name={file.name}/>}<span>{file?.name.split("/").at(-1) ?? "Select file"}</span><ChevronDown size={14}/>
    </button>
    {open && <div className="cs-simple-picker-menu" style={position} role="menu" aria-label="Recent files">
      <small>Recent files</small>
      {recent.map(item => <button key={item.id} type="button" role="menuitem" onClick={() => { onSelect(item.id); close(); }}>
        <FileIcon name={item.name}/><span>{item.name}</span>{file?.id === item.id && <span aria-label="Selected">✓</span>}
      </button>)}
      <button type="button" role="menuitem" onClick={() => { setOpen(false); onBrowse(); }}><FolderTree size={16}/> Browse all files</button>
    </div>}
  </div>;
}
