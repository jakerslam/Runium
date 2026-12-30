import type { SandboxProject } from "./codePlaygroundHelpers";
import { inferLang } from "./codePlaygroundHelpers";
import { PROJECT_FILES, projectMetadata, putProjectFiles, readProjectFiles, migrateProjectFiles, sameProject, snapshotProject, projectRevision, storedRevision, storedProject, markProjectRevision } from "./projectFileStorage";
import { SNAPSHOT_FILES, prepareSnapshotFiles, putSnapshotFiles, hydrateSnapshotProject, pruneSnapshotFiles, type SnapshotFiles } from "./projectSnapshotFiles";
import { ProjectContentCache } from "./projectContentCache";

const DATABASE_NAME = "lycium-code-studio";
const STORE_NAME = "projects";
const SNAPSHOT_STORE = "snapshots";
const RECORD_STORE = "project-records";
const THUMBNAIL_STORE = "project-thumbnails";
const PROJECTS_KEY = "lycium_code_sandbox_projects_v1";
const contentCache = new ProjectContentCache();
const LAZY_FILE_THRESHOLD = 200;

/** Open large projects with metadata and only the initially selected file body. */
export async function loadStudioProjects(): Promise<SandboxProject[] | null> {
  await migrateLegacyProjects();
  const catalog = await loadProjectCatalogMetadata();
  if (!catalog.length) return loadSandboxProjects();
  const lastId = localStorage.getItem("lycium.code-studio.active-project.v1");
  const activeId = catalog.find(project => project.id === lastId)?.id ?? catalog[0].id;
  const projects = await Promise.all(catalog.map(async project => {
    if (project.files.length < LAZY_FILE_THRESHOLD) return loadLibraryProject(project.id);
    const revision = projectRevision(project) ?? 0;
    const partial = markProjectRevision({ ...project, files: project.files.map(file => ({ ...file, unloaded: true as const })) }, revision);
    if (project.id === activeId && partial.files.length) {
      const remembered = localStorage.getItem(`lycium.code-studio.active-file.v1:${project.id}`);
      const file = partial.files.find(item => item.id === remembered) ?? partial.files[0];
      const content = await loadProjectFileContent(project.id, file.id, revision);
      partial.files = partial.files.map(item => item.id === file.id ? { id: item.id, name: item.name, lang: item.lang, content } : item);
    }
    return partial;
  }));
  return projects;
}

/** Read one body at a known project revision. Never substitute an empty body on failure. */
export async function loadProjectFileContent(projectId: string, fileId: string, revision: number): Promise<string> {
  const cached = contentCache.get(projectId, revision, fileId);
  if (cached !== undefined) return cached;
  const database = await openProjectDatabase();
  try {
    const content = await new Promise<string>((resolve, reject) => {
      const transaction = database.transaction([RECORD_STORE, PROJECT_FILES], "readonly");
      const request = transaction.objectStore(RECORD_STORE).get(projectId);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        if (!request.result || storedRevision(request.result as SandboxProject) !== revision) {
          reject(new Error("Project changed in another tab. Reopen the project to load this file."));
          return;
        }
        const body = transaction.objectStore(PROJECT_FILES).get([projectId, fileId]);
        body.onerror = () => reject(body.error);
        body.onsuccess = () => typeof body.result?.content === "string"
          ? resolve(body.result.content) : reject(new Error("Project file contents are missing from local storage."));
      };
    });
    contentCache.set(projectId, revision, fileId, content);
    return content;
  } finally { database.close(); }
}

/** Read a bounded batch without retaining unopened bodies in the workspace. */
export async function loadProjectFileContents(projectId: string, fileIds: string[], revision: number): Promise<Map<string, string>> {
  if (fileIds.length > 128) throw new Error("File read batch exceeds the supported size.");
  const result = new Map<string, string>();
  const missing: string[] = [];
  for (const id of fileIds) {
    const cached = contentCache.get(projectId, revision, id);
    if (cached === undefined) missing.push(id); else result.set(id, cached);
  }
  if (!missing.length) return result;
  const database = await openProjectDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([RECORD_STORE, PROJECT_FILES], "readonly");
      const record = transaction.objectStore(RECORD_STORE).get(projectId);
      record.onerror = () => reject(record.error);
      record.onsuccess = () => {
        if (!record.result || storedRevision(record.result as SandboxProject) !== revision) {
          reject(new Error("Project changed in another tab. Reopen the project.")); return;
        }
        for (const id of missing) {
          const request = transaction.objectStore(PROJECT_FILES).get([projectId, id]);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            if (typeof request.result?.content !== "string") { reject(new Error("Project file contents are missing.")); return; }
            result.set(id, request.result.content);
          };
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error("File read aborted."));
    });
    for (const id of missing) contentCache.set(projectId, revision, id, result.get(id)!);
    return result;
  } finally { database.close(); }
}

function projectSummary(project: SandboxProject): SandboxProject {
  return { id: project.id, name: project.name, packages: [...project.packages],
    files: project.files.map(({ id, name, lang }) => ({ id, name, lang, content: "" })),
    ...(project.github ? { github: project.github } : {}) };
}
/** Library metadata is read from the canonical database, so other tabs cannot leave it stale. */
/** Optional startup preview. Failure falls back to the normal project loader. */
export async function loadInitialProjectMetadata(): Promise<SandboxProject | null> {
  try {
    const catalog = await loadProjectCatalogMetadata();
    const lastId = localStorage.getItem("lycium.code-studio.active-project.v1");
    return catalog.find(project => project.id === lastId) ?? catalog[0] ?? null;
  } catch { return null; }
}

export async function loadLibraryProjects(): Promise<SandboxProject[]> {
  await migrateLegacyProjects();
  let projects = await loadProjectCatalogMetadata();
  if (!projects.length) projects = (await loadSandboxProjects())?.map(projectSummary) ?? [];
  return projects;
}

/** Reads only project records. File bodies live in a separate object store. */
export async function loadProjectCatalogMetadata(): Promise<SandboxProject[]> {
  const database = await openProjectDatabase();
  try {
    return await new Promise<SandboxProject[]>((resolve, reject) => {
      const request = database.transaction(RECORD_STORE, "readonly").objectStore(RECORD_STORE).getAll();
      request.onsuccess = () => resolve((request.result as SandboxProject[]).map(project =>
        markProjectRevision(projectMetadata(project), storedRevision(project))));
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
}
export async function loadLibraryProject(id: string): Promise<SandboxProject> {
  const database = await openProjectDatabase();
  try {
    const transaction = database.transaction([RECORD_STORE, PROJECT_FILES], "readonly");
    const project = await new Promise<SandboxProject | undefined>((resolve, reject) => {
      const request = transaction.objectStore(RECORD_STORE).get(id);
      request.onsuccess = () => {
        if (!request.result) { resolve(undefined); return; }
        readProjectFiles(transaction.objectStore(PROJECT_FILES), request.result as SandboxProject).then(resolve, reject);
      };
      request.onerror = () => reject(request.error);
    });
    if (!project) throw new Error("Project could not be found in local storage.");
    return project;
  } finally { database.close(); }
}
const SNAPSHOT_RETENTION_KEY = "runium.project-history-retention.v1";
const DEFAULT_SNAPSHOT_RETENTION = 10;
export const SNAPSHOT_RETENTION_OPTIONS = [10, 25, 50] as const;
const lastAutomaticSnapshot = new Map<string, number>();
const automaticSnapshotsInFlight = new Set<string>();
let pendingProjectWrite: Promise<void> = Promise.resolve();
let transitionVersion = 0;
let pendingWriteCount = 0;
const localTransitions = new Map<string, { version: number; before?: SandboxProject; after?: SandboxProject }[]>();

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
  /** Internal references to deduplicated history content. */
  fileHashes?: SnapshotFiles;
  storageHash?: string;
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
    const request = indexedDB.open(DATABASE_NAME, 6);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
      if (!request.result.objectStoreNames.contains(SNAPSHOT_STORE)) request.result.createObjectStore(SNAPSHOT_STORE);
      if (!request.result.objectStoreNames.contains(THUMBNAIL_STORE)) request.result.createObjectStore(THUMBNAIL_STORE, { keyPath: "id" });
      const db = request.result;
      if (!db.objectStoreNames.contains(SNAPSHOT_FILES)) {
        const historyFiles = db.createObjectStore(SNAPSHOT_FILES, { keyPath: ["projectId", "hash"] });
        historyFiles.createIndex("projectId", "projectId");
      }
      if (db.objectStoreNames.contains(PROJECT_FILES)) return;
      const files = db.createObjectStore(PROJECT_FILES, { keyPath: ["projectId", "id"] });
      files.createIndex("projectId", "projectId");
      if (!db.objectStoreNames.contains(RECORD_STORE)) {
        const records = db.createObjectStore(RECORD_STORE, { keyPath: "id" });
        const legacy = request.transaction!.objectStore(STORE_NAME).get(PROJECTS_KEY);
        legacy.onsuccess = () => {
          if (Array.isArray(legacy.result)) for (const project of legacy.result as SandboxProject[]) {
            records.put(projectMetadata(project));
            putProjectFiles(files, project);
          }
        };
      } else migrateProjectFiles(request.transaction!.objectStore(RECORD_STORE), files);
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onblocked = () => reject(new Error("Close other Runium tabs to update local storage."));
    request.onerror = () => reject(request.error);
  });
}

export type ProjectThumbnail = { id: string; automatic: boolean; image?: string; revision?: string };
export function isThumbnailImage(value: unknown): value is string {
  return typeof value === "string" && value.length <= 300000 && /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/]+=*$/i.test(value);
}
export async function loadProjectThumbnail(id: string): Promise<ProjectThumbnail | undefined> {
  const database = await openProjectDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(THUMBNAIL_STORE, "readonly").objectStore(THUMBNAIL_STORE).get(id);
      request.onsuccess = () => resolve(request.result as ProjectThumbnail | undefined);
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
}
/** Update one thumbnail atomically. Returning undefined removes it. */
export async function updateProjectThumbnail(id: string, update: (previous?: ProjectThumbnail) => ProjectThumbnail | undefined): Promise<void> {
  const database = await openProjectDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(THUMBNAIL_STORE, "readwrite");
      const store = transaction.objectStore(THUMBNAIL_STORE);
      const request = store.get(id);
      request.onsuccess = () => {
        try {
          const next = update(request.result as ProjectThumbnail | undefined);
          if (next) store.put({ ...next, id }); else store.delete(id);
        } catch { transaction.abort(); }
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error("Thumbnail storage failed."));
      transaction.onerror = () => reject(transaction.error);
    });
  } finally { database.close(); }
}

export async function loadSandboxProjects(): Promise<SandboxProject[] | null> {
  const database = await openProjectDatabase();
  let stored: SandboxProject[];
  try {
    const transaction = database.transaction([RECORD_STORE, PROJECT_FILES], "readonly");
    stored = await new Promise<SandboxProject[]>((resolve, reject) => {
      const request = transaction.objectStore(RECORD_STORE).getAll();
      request.onsuccess = () => Promise.all((request.result as SandboxProject[]).map(project =>
        readProjectFiles(transaction.objectStore(PROJECT_FILES), project))).then(resolve, reject);
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
  const legacyValue = localStorage.getItem(PROJECTS_KEY);
  if (!legacyValue) return stored.length ? stored : null;
  const merged = await importLegacyBackup(legacyValue, stored, {
    isImported: key => localStorage.getItem(key) === "1",
    markImported: key => localStorage.setItem(key, "1"),
    save: saveSandboxProjects,
  });
  return merged.length ? merged : null;
}

type LegacyImportStorage = {
  isImported: (key: string) => boolean;
  markImported: (key: string) => void;
  save: (projects: SandboxProject[], baseline: SandboxProject[]) => Promise<unknown>;
};

/** Keep the legacy value intact. Another tab may replace it during the write. */
export async function importLegacyBackup(value: string, stored: SandboxProject[], storage: LegacyImportStorage): Promise<SandboxProject[]> {
  const key = await legacyImportKey(value);
  if (storage.isImported(key)) return stored;
  let parsed: unknown;
  try { parsed = JSON.parse(value); } catch { throw new Error("Legacy project backup could not be read. It has been preserved."); }
  if (!Array.isArray(parsed) || !parsed.every(isLegacyProject))
    throw new Error("Legacy project backup could not be read. It has been preserved.");
  // Older clients stored language names such as ts and json. The current
  // editor uses three language categories and derives syntax from filenames.
  const normalized = parsed.map(project => ({
    ...project,
    files: project.files.map(file => ["html", "css", "js"].includes(file.lang)
      ? file : { ...file, lang: inferLang(file.name) }),
  }));
  const merged = mergeLegacyProjects(stored, normalized);
  if (merged.length !== stored.length) await storage.save(merged, stored);
  // A marker identifies precisely the imported value. A replacement remains
  // eligible for import, and a failed save never marks the backup as imported.
  storage.markImported(key);
  return merged;
}

async function legacyImportKey(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return `runium.legacy-projects-imported.v1:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

function isLegacyProject(value: unknown): value is SandboxProject {
  if (!value || typeof value !== "object") return false;
  const project = value as Partial<SandboxProject>;
  return typeof project.id === "string" && !!project.id && typeof project.name === "string"
    && Array.isArray(project.packages) && project.packages.every(item => typeof item === "string")
    && Array.isArray(project.files) && project.files.every(file => file && typeof file.id === "string"
      && !!file.id && typeof file.name === "string" && ["html", "css", "js", "ts", "tsx", "jsx", "json"].includes(file.lang)
      && typeof file.content === "string" && !file.unloaded)
    && new Set(project.files.map(file => file.id)).size === project.files.length;
}

/** Preserve divergent legacy copies instead of overwriting the current project. */
export function mergeLegacyProjects(stored: SandboxProject[], legacy: SandboxProject[]): SandboxProject[] {
  const merged = [...stored];
  for (const project of legacy) {
    const existing = merged.find(item => item.id === project.id);
    if (!existing) { merged.push(project); continue; }
    if (sameProject(existing, project)) continue;
    // A deterministic recovery ID makes retrying a failed migration idempotent.
    let suffix = 1;
    let id = `${project.id}-legacy-recovery`;
    while (merged.some(item => item.id === id && !sameProject(item, { ...project, id, name: `${project.name} (recovered)` }))) {
      id = `${project.id}-legacy-recovery-${++suffix}`;
    }
    if (!merged.some(item => item.id === id)) merged.push({ ...project, id, name: `${project.name} (recovered)` });
  }
  return merged;
}

async function migrateLegacyProjects(): Promise<void> {
  if (!localStorage.getItem(PROJECTS_KEY)) return;
  const migrate = async () => {
    const value = localStorage.getItem(PROJECTS_KEY);
    if (!value) return;
    const key = await legacyImportKey(value);
    if (localStorage.getItem(key) !== "1") await loadSandboxProjects();
    // The import marker is written only after the project transaction completes.
    // Old clients do not participate in this lock. Compare immediately before
    // removal to avoid deleting a replacement observed during the import.
    if (localStorage.getItem(key) === "1") removeUnchangedLegacyBackup(value, localStorage);
  };
  if (typeof navigator !== "undefined" && navigator.locks) {
    await navigator.locks.request("runium.legacy-project-migration.v1", migrate);
  } else {
    // New clients never write the legacy key. Without Web Locks, concurrent
    // imports remain protected by the project transaction and conflict checks.
    await migrate();
  }
}

/** Compare-before-remove protects cooperating clients. Older clients can still
 * write between these two localStorage operations because they do not use locks. */
export function removeUnchangedLegacyBackup(value: string, storage: Pick<Storage, "getItem" | "removeItem">): boolean {
  if (storage.getItem(PROJECTS_KEY) !== value) return false;
  storage.removeItem(PROJECTS_KEY);
  return true;
}

export function reconcileProjectWrites(existing: SandboxProject[], desired: SandboxProject[], baseline?: SandboxProject[]) {
  if (!baseline) return desired;
  const stored = new Map(existing.map(p => [p.id, p]));
  const before = new Map(baseline.map(p => [p.id, p]));
  const after = new Map(desired.map(p => [p.id, p]));
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id), next = after.get(id), current = stored.get(id);
    if (sameProject(old, next) || sameProject(current, next)) continue;
    if (!sameProject(current, old)) throw new Error("Project changed in another tab. Export your changes or resolve the conflict before saving.");
    if (next) stored.set(id, next); else stored.delete(id);
  }
  return [...stored.values()];
}

async function writeSandboxProjects(projects: SandboxProject[], baseline?: SandboxProject[]): Promise<SandboxProject[]> {
  const database = await openProjectDatabase();
  let committed: SandboxProject[] = [];
  let changed: SandboxProject[] = [];
  let failure: unknown;
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([RECORD_STORE, PROJECT_FILES], "readwrite");
      const records = transaction.objectStore(RECORD_STORE);
      const files = transaction.objectStore(PROJECT_FILES);
      const request = records.getAll();
      request.onsuccess = () => {
        const metadata = request.result as SandboxProject[];
        const before = new Map(baseline?.map(project => [project.id, project]));
        const after = new Map(projects.map(project => [project.id, project]));
        const stored = new Map(metadata.map(project => [project.id, project]));
        const ids = new Set([...before.keys(), ...after.keys(), ...stored.keys()]);
        // Only changed projects need their bodies for conflict detection.
        const pending: Promise<void>[] = [];
        for (const id of ids) {
          const old = before.get(id), next = after.get(id), current = stored.get(id);
          if (baseline && sameProject(old, next)) {
            if (current && next) {
              if (projectRevision(old) === storedRevision(current)) markProjectRevision(next, storedRevision(current));
              committed.push(next);
            }
            else if (current) pending.push(readProjectFiles(files, current).then(p => { committed.push(p); }));
            continue;
          }
          // A matching revision proves the baseline is still current. Read only
          // changed bodies when writing, and hydrate on conflicts or older callers.
          const trusted = current && old && projectRevision(old) !== undefined && projectRevision(old) === storedRevision(current);
          const work = trusted ? Promise.resolve(old) : current ? readProjectFiles(files, current) : Promise.resolve(undefined);
          pending.push(work.then(previous => {
            if (baseline && !sameProject(previous, old) && !sameProject(previous, next))
              throw new Error("Project changed in another tab. Export your changes or resolve the conflict before saving.");
            if (sameProject(previous, next)) { if (previous) committed.push(previous); return; }
            if (!next) {
              records.delete(id);
              for (const file of previous?.files ?? []) files.delete([id, file.id]);
              return;
            }
            putProjectFiles(files, next, previous);
            const revision = current ? storedRevision(current) + 1 : 1;
            records.put(storedProject(next, revision));
            markProjectRevision(next, revision);
            committed.push(next);
            changed.push(next);
          }));
        }
        Promise.all(pending).catch(error => { failure = error; transaction.abort(); });
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(failure ?? transaction.error);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Project save aborted."));
    });
  } finally { database.close(); }
  for (const project of changed) {
    if (automaticSnapshotsInFlight.has(project.id) || Date.now() - (lastAutomaticSnapshot.get(project.id) ?? 0) < 120_000) continue;
    // The project transaction is already committed. History must not delay the
    // saved state or block later edits while a snapshot is being written.
    automaticSnapshotsInFlight.add(project.id);
    void (async () => {
      try {
        const full = project.files.some(file => file.unloaded) ? await loadLibraryProject(project.id) : project;
        await saveProjectSnapshot(full, false);
      } catch (error) { console.warn("Automatic project history could not be saved.", error); }
      finally { automaticSnapshotsInFlight.delete(project.id); }
    })();
  }
  return committed;
}

export function saveSandboxProjects(projects: SandboxProject[], baseline?: SandboxProject[]): Promise<SandboxProject[]> {
  const snapshot = projects.map(snapshotProject);
  const base = baseline?.map(snapshotProject);
  pendingWriteCount += 1;
  const queuedAt = transitionVersion;
  const write = pendingProjectWrite.then(async () => {
    // Rebase queued writes over this tab's own earlier commits only.
    const adjusted = base && new Map(base.map(p => [p.id, p]));
    if (adjusted) for (const [id, transitions] of localTransitions) {
      for (const transition of transitions) {
        if (transition.version <= queuedAt || !sameProject(adjusted.get(id), transition.before)) continue;
        if (transition.after) adjusted.set(id, transition.after); else adjusted.delete(id);
      }
    }
    const effective = adjusted && [...adjusted.values()];
    const committed = await writeSandboxProjects(snapshot, effective);
    const version = ++transitionVersion;
    if (effective) {
      const before = new Map(effective.map(p => [p.id, p]));
      const after = new Map(snapshot.map(p => [p.id, p]));
      for (const id of new Set([...before.keys(), ...after.keys()])) {
        if (!sameProject(before.get(id), after.get(id)))
          localTransitions.set(id, [...(localTransitions.get(id) ?? []), { version, before: before.get(id), after: after.get(id) }].slice(-20));
      }
    }
    return committed;
  });
  const finish = () => { if (--pendingWriteCount === 0) localTransitions.clear(); };
  pendingProjectWrite = write.then(finish, finish);
  return write;
}

export async function loadProjectSnapshots(projectId: string): Promise<SandboxSnapshot[]> {
  const database = await openProjectDatabase();
  let snapshots: SandboxSnapshot[];
  try {
    const tx = database.transaction([SNAPSHOT_STORE, SNAPSHOT_FILES], "readonly");
    snapshots = await new Promise<SandboxSnapshot[]>((resolve, reject) => {
      const request = tx.objectStore(SNAPSHOT_STORE).get(projectId);
      request.onsuccess = () => {
        const stored = Array.isArray(request.result) ? request.result as SandboxSnapshot[] : [];
        const bodies = new Map<string, Promise<string>>();
        Promise.all(stored.map(async snapshot => snapshot.fileHashes
          ? { ...snapshot, project: await hydrateSnapshotProject(tx.objectStore(SNAPSHOT_FILES), snapshot.project, snapshot.fileHashes, bodies) }
          : snapshot)).then(resolve, reject);
      };
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
  return snapshots.sort((left, right) => right.createdAt - left.createdAt);
}

export async function saveProjectSnapshot(project: SandboxProject, force = true, options: { label?: string; description?: string; kind?: SandboxSnapshot["kind"]; always?: boolean } = {}): Promise<void> {
  if (project.files.some(file => file.unloaded)) throw new Error("Load the project source before saving a snapshot.");
  if (!force && Date.now() - (lastAutomaticSnapshot.get(project.id) ?? 0) < 120_000) return;
  const { metadata, fileHashes, storageHash } = await prepareSnapshotFiles(project);
  const retention = getProjectSnapshotRetention();
  const database = await openProjectDatabase();
  try { await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([SNAPSHOT_STORE, SNAPSHOT_FILES], "readwrite");
    const store = transaction.objectStore(SNAPSHOT_STORE);
    const bodies = transaction.objectStore(SNAPSHOT_FILES);
    const request = store.get(project.id);
    request.onsuccess = () => {
      const previous = Array.isArray(request.result) ? request.result as SandboxSnapshot[] : [];
      const latest = previous[previous.length - 1];
      if (latest) lastAutomaticSnapshot.set(project.id, latest.createdAt);
      if (!options.always && latest?.storageHash === storageHash) return;
      if (!force && latest && Date.now() - latest.createdAt < 120_000) return;
      const snapshot: SandboxSnapshot = { id: crypto.randomUUID(), projectId: project.id, projectName: project.name, createdAt: Date.now(), project: metadata,
        label: options.label?.trim().slice(0, 100), description: options.description?.trim().slice(0, 500), kind: options.kind ?? (force ? "manual" : "automatic"),
        fileHashes, storageHash, parentRevisionId: latest?.id };
      putSnapshotFiles(bodies, project, fileHashes);
      const retained = [...previous, snapshot].slice(-retention);
      store.put(retained, project.id);
      if (retained.length < previous.length + 1) pruneSnapshotFiles(bodies, project.id, retained);
      transaction.addEventListener("complete", () => lastAutomaticSnapshot.set(project.id, snapshot.createdAt), { once: true });
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error("Snapshot save aborted."));
  }); } finally { database.close(); }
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
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([SNAPSHOT_STORE, SNAPSHOT_FILES], "readwrite");
      const store = transaction.objectStore(SNAPSHOT_STORE);
      const request = store.get(projectId);
      request.onsuccess = () => {
        const previous = Array.isArray(request.result) ? request.result as SandboxSnapshot[] : [];
        const kept = previous.slice(-retention);
        if (kept.length !== previous.length) {
          store.put(kept, projectId);
          pruneSnapshotFiles(transaction.objectStore(SNAPSHOT_FILES), projectId, kept);
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error("Project history could not be updated."));
    });
  } finally { database.close(); }
  return loadProjectSnapshots(projectId);
}

export async function deleteProjectSnapshots(projectId: string): Promise<void> {
  const database = await openProjectDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([SNAPSHOT_STORE, SNAPSHOT_FILES], "readwrite");
    pruneSnapshotFiles(transaction.objectStore(SNAPSHOT_FILES), projectId, []);
    transaction.objectStore(SNAPSHOT_STORE).delete(projectId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
}
