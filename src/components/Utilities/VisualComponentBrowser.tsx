import { useEffect, useMemo, useRef, useState } from "react";
import { Component } from "lucide-react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { visualComponents } from "../../runtime/visualDev/components";

/** Read-only source discovery. Runtime instances are never inferred from imports. */
export function VisualComponentBrowser({ project, disabled, onSource }: {
  project: SandboxProject; disabled: boolean; onSource: (id: string, offset: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const components = useMemo(() => open ? visualComponents(project) : [], [open, project]);
  const matches = components.filter(item => (item.name + " " + item.path).toLowerCase().includes(query.toLowerCase()));
  useEffect(() => { if (open && !dialog.current?.open) dialog.current?.showModal(); }, [open]);
  function navigate(id: string, offset: number) { dialog.current?.close(); onSource(id, offset); }
  return <>
    <button type="button" disabled={disabled} onClick={() => { setQuery(""); setOpen(true); }}><Component size={16} /> Components</button>
    {open && <dialog ref={dialog} className="vd-token-dialog" aria-labelledby="vd-components-title" onClose={() => setOpen(false)}>
      <h2 id="vd-components-title">Project components</h2>
      <p>Exported JSX candidates and their direct static imports. Open source to edit definitions.</p>
      <label>Search components<input value={query} onChange={e => setQuery(e.target.value)} /></label>
      {matches.length ? <ul className="vd-component-list">{matches.slice(0, 100).map(item => <li key={item.fileId + ":" + item.exportName}>
        <button type="button" onClick={() => navigate(item.fileId, item.start)}>{item.name} · {item.path}</button>
        <details><summary>{item.usages.length} direct static usages</summary>
          {item.usages.slice(0, 50).map((usage, i) => <button type="button" key={i} onClick={() => navigate(usage.fileId, usage.start)}>{usage.path}</button>)}
        </details>
      </li>)}</ul> : <p>No matching exported JSX components.</p>}
      {matches.length > 100 && <p>Showing the first 100 matches.</p>}
      <footer><button type="button" onClick={() => dialog.current?.close()}>Close</button></footer>
    </dialog>}
  </>;
}
