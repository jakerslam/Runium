export const WORKSPACE_SEARCH_CATEGORIES = ["Projects", "Sessions", "Tasks", "Pull requests", "Pages", "Actions"] as const;
export type WorkspaceSearchCategory = typeof WORKSPACE_SEARCH_CATEGORIES[number];

export interface WorkspaceSearchTarget {
  category: WorkspaceSearchCategory;
  id: string;
  projectId?: string;
}

export interface WorkspaceSearchEntry extends WorkspaceSearchTarget {
  title: string;
  description?: string;
  keywords?: string;
  updatedAt?: string | number;
}

interface NamedRecord {
  id: string;
  name: string;
  description?: string;
  updatedAt?: string | number;
}

interface ScopedRecord {
  id: string;
  title: string;
  projectId: string;
  description?: string;
  updatedAt?: string | number;
}

export interface WorkspaceSearchSources {
  projects?: readonly NamedRecord[];
  sessions?: readonly ScopedRecord[];
  tasks?: readonly ScopedRecord[];
  pullRequests?: readonly ScopedRecord[];
  pages?: readonly NamedRecord[];
  actions?: readonly NamedRecord[];
}

// Callers supply only records visible in the current workspace. This index
// contains navigation metadata and never reads source files or message bodies.
export function workspaceSearchEntries(sources: WorkspaceSearchSources): WorkspaceSearchEntry[] {
  const named = (category: WorkspaceSearchCategory, records: readonly NamedRecord[] = []) =>
    records.map(({ id, name, description, updatedAt }) => ({ category, id, title: name, description, updatedAt }));
  const scoped = (category: WorkspaceSearchCategory, records: readonly ScopedRecord[] = []) =>
    records.map(({ id, title, projectId, description, updatedAt }) => ({ category, id, title, projectId, description, updatedAt }));
  return [
    ...named("Projects", sources.projects),
    ...scoped("Sessions", sources.sessions),
    ...scoped("Tasks", sources.tasks),
    ...scoped("Pull requests", sources.pullRequests),
    ...named("Pages", sources.pages),
    ...named("Actions", sources.actions),
  ];
}

function normalize(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();
}

function timestamp(value: string | number | undefined) {
  const time = typeof value === "number" ? value : value ? Date.parse(value) : 0;
  return Number.isFinite(time) ? time : 0;
}

export function searchWorkspace(
  entries: readonly WorkspaceSearchEntry[], query: string,
  category: WorkspaceSearchCategory | "All" = "All", currentProjectId?: string, limit = 60,
): WorkspaceSearchEntry[] {
  const phrase = normalize(query);
  const words = phrase.split(/\s+/).filter(Boolean);
  const seen = new Set<string>();
  return entries.flatMap(entry => {
    if (category !== "All" && entry.category !== category) return [];
    const key = JSON.stringify([entry.category, entry.projectId ?? "", entry.id]);
    if (seen.has(key)) return [];
    seen.add(key);
    const title = normalize(entry.title);
    const context = normalize([entry.description, entry.keywords].filter(Boolean).join(" "));
    if (!words.every(word => title.includes(word) || context.includes(word))) return [];
    const match = !phrase ? 0 : title === phrase ? 4 : title.startsWith(phrase) ? 3 :
      words.every(word => title.includes(word)) ? 2 : 1;
    return [{ entry, match, current: !!currentProjectId && entry.projectId === currentProjectId ? 1 : 0 }];
  }).sort((a, b) => b.match - a.match || b.current - a.current ||
    timestamp(b.entry.updatedAt) - timestamp(a.entry.updatedAt) ||
    a.entry.title.localeCompare(b.entry.title) || a.entry.category.localeCompare(b.entry.category) ||
    a.entry.id.localeCompare(b.entry.id)).slice(0, Math.max(0, limit)).map(result => result.entry);
}
