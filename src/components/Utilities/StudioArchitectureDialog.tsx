import React, { useEffect, useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { inspectCodeStudioArchitecture } from "./codeStudioTypecheckClient";
import { studioLanguageFiles } from "../../runtime/codeStudioBrowserPackages";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";
import type { ArchitectureInspection } from "../../runtime/studioArchitecture";

export function StudioArchitectureDialog({ project, initialFile, librariesUrl, openFile, close, onAskVibe }: {
  project: SandboxProject; initialFile: string; librariesUrl: string; openFile(id: string, line?: number): void; close(): void; onAskVibe?: (fileId: string, excerpt: string, revision: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(initialFile);
  const [inspection, setInspection] = useState<ArchitectureInspection | null>(null);
  const [revision, setRevision] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"dependencies" | "dependents" | "cycles">("dependencies");
  const files = project.files.filter(file => /\.[cm]?[jt]sx?$/i.test(file.name) && !file.content.startsWith("data:"));
  useEffect(() => {
    const element = dialog.current; element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => {
    let cancelled = false;
    setInspection(null); setError(""); setRevision("");
    const timer = window.setTimeout(() => {
      void Promise.all([inspectCodeStudioArchitecture(studioLanguageFiles(project), selected, librariesUrl), studioProjectRevisionId(project)])
        .then(([result, id]) => { if (!cancelled) { setInspection(result); setRevision(id); } })
        .catch(reason => { if (!cancelled) setError(reason instanceof Error ? reason.message : "Inspection failed."); });
    }, 150);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [project, selected, librariesUrl]);
  const navigate = (path: string, line = 1) => {
    const file = project.files.find(item => item.name === path);
    if (file) { close(); openFile(file.id, line); }
  };
  return <dialog ref={dialog} className="runium-workflows-dialog" aria-label="Architecture inspection" onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2>Architecture inspection</h2><button className="cp-btn" onClick={close}>Close</button></header>
    <label>Source file <select value={selected} onChange={event => setSelected(event.target.value)}>
      {!files.some(file => file.name === selected) && <option value={selected}>Select a source file</option>}
      {files.map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
    </select></label>
    {error && <p role="alert">{error}</p>}
    {!inspection && !error && <p role="status">Analyzing source relationships…</p>}
    {inspection && <>
      <p>{inspection.filesAnalyzed} source files analyzed{inspection.truncated ? " · analysis limit reached" : ""} · Revision {revision.slice(0, 8)}</p>
      {onAskVibe && files.some(file => file.name === selected) && <button className="cp-btn" onClick={() => {
        const file = files.find(item => item.name === selected);
        if (!file) return;
        onAskVibe(file.id, JSON.stringify({ file: selected, dependencies: inspection.dependencies, dependents: inspection.dependents, cycles: inspection.cycles }).slice(0, 20000), revision);
        close();
      }}>Ask Vibe Code about this architecture</button>}
      <div className="cp-toolbar-group">{(["dependencies", "dependents", "cycles"] as const).map(item =>
        <button key={item} className="cp-btn" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
      {filter === "cycles" ? <ul>{inspection.cycles.map((cycle, index) => <li key={index}>{cycle.map((path, i) =>
        <button className="cp-btn" key={i} onClick={() => navigate(path)}>{path}</button>)}</li>)}</ul>
        : <ul>{inspection[filter].slice(0, 200).map((edge, index) => <li key={index}>
          <button className="cp-btn" onClick={() => edge.to && filter === "dependencies" ? navigate(edge.to) : navigate(edge.from, edge.line)}>
            {filter === "dependents" ? edge.from : edge.to ?? (edge.specifier || "Dynamic expression")}
          </button> {edge.kind} · {edge.resolution} · line {edge.line}
          {edge.to && <button className="cp-btn" onClick={() => navigate(edge.from, edge.line)}>Source</button>}
        </li>)}</ul>}
      {!inspection[filter].length && <p>No relationships found for this view.</p>}
    </>}
  </dialog>;
}
