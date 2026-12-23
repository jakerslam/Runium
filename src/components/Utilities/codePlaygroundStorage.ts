import type { SandboxProject } from "./codePlaygroundHelpers";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";

const DATABASE_NAME = "lycium-code-studio";
const STORE_NAME = "projects";
const SNAPSHOT_STORE = "snapshots";
const RECORD_STORE = "project-records";
const PROJECTS_KEY = "lycium_code_sandbox_projects_v1";
const LIBRARY_INDEX_KEY = "runium:project-library:index:v1";

function projectSummary(project: SandboxProject): SandboxProject {
  return { id: project.id, name: project.name, packages: [...project.packages],
    files: project.files.map(({ id, name, lang }) => ({ id, name, lang, content: "" })),
    ...(project.github ? { github: project.github } : {}) };
}
function cacheLibraryIndex(projects: SandboxProject[]) {
  try { localStorage.setItem(LIBRARY_INDEX_KEY, JSON.stringify(projects.map(projectSummary))); }
  catch { try { localStorage.removeItem(LIBRARY_INDEX_KEY); } catch { /* unavailable */ } }
}

/** Derived, disposable index. Project source remains in the canonical database. */
export async function loadLibraryProjects(): Promise<SandboxProject[]> {
  try {
    const cached = localStorage.getItem(LIBRARY_INDEX_KEY);
    if (cached) {
      const parsed: unknown = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.every(p => p && typeof p.id === "string" && typeof p.name === "string" && Array.isArray(p.files) && Array.isArray(p.packages))) return parsed as SandboxProject[];
    }
  } catch { /* Rebuild the index from the canonical store. */ }
  const projects = await loadSandboxProjects() ?? [];
  cacheLibraryIndex(projects);
  return projects.map(projectSummary);
}
export async function loadLibraryProject(id: string): Promise<SandboxProject> {
  const database = await openProjectDatabase();
  try {
    const project = await new Promise<SandboxProject | undefined>((resolve, reject) => {
      const request = database.transaction(RECORD_STORE, "readonly").objectStore(RECORD_STORE).get(id);
      request.onsuccess = () => resolve(request.result as SandboxProject | undefined);
      request.onerror = () => reject(request.error);
    });
    if (!project) throw new Error("Project could not be found in local storage.");
    return project;
  } finally { database.close(); }
}
const SNAPSHOT_RETENTION_KEY = "runium.project-history-retention.v1";
const DEFAULT_SNAPSHOT_RETENTION = 10;
export const SNAPSHOT_RETENTION_OPTIONS = [10, 25, 50] as const;
let pendingProjectWrite: Promise<void> = Promise.resolve();

export interface SandboxSnapshot {
  id: string;
  projectId: string;
  projectName: string;
  createdAt: number;
  project: SandboxProject;
  label?: string;
  description?: string;
  kind?: "manual" | "automatic" | "recovery";
  /** Content-addressed source identity, shared with the compiler build manifest. */
  contentHash?: string;
  parentRevisionId?: string;
}

export function getProjectSnapshotRetention(): number {
  try {
    const parsed = Number(localStorage.getItem(SNAPSHOT_RETENTION_KEY));
    return (SNAPSHOT_RETENTION_OPTIONS as readonly number[]).includes(parsed) ? parsed : DEFAULT_SNAPSHOT_RETENTION;
  } catch { return DEFAULT_SNAPSHOT_RETENTION; }
}

export function setProjectSnapshotRetention(retention: number): void {
  if (!(SNAPSHOT_RETENTION_OPTIONS as readonly number[]).includes(retention)) throw new Error("Choose a supported project history retention value.");
  localStorage.setItem(SNAPSHOT_RETENTION_KEY, String(retention));
}

function openProjectDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 3);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
      if (!request.result.objectStoreNames.contains(SNAPSHOT_STORE)) request.result.createObjectStore(SNAPSHOT_STORE);
      if (!request.result.objectStoreNames.contains(RECORD_STORE)) {
        const records = request.result.createObjectStore(RECORD_STORE, { keyPath: "id" });
        const legacy = request.transaction!.objectStore(STORE_NAME).get(PROJECTS_KEY);
        legacy.onsuccess = () => {
          if (Array.isArray(legacy.result)) for (const project of legacy.result as SandboxProject[]) records.put(project);
        };
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadSandboxProjects(): Promise<SandboxProject[] | null> {
  const database = await openProjectDatabase();
  const stored = await new Promise<SandboxProject[] | undefined>((resolve, reject) => {
    const request = database.transaction(RECORD_STORE, "readonly").objectStore(RECORD_STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  database.close();
  if (Array.isArray(stored) && stored.length) return stored;

  const legacyValue = localStorage.getItem(PROJECTS_KEY);
  if (!legacyValue) return null;
  const legacyProjects: unknown = JSON.parse(legacyValue);
  if (!Array.isArray(legacyProjects) || legacyProjects.length === 0) return null;
  await saveSandboxProjects(legacyProjects as SandboxProject[]);
  localStorage.removeItem(PROJECTS_KEY);
  return legacyProjects as SandboxProject[];
}

async function writeSandboxProjects(projects: SandboxProject[]): Promise<void> {
  const database = await openProjectDatabase();
  let changed: SandboxProject[] = [];
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(RECORD_STORE, "readwrite");
    const store = transaction.objectStore(RECORD_STORE);
    const previous = store.getAll();
    previous.onsuccess = () => {
      const old = previous.result as SandboxProject[];
      const existing = new Map(old.map(project => [project.id, JSON.stringify(project)]));
      const ids = new Set(projects.map(project => project.id));
      for (const project of old) if (!ids.has(project.id)) store.delete(project.id);
      changed = projects.filter(project => existing.get(project.id) !== JSON.stringify(project));
      for (const project of changed) store.put(project);
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
  cacheLibraryIndex(projects);
  for (const project of changed) await saveProjectSnapshot(project, false);
}

export function saveSandboxProjects(projects: SandboxProject[]): Promise<void> {
  const snapshot = structuredClone(projects);
  const write = pendingProjectWrite.then(() => writeSandboxProjects(snapshot));
  pendingProjectWrite = write.catch(() => undefined);
  return write;
}

export async function loadProjectSnapshots(projectId: string): Promise<SandboxSnapshot[]> {
  const database = await openProjectDatabase();
  const snapshots = await new Promise<SandboxSnapshot[]>((resolve, reject) => {
    const request = database.transaction(SNAPSHOT_STORE, "readonly").objectStore(SNAPSHOT_STORE).get(projectId);
    request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return snapshots.sort((left, right) => right.createdAt - left.createdAt);
}

export async function saveProjectSnapshot(project: SandboxProject, force = true, options: { label?: string; description?: string; kind?: SandboxSnapshot["kind"]; always?: boolean } = {}): Promise<void> {
  const contentHash = await studioProjectRevisionId(project);
  const retention = getProjectSnapshotRetention();
  const database = await openProjectDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
    const store = transaction.objectStore(SNAPSHOT_STORE);
    const request = store.get(project.id);
    request.onsuccess = () => {
      const previous = Array.isArray(request.result) ? request.result as SandboxSnapshot[] : [];
      const latest = previous[previous.length - 1];
      const identical = latest && (latest.contentHash ? latest.contentHash === contentHash : JSON.stringify(latest.project) === JSON.stringify(project));
      if (!options.always && identical) return;
      if (!force && latest && Date.now() - latest.createdAt < 120_000) return;
      const snapshot: SandboxSnapshot = { id: crypto.randomUUID(), projectId: project.id, projectName: project.name, createdAt: Date.now(), project: structuredClone(project),
        label: options.label?.trim().slice(0, 100), description: options.description?.trim().slice(0, 500), kind: options.kind ?? (force ? "manual" : "automatic"),
        contentHash, parentRevisionId: latest?.id };
      store.put([...previous, snapshot].slice(-retention), project.id);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
}

export async function updateProjectSnapshotDetails(projectId: string, snapshotId: string, details: { label: string; description: string }): Promise<void> {
  const database = await openProjectDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
    const store = transaction.objectStore(SNAPSHOT_STORE);
    const request = store.get(projectId);
    request.onsuccess = () => {
      const snapshots = Array.isArray(request.result) ? request.result as SandboxSnapshot[] : [];
      if (!snapshots.some(snapshot => snapshot.id === snapshotId)) { transaction.abort(); return; }
      store.put(snapshots.map(snapshot => snapshot.id === snapshotId ? { ...snapshot, label: details.label.trim().slice(0, 100), description: details.description.trim().slice(0, 500) } : snapshot), projectId);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error("Snapshot is unavailable."));
  });
  database.close();
}

export async function trimProjectSnapshotHistory(projectId: string): Promise<SandboxSnapshot[]> {
  const retention = getProjectSnapshotRetention();
  const database = await openProjectDatabase();
  const snapshots = await new Promise<SandboxSnapshot[]>((resolve, reject) => {
    const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
    const store = transaction.objectStore(SNAPSHOT_STORE);
    const request = store.get(projectId);
    let kept: SandboxSnapshot[] = [];
    request.onsuccess = () => {
      const previous = Array.isArray(request.result) ? request.result as SandboxSnapshot[] : [];
      kept = previous.slice(-retention);
      if (kept.length !== previous.length) store.put(kept, projectId);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve(kept);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error("Project history could not be updated."));
  });
  database.close();
  return snapshots.sort((left, right) => right.createdAt - left.createdAt);
}

export async function deleteProjectSnapshots(projectId: string): Promise<void> {
  const database = await openProjectDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
    transaction.objectStore(SNAPSHOT_STORE).delete(projectId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
}
