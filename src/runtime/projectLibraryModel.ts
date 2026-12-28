import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type LibraryMetadata = {
  description: string; tags: string[]; favorite: boolean; collection: string;
  modified: number; created: number; opened: number; archived: boolean; deleted: boolean; deletedAt?: number; thumbnail?: string;
};
export type LibraryState = { projects: Record<string, LibraryMetadata>; collections: string[] };
export const LIBRARY_KEY = "runium:library:metadata:v1";
export const emptyMetadata = (): LibraryMetadata => ({
  description: "", tags: [], favorite: false, collection: "", modified: 0, created: 0, opened: 0, archived: false, deleted: false,
});
export function readLibraryState(storage: Pick<Storage, "getItem">): LibraryState {
  try {
    const raw = JSON.parse(storage.getItem(LIBRARY_KEY) ?? "{}");
    const records = raw.projects && Array.isArray(raw.collections) ? raw.projects : raw;
    const projects: LibraryState["projects"] = {};
    for (const [id, value] of Object.entries(records)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const m = value as Partial<LibraryMetadata>;
      projects[id] = { ...emptyMetadata(), ...m, tags: Array.isArray(m.tags) ? m.tags.filter(t => typeof t === "string") : [] };
    }
    const collections = [...new Set([...(Array.isArray(raw.collections) ? raw.collections.filter((c: unknown) => typeof c === "string") : []), ...Object.values(projects).map(m => m.collection)].filter(Boolean))].sort();
    return { projects, collections };
  } catch { return { projects: {}, collections: [] }; }
}
export function writeLibraryState(storage: Pick<Storage, "setItem">, state: LibraryState) {
  storage.setItem(LIBRARY_KEY, JSON.stringify(state));
}
export function projectTechnology(project: SandboxProject): string {
  const names = project.files.map(f => f.name.toLowerCase());
  const has = (pattern: RegExp) => names.some(n => pattern.test(n));
  if (has(/\.py$/) && !has(/\.html?$/)) return "Python";
  if (project.packages.some(p => /^react(?:@|$)/.test(p)) || has(/\.jsx$/)) return has(/\.tsx?$/) ? "React · TypeScript" : "React";
  if (has(/\.vue$/)) return "Vue";
  if (has(/\.svelte$/)) return "Svelte";
  if (has(/\.tsx?$/)) return "TypeScript";
  if (has(/\.html?$/)) return "HTML · CSS · JS";
  if (has(/\.[cm]?js$/)) return "JavaScript";
  if (has(/\.py$/)) return "Python";
  return "Project";
}
export type LibraryQuery = { query: string; tab: string; technology: string; git: string; collection: string; sort: string };
export function selectLibraryProjects(projects: SandboxProject[], state: LibraryState, q: LibraryQuery) {
  const needle = q.query.trim().toLowerCase();
  return projects.filter(p => {
    const m = state.projects[p.id] ?? emptyMetadata();
    if (q.tab === "trash" ? !m.deleted : m.deleted) return false;
    if (q.tab === "archived" ? !m.archived : q.tab !== "trash" && m.archived) return false;
    if (q.tab === "favorites" && !m.favorite) return false;
    if (q.collection && m.collection !== q.collection) return false;
    if (q.technology && projectTechnology(p) !== q.technology) return false;
    if (q.git === "connected" && !p.github || q.git === "local" && p.github) return false;
    return !needle || [p.name, m.description, m.collection, ...m.tags, projectTechnology(p)].join(" ").toLowerCase().includes(needle);
  }).sort((a, b) => {
    const ma = state.projects[a.id] ?? emptyMetadata(), mb = state.projects[b.id] ?? emptyMetadata();
    const field = q.sort === "opened" ? "opened" : q.sort === "created" ? "created" : "modified";
    return (q.sort === "name" ? 0 : mb[field] - ma[field]) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}

/** Merge independent metadata edits from another tab and reject conflicting fields. */
export function reconcileLibraryState(current: LibraryState, desired: LibraryState, baseline: LibraryState): LibraryState {
  const projects = { ...current.projects };
  const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  for (const id of new Set([...Object.keys(baseline.projects), ...Object.keys(desired.projects)])) {
    const before = baseline.projects[id], next = desired.projects[id], stored = current.projects[id];
    if (equal(before, next) || equal(stored, next)) continue;
    if (!next || !before || !stored) {
      if (!equal(stored, before)) throw new Error("Project details changed in another tab. Refresh and try again.");
      if (next) projects[id] = next; else delete projects[id];
      continue;
    }
    const merged = { ...stored };
    for (const key of Object.keys(next) as (keyof LibraryMetadata)[]) {
      if (equal(before[key], next[key])) continue;
      if (!equal(stored[key], before[key]) && !equal(stored[key], next[key]))
        throw new Error("Project details changed in another tab. Refresh and try again.");
      Object.assign(merged, { [key]: next[key] });
    }
    projects[id] = merged;
  }
  const removed = new Set(baseline.collections.filter(c => !desired.collections.includes(c)));
  const added = desired.collections.filter(c => !baseline.collections.includes(c));
  const collections = [...new Set([...current.collections.filter(c => !removed.has(c)), ...added])].sort();
  return { projects, collections };
}

/** Library activity is optional metadata and must never prevent a Studio save. */
export function recordLibraryActivity(id: string, kind: "opened" | "modified") {
  try {
    const state = readLibraryState(localStorage);
    const now = Date.now();
    state.projects[id] = { ...emptyMetadata(), ...state.projects[id], [kind]: now };
    writeLibraryState(localStorage, state);
  } catch { /* Storage may be disabled or full. */ }
}
