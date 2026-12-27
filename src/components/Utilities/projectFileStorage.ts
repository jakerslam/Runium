import type { SandboxProject } from "./codePlaygroundHelpers";

export const PROJECT_FILES = "project-file-content";
type FileRecord = { projectId: string; id: string; content: string };
type StoredProject = SandboxProject & { _storageRevision?: number };
const revisions = new WeakMap<SandboxProject, number>();
export function projectRevision(project?: SandboxProject) { return project && revisions.get(project); }
export function storedRevision(project: SandboxProject) { return (project as StoredProject)._storageRevision ?? 0; }
export function markProjectRevision(project: SandboxProject, revision: number) { revisions.set(project, revision); return project; }
export function storedProject(project: SandboxProject, revision: number): StoredProject {
  return { ...projectMetadata(project), _storageRevision: revision };
}

export function projectMetadata(project: SandboxProject): SandboxProject {
  const { _storageRevision: _revision, ...metadata } = project as StoredProject;
  return { ...metadata, files: project.files.map(({ unloaded: _unloaded, ...file }) => ({ ...file, content: "" })) };
}

export function snapshotProject(project: SandboxProject): SandboxProject {
  const snapshot = { ...structuredClone(projectMetadata(project)), files: project.files.map(file => ({ ...file })) };
  const revision = projectRevision(project);
  return revision === undefined ? snapshot : markProjectRevision(snapshot, revision);
}

// File bodies are immutable strings. Comparing them directly avoids serializing entire projects.
export function sameProject(a?: SandboxProject, b?: SandboxProject): boolean {
  if (a === b) return true;
  if (!a || !b || a.files.length !== b.files.length) return false;
  return JSON.stringify(projectMetadata(a)) === JSON.stringify(projectMetadata(b))
    && a.files.every((file, index) => file.unloaded === b.files[index].unloaded && file.content === b.files[index].content);
}

export function putProjectFiles(store: IDBObjectStore, project: SandboxProject, previous?: SandboxProject) {
  const old = new Map(previous?.files.map(file => [file.id, file.unloaded ? undefined : file.content]));
  const next = new Set(project.files.map(file => file.id));
  for (const file of previous?.files ?? []) if (!next.has(file.id)) store.delete([project.id, file.id]);
  for (const file of project.files) {
    if (file.unloaded) {
      if (!old.has(file.id)) throw new Error("Cannot save an unloaded file without a stored body.");
      continue;
    }
    if (!old.has(file.id) || old.get(file.id) !== file.content)
      store.put({ projectId: project.id, id: file.id, content: file.content } satisfies FileRecord);
  }
}

export function readProjectFiles(store: IDBObjectStore, metadata: SandboxProject): Promise<SandboxProject> {
  return new Promise((resolve, reject) => {
    const request = store.index("projectId").getAll(IDBKeyRange.only(metadata.id));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const files = new Map((request.result as FileRecord[]).map(file => [file.id, file.content]));
      if (metadata.files.some(file => !files.has(file.id))) {
        reject(new Error("Project file contents are missing from local storage."));
        return;
      }
      resolve(markProjectRevision({ ...projectMetadata(metadata), files: metadata.files.map(file => ({ ...file, content: files.get(file.id)! })) }, storedRevision(metadata)));
    };
  });
}

export function migrateProjectFiles(records: IDBObjectStore, files: IDBObjectStore) {
  const cursor = records.openCursor();
  cursor.onsuccess = () => {
    const entry = cursor.result;
    if (!entry) return;
    const project = entry.value as SandboxProject;
    putProjectFiles(files, project);
    entry.update(projectMetadata(project));
    entry.continue();
  };
}
