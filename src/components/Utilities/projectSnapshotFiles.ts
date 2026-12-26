import type { SandboxProject } from "./codePlaygroundHelpers";
import { projectMetadata } from "./projectFileStorage";

export const SNAPSHOT_FILES = "snapshot-file-content";
export type SnapshotFiles = Record<string, string>;
type CachedHash = { content: string; hash: string };
const hashes = new Map<string, Map<string, CachedHash>>();

async function hashText(content: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Hash individual bodies so history never serializes a whole repository at once. */
export async function prepareSnapshotFiles(project: SandboxProject) {
  let cache = hashes.get(project.id);
  if (!cache) {
    if (hashes.size >= 8) hashes.delete(hashes.keys().next().value!);
    cache = new Map();
    hashes.set(project.id, cache);
  }
  const next = new Map<string, CachedHash>();
  const fileHashes: SnapshotFiles = Object.create(null) as SnapshotFiles;
  for (let offset = 0; offset < project.files.length; offset += 32) {
    await Promise.all(project.files.slice(offset, offset + 32).map(async file => {
      const prior = cache!.get(file.id);
      const hash = prior?.content === file.content ? prior.hash : await hashText(file.content);
      next.set(file.id, { content: file.content, hash });
      fileHashes[file.id] = hash;
    }));
  }
  hashes.set(project.id, next);
  const metadata = projectMetadata(project);
  const orderedHashes = Object.fromEntries(project.files.map(file => [file.id, fileHashes[file.id]!]));
  const storageHash = await hashText(JSON.stringify([metadata, orderedHashes]));
  return { metadata, fileHashes: orderedHashes, storageHash };
}

export function putSnapshotFiles(store: IDBObjectStore, project: SandboxProject, fileHashes: SnapshotFiles) {
  const unique = new Map(project.files.map(file => [fileHashes[file.id]!, file.content]));
  for (const [hash, content] of unique) {
    const key = [project.id, hash];
    const request = store.getKey(key);
    request.onsuccess = () => { if (request.result === undefined) store.put({ projectId: project.id, hash, content }); };
  }
}

export async function hydrateSnapshotProject(store: IDBObjectStore, project: SandboxProject, fileHashes: SnapshotFiles, bodies = new Map<string, Promise<string>>()) {
  for (const hash of new Set(Object.values(fileHashes))) {
    if (bodies.has(hash)) continue;
    bodies.set(hash, new Promise((resolve, reject) => {
      const request = store.get([project.id, hash]);
      request.onsuccess = () => request.result ? resolve(request.result.content as string) : reject(new Error("Snapshot content is missing."));
      request.onerror = () => reject(request.error);
    }));
  }
  const files = await Promise.all(project.files.map(async file => {
    const body = bodies.get(fileHashes[file.id]!);
    if (!body) throw new Error("Snapshot file reference is missing.");
    return { ...file, content: await body };
  }));
  return { ...project, files };
}

/** Remove content no longer referenced by retained snapshots in the same transaction. */
export function pruneSnapshotFiles(store: IDBObjectStore, projectId: string, retained: { fileHashes?: SnapshotFiles }[]) {
  const used = new Set(retained.flatMap(snapshot => Object.values(snapshot.fileHashes ?? {})));
  const cursor = store.index("projectId").openCursor(IDBKeyRange.only(projectId));
  cursor.onsuccess = () => {
    const entry = cursor.result;
    if (!entry) return;
    if (!used.has(entry.value.hash as string)) entry.delete();
    entry.continue();
  };
}
