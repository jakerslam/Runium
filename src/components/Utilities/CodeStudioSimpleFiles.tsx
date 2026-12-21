import { useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { studioConfirm } from "./RuniumDialog";

export type SimpleFileOperation = "file" | "folder" | "move" | "copy" | "delete";

export function CodeStudioSimpleFiles({ project, onSelect, onOperation }: {
  project: SandboxProject;
  onSelect: (id: string) => void;
  onOperation: (operation: SimpleFileOperation, path: string, destination?: string) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [path, setPath] = useState("");
  const [selected, setSelected] = useState("");
  const [destination, setDestination] = useState("");
  const paths = [...new Set([...(project.folders ?? []), ...project.files.map(f => f.name)])].sort();
  const perform = async (operation: SimpleFileOperation, source: string, target?: string) => {
    if (!source.trim()) return;
    if (operation === "delete" && !await studioConfirm("Delete this path and its contents?", "Delete path")) return;
    if (onOperation(operation, source.trim(), target?.trim())) {
      setPath(""); setDestination(""); setSelected("");
      if (operation === "file") setOpen(false);
    }
  };
  return <div className="cs-simple-files">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Files <span>{project.files.length}</span></button>
    {open && <section className="cs-simple-file-menu" aria-label="Project files">
      <header><strong>Project files</strong><button type="button" onClick={() => setOpen(false)} aria-label="Close files">×</button></header>
      <input aria-label="Filter files" placeholder="Filter files…" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="cs-simple-file-list">
        {paths.filter(p => p.toLowerCase().includes(query.toLowerCase())).map(p => {
          const file = project.files.find(f => f.name === p);
          return <button key={p} type="button" aria-pressed={selected === p} onClick={() => {
            setSelected(p);
          }}>{file ? "" : "▸ "}{p}</button>;
        })}
      </div>
      <form onSubmit={e => { e.preventDefault(); perform("file", path); }}>
        <input aria-label="New path" placeholder="e.g. src/main.js" value={path} onChange={e => setPath(e.target.value)} />
        <button type="submit">New file</button><button type="button" onClick={() => perform("folder", path)}>New folder</button>
      </form>
      {selected && <div className="cs-simple-file-actions">
        <span>{selected}</span>
        {project.files.find(f => f.name === selected) && <button type="button" onClick={() => { onSelect(project.files.find(f => f.name === selected)!.id); setOpen(false); }}>Open file</button>}
        <input aria-label="Destination path" placeholder="Destination path" value={destination} onChange={e => setDestination(e.target.value)} />
        <button type="button" disabled={!destination.trim()} onClick={() => perform("move", selected, destination)}>Move / rename</button>
        <button type="button" disabled={!destination.trim()} onClick={() => perform("copy", selected, destination)}>Copy</button>
        <button type="button" onClick={() => perform("delete", selected)}>Delete</button>
      </div>}
    </section>}
  </div>;
}
