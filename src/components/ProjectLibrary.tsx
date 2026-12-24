import { useEffect, useMemo, useRef, useState } from "react";
import { loadSandboxProjects, saveSandboxProjects } from "./Utilities/codePlaygroundStorage";
import { makeProject, type SandboxProject } from "./Utilities/codePlaygroundHelpers";
import { downloadArchive } from "./Utilities/codeStudioDownloads";
import { createWorkspaceBackup, readWorkspaceBackup } from "../runtime/workspaceBackup";
import { RuniumSelect } from "./Utilities/RuniumSelect";
import { studioConfirm, studioPrompt } from "./Utilities/RuniumDialog";
import {
  deleteCustomTemplate,
  duplicateCustomTemplate,
  instantiateProjectFromTemplate,
  importCustomTemplates,
  loadCustomTemplates,
  serializeCustomTemplates,
  updateCustomTemplate,
  updateCustomTemplateProject,
  type CustomTemplate,
} from "../runtime/codeStudioTemplates";
import "./projectLibrary.css";

type Metadata = { description: string; tags: string[]; favorite: boolean; collection: string; modified: number; archived?: boolean; deleted?: boolean };
type MetadataMap = Record<string, Metadata>;
type BrowserStorageInfo = { usage?: number; quota?: number; persisted: boolean | null };
const key = "runium:library:metadata:v1";
const blank = (): Metadata => ({ description: "", tags: [], favorite: false, collection: "", modified: 0 });
function formatBytes(bytes: number) {
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = units[0]!;
  for (let index = 1; value >= 1024 && index < units.length; index++) { value /= 1024; unit = units[index]!; }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${unit}`;
}
function readMetadata(): MetadataMap {
  try { return JSON.parse(localStorage.getItem(key) ?? "{}"); } catch { return {}; }
}
function editor(id: string) {
  localStorage.setItem("lycium.code-studio.active-project.v1", id);
  window.location.href = import.meta.env.BASE_URL + "workspace";
}

export function ProjectLibrary() {
  const [projects, setProjects] = useState<SandboxProject[]>([]);
  const [metadata, setMetadata] = useState<MetadataMap>(readMetadata);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [editing, setEditing] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [templates, setTemplates] = useState<CustomTemplate[]>(loadCustomTemplates);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);
  const templateImportRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [storageInfo, setStorageInfo] = useState<BrowserStorageInfo | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [storageRequestBusy, setStorageRequestBusy] = useState(false);
  const workspaceBackupRef = useRef<HTMLInputElement>(null);
  const refreshStorageInfo = async () => {
    const storage = navigator.storage;
    if (!storage?.estimate) { setStorageUnavailable(true); return; }
    try {
      const [estimate, persisted] = await Promise.all([
        storage.estimate(),
        storage.persisted ? storage.persisted().catch(() => null) : Promise.resolve(null),
      ]);
      setStorageInfo({ usage: estimate.usage, quota: estimate.quota, persisted });
      setStorageUnavailable(false);
    } catch {
      setStorageUnavailable(true);
    }
  };
  useEffect(() => {
    void refreshStorageInfo();
    void loadSandboxProjects().then(p => setProjects(p ?? [])).catch(() => setError("Could not open local project storage.")).finally(() => setLoaded(true));
  }, []);
  const updateMetadata = (id: string, patch: Partial<Metadata>) => {
    setMetadata(old => {
      const next = { ...old, [id]: { ...blank(), ...old[id], ...patch } };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { setError("Could not save project metadata."); }
      return next;
    });
  };
  const bulkUpdate = (patch: Partial<Metadata>) => {
    if (!selectedIds.length) return;
    setMetadata(old => {
      const next = { ...old };
      for (const id of selectedIds) next[id] = { ...blank(), ...old[id], ...patch };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { setError("Could not save project metadata."); }
      return next;
    });
    setSelectedIds([]);
  };
  const toggleSelected = (id: string) => setSelectedIds(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const save = async (next: SandboxProject[]) => {
    try { await saveSandboxProjects(next); setProjects(next); return true; }
    catch { setError("Could not save projects. Export a backup before retrying."); return false; }
  };
  const downloadWorkspace = () => {
    try {
      const blob = new Blob([JSON.stringify(createWorkspaceBackup(projects), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `runium-workspace-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError("");
      setNotice(`Workspace backup downloaded with ${projects.length} ${projects.length === 1 ? "project" : "projects"}.`);
    } catch {
      setError("Could not create a workspace backup.");
    }
  };
  const restoreWorkspace = (file: File) => {
    setError("");
    setNotice("");
    void readWorkspaceBackup(file).then(async copies => {
      if (!await studioConfirm(`Import ${copies.length} projects as new copies? Existing projects will not be replaced.`)) return;
      if (await save([...projects, ...copies])) {
        const modified = Date.now();
        setMetadata(previous => {
          const next = { ...previous };
          for (const project of copies) next[project.id] = { ...blank(), modified };
          try { localStorage.setItem(key, JSON.stringify(next)); } catch { setError("Projects were restored, but their library details could not be saved."); }
          return next;
        });
        setNotice(`Restored ${copies.length} ${copies.length === 1 ? "project" : "projects"} as new copies.`);
      }
    }).catch(reason => setError(reason instanceof Error ? reason.message : "Workspace restore failed."));
  };
  const requestPersistentStorage = async () => {
    const persist = navigator.storage?.persist;
    if (!persist) { setNotice("This browser does not offer persistent storage here. Keep a downloaded backup for recovery."); return; }
    setStorageRequestBusy(true);
    setNotice("");
    try {
      const granted = await persist.call(navigator.storage);
      await refreshStorageInfo();
      setNotice(granted
        ? "Persistent storage is enabled for this browser profile. Keep a downloaded backup for portable recovery."
        : "The browser did not grant persistent storage. Keep a downloaded backup for recovery.");
    } catch {
      setNotice("Could not check persistent storage. Keep a downloaded backup for recovery.");
    } finally {
      setStorageRequestBusy(false);
    }
  };
  const collections = [...new Set(Object.values(metadata).map(m => m.collection).filter(Boolean))].sort();
  const visible = useMemo(() => projects.filter(p => {
    const m = metadata[p.id] ?? blank();
    return (filter === "trash" ? m.deleted : !m.deleted) &&
      (filter === "archived" ? m.archived : !m.archived || filter === "trash") &&
      (filter !== "favorites" || m.favorite) &&
      (!filter.startsWith("collection:") || m.collection === filter.slice(11)) &&
      [p.name, m.description, ...m.tags].join(" ").toLowerCase().includes(query.toLowerCase());
  }).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : (metadata[b.id]?.modified ?? 0) - (metadata[a.id]?.modified ?? 0)), [projects, metadata, filter, query, sort]);
  const create = async () => {
    const name = (await studioPrompt("Project name", "Untitled Project"))?.trim();
    if (!name) return;
    const p = makeProject(name, "blank");
    if (await save([...projects, p])) { updateMetadata(p.id, { modified: Date.now() }); editor(p.id); }
  };
  return <section className="runium-library" aria-label="Project library">
    <header><div><h1>Project library</h1><p>Projects stored in this browser</p></div><button className="library-primary" onClick={() => void create()}>New project</button></header>
    <section className="library-ownership" aria-label="Local storage and backups">
      <div className="library-storage-summary">
        <strong>Local storage</strong>
        {storageInfo?.usage !== undefined && storageInfo.quota !== undefined && storageInfo.quota > 0 ? <>
          <p>Browser estimate: {formatBytes(storageInfo.usage)} used of {formatBytes(storageInfo.quota)} available.</p>
          <progress aria-label="Estimated browser storage used" max={storageInfo.quota} value={Math.min(storageInfo.usage, storageInfo.quota)} />
        </> : <p>{storageUnavailable ? "This browser does not provide a storage estimate here." : "Checking the browser's storage estimate…"}</p>}
        <small>{storageInfo?.persisted === true ? "Persistent storage is enabled for this browser profile." : storageInfo?.persisted === false ? "The browser may clear this site's data to reclaim space." : "Persistent storage status is unavailable."} A downloaded backup is the portable recovery copy.</small>
      </div>
      <div className="library-backup-actions" role="group" aria-label="Workspace backup actions">
        <button type="button" disabled={!projects.length} onClick={downloadWorkspace}>Back up workspace</button>
        <button type="button" onClick={() => workspaceBackupRef.current?.click()}>Restore workspace backup</button>
        <button type="button" disabled={storageRequestBusy || storageInfo?.persisted === true} onClick={() => void requestPersistentStorage()}>{storageRequestBusy ? "Checking storage…" : storageInfo?.persisted === true ? "Persistent storage enabled" : "Request persistent storage"}</button>
        <input ref={workspaceBackupRef} hidden type="file" accept=".json,application/json" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) restoreWorkspace(file); }} />
      </div>
    </section>
    {notice && <p className="library-notice" role="status">{notice}</p>}
    <div className="library-controls">
      <input type="search" aria-label="Search projects" placeholder="Search projects, tags…" value={query} onChange={e => setQuery(e.target.value)} />
      <RuniumSelect aria-label="Filter projects" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">All projects</option><option value="favorites">Favorites</option><option value="archived">Archived</option><option value="trash">Trash</option>
        {collections.map(c => <option key={c} value={"collection:" + c}>{c}</option>)}
      </RuniumSelect>
      <RuniumSelect aria-label="Sort projects" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Recently modified</option><option value="name">Name</option></RuniumSelect>
      {selectedIds.length > 0 && <div role="group" aria-label="Bulk actions">
        <button type="button" onClick={() => bulkUpdate({ archived: true })}>Archive selected ({selectedIds.length})</button>
        <button type="button" onClick={() => bulkUpdate({ archived: false, deleted: false })}>Restore selected</button>
        <button type="button" onClick={() => bulkUpdate({ deleted: true })}>Trash selected</button>
        <button type="button" onClick={() => setSelectedIds([])}>Clear</button>
      </div>}
    </div>
    {error && <p role="alert">{error}</p>}
    {!loaded ? <p role="status">Loading projects…</p> : !visible.length ? <p>No matching projects.</p> :
      <div className="library-list">{visible.map(p => {
        const m = metadata[p.id] ?? blank();
        return <article key={p.id}><div><label><input type="checkbox" aria-label={`Select ${p.name}`} checked={selectedIds.includes(p.id)} onChange={() => toggleSelected(p.id)} /></label> <button className="library-title" disabled={!!m.deleted} onClick={() => editor(p.id)}>{p.name}</button>
          <p>{m.description || `${p.files.length} files`}</p><small>{[m.collection, ...m.tags, m.modified ? new Date(m.modified).toLocaleDateString() : ""].filter(Boolean).join(" · ")}</small></div>
          <div className="library-actions">
            {m.deleted ? <button onClick={() => updateMetadata(p.id, { deleted: false })}>Restore</button> : <>
              <button aria-label={m.favorite ? "Remove favorite" : "Favorite"} aria-pressed={m.favorite} onClick={() => updateMetadata(p.id, { favorite: !m.favorite })}>{m.favorite ? "★" : "☆"}</button>
              <button onClick={() => setEditing(editing === p.id ? null : p.id)}>Details</button>
              <button onClick={() => downloadArchive(p.name, p.files, p.folders ?? [])}>Export ZIP</button>
              <button onClick={() => { const copy = { ...structuredClone(p), id: crypto.randomUUID(), name: p.name + " (Copy)" }; void save([...projects, copy]).then(ok => { if (ok) updateMetadata(copy.id, { modified: Date.now() }); }); }}>Duplicate</button>
              <button onClick={() => updateMetadata(p.id, { archived: !m.archived })}>{m.archived ? "Unarchive" : "Archive"}</button>
              <button onClick={async () => { if (await studioConfirm("Move project to library trash?", "Move to trash")) updateMetadata(p.id, { deleted: true }); }}>Trash</button>
            </>}
          </div>
          {editing === p.id && <form className="library-details" onSubmit={e => {
            e.preventDefault(); const form = new FormData(e.currentTarget);
            const name = String(form.get("name")).trim(); if (!name) return;
            void save(projects.map(item => item.id === p.id ? { ...item, name } : item)).then(ok => {
              if (ok) { updateMetadata(p.id, { description: String(form.get("description")), tags: String(form.get("tags")).split(",").map(t => t.trim()).filter(Boolean), collection: String(form.get("collection")).trim(), modified: Date.now() }); setEditing(null); }
            });
          }}>
            <label>Name <input name="name" defaultValue={p.name} required /></label>
            <label>Description <input name="description" defaultValue={m.description} /></label>
            <label>Tags <input name="tags" defaultValue={m.tags.join(", ")} /></label>
            <label>Collection <input name="collection" defaultValue={m.collection} /></label>
            <button type="submit">Save details</button>
          </form>}
        </article>;
      })}</div>}
    <section aria-label="Custom templates" style={{ marginTop: "24px" }}>
      <header><h2>Custom templates</h2><div>
        <button type="button" disabled={!templates.length} onClick={() => {
          const blob = new Blob([serializeCustomTemplates(templates)], { type: "application/json" });
          const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
          anchor.href = url; anchor.download = "runium-templates.json"; anchor.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}>Export templates</button>
        <button type="button" onClick={() => templateImportRef.current?.click()}>Import templates</button>
        <input ref={templateImportRef} hidden type="file" accept=".json,application/json" onChange={event => {
          const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
          if (!file) return;
          void file.text().then(json => setTemplates(importCustomTemplates(json))).catch(error => setError(error instanceof Error ? error.message : "Could not import templates."));
        }} />
      </div></header>
      {templates.length === 0 && <p>No custom templates yet.</p>}
      <div className="library-list">{templates.map(tpl => (
        <article key={tpl.id}>
          <div>
            <strong>{tpl.name}</strong>
            <p>{tpl.description || `${tpl.project.files.length} files`}</p>
          </div>
          <div className="library-actions">
            <button type="button" onClick={async () => {
              const p = instantiateProjectFromTemplate(tpl, `${tpl.name} Project`);
              if (await save([...projects, p])) { updateMetadata(p.id, { modified: Date.now() }); editor(p.id); }
            }}>Use template</button>
            <button type="button" aria-pressed={previewTemplateId === tpl.id} onClick={() => setPreviewTemplateId(value => value === tpl.id ? null : tpl.id)}>{previewTemplateId === tpl.id ? "Hide preview" : "Preview template"}</button>
            <button type="button" onClick={async () => {
              const description = await studioPrompt("Template description", tpl.description);
              if (description !== null) setTemplates(updateCustomTemplate(tpl.id, { description }));
            }}>Edit description</button>
            <label>Update from project <RuniumSelect aria-label={`Source project for ${tpl.name}`} value="" onChange={event => {
              const source = projects.find(project => project.id === event.target.value);
              if (source) setTemplates(updateCustomTemplateProject(tpl.id, source));
            }}><option value="">Choose project…</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</RuniumSelect></label>
            <button type="button" onClick={async () => {
              const name = (await studioPrompt("Rename template", tpl.name))?.trim();
              if (name) setTemplates(updateCustomTemplate(tpl.id, { name }));
            }}>Rename</button>
            <button type="button" onClick={() => setTemplates(duplicateCustomTemplate(tpl.id))}>Duplicate</button>
            <button type="button" onClick={() => setTemplates(deleteCustomTemplate(tpl.id))}>Delete</button>
          </div>
          {previewTemplateId === tpl.id && <section aria-label={`Preview of ${tpl.name}`}><p>{tpl.description || "No description"} · {tpl.project.files.length} files · {tpl.project.packages.length} packages</p>{tpl.project.files.map(file => <details key={file.id}><summary>{file.name}</summary>{file.content.startsWith("data:") ? <p>Binary asset</p> : <pre>{file.content}</pre>}</details>)}</section>}
        </article>
      ))}</div>
    </section>
  </section>;
}
