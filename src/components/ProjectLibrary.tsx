import { useEffect, useMemo, useState } from "react";
import { loadSandboxProjects, saveSandboxProjects } from "./Utilities/codePlaygroundStorage";
import { makeProject, type SandboxProject } from "./Utilities/codePlaygroundHelpers";
import "./projectLibrary.css";

type Metadata = { description: string; tags: string[]; favorite: boolean; collection: string; modified: number; archived?: boolean; deleted?: boolean };
type MetadataMap = Record<string, Metadata>;
const key = "runium:library:metadata:v1";
const blank = (): Metadata => ({ description: "", tags: [], favorite: false, collection: "", modified: 0 });
function readMetadata(): MetadataMap {
  try { return JSON.parse(localStorage.getItem(key) ?? "{}"); } catch { return {}; }
}
function editor(id: string) {
  localStorage.setItem("lycium.code-studio.active-project.v1", id);
  window.location.href = import.meta.env.BASE_URL;
}

export function ProjectLibrary() {
  const [projects, setProjects] = useState<SandboxProject[]>([]);
  const [metadata, setMetadata] = useState<MetadataMap>(readMetadata);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void loadSandboxProjects().then(p => setProjects(p ?? [])).catch(() => setError("Could not open local project storage.")).finally(() => setLoaded(true));
  }, []);
  const updateMetadata = (id: string, patch: Partial<Metadata>) => {
    setMetadata(old => {
      const next = { ...old, [id]: { ...blank(), ...old[id], ...patch } };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { setError("Could not save project metadata."); }
      return next;
    });
  };
  const save = async (next: SandboxProject[]) => {
    try { await saveSandboxProjects(next); setProjects(next); return true; }
    catch { setError("Could not save projects. Export a backup before retrying."); return false; }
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
    const name = window.prompt("Project name", "Untitled Project")?.trim();
    if (!name) return;
    const p = makeProject(name, "blank");
    if (await save([...projects, p])) { updateMetadata(p.id, { modified: Date.now() }); editor(p.id); }
  };
  return <section className="runium-library" aria-label="Project library">
    <header><div><h1>Project library</h1><p>Projects stored in this browser</p></div><button className="library-primary" onClick={() => void create()}>New project</button></header>
    <div className="library-controls">
      <input type="search" aria-label="Search projects" placeholder="Search projects, tags…" value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label="Filter projects" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">All projects</option><option value="favorites">Favorites</option><option value="archived">Archived</option><option value="trash">Trash</option>
        {collections.map(c => <option key={c} value={"collection:" + c}>{c}</option>)}
      </select>
      <select aria-label="Sort projects" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Recently modified</option><option value="name">Name</option></select>
    </div>
    {error && <p role="alert">{error}</p>}
    {!loaded ? <p role="status">Loading projects…</p> : !visible.length ? <p>No matching projects.</p> :
      <div className="library-list">{visible.map(p => {
        const m = metadata[p.id] ?? blank();
        return <article key={p.id}><div><button className="library-title" disabled={!!m.deleted} onClick={() => editor(p.id)}>{p.name}</button>
          <p>{m.description || `${p.files.length} files`}</p><small>{[m.collection, ...m.tags, m.modified ? new Date(m.modified).toLocaleDateString() : ""].filter(Boolean).join(" · ")}</small></div>
          <div className="library-actions">
            {m.deleted ? <button onClick={() => updateMetadata(p.id, { deleted: false })}>Restore</button> : <>
              <button aria-label={m.favorite ? "Remove favorite" : "Favorite"} aria-pressed={m.favorite} onClick={() => updateMetadata(p.id, { favorite: !m.favorite })}>{m.favorite ? "★" : "☆"}</button>
              <button onClick={() => setEditing(editing === p.id ? null : p.id)}>Details</button>
              <button onClick={() => { const copy = { ...structuredClone(p), id: crypto.randomUUID(), name: p.name + " (Copy)" }; void save([...projects, copy]).then(ok => { if (ok) updateMetadata(copy.id, { modified: Date.now() }); }); }}>Duplicate</button>
              <button onClick={() => updateMetadata(p.id, { archived: !m.archived })}>{m.archived ? "Unarchive" : "Archive"}</button>
              <button onClick={() => { if (window.confirm("Move project to library trash?")) updateMetadata(p.id, { deleted: true }); }}>Trash</button>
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
  </section>;
}
