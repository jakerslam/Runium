import { Buffer } from "buffer";
import type LightningFS from "@isomorphic-git/lightning-fs";

type Entry = { path: string; kind: "file" | "dir" | "symlink"; mode: number; mtimeMs: number; data?: Uint8Array; target?: string };
type Meta = { projectId: string; revision: number };
const DATABASE = "runium-git-durable-v1";
const ENCODER = new TextEncoder();

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("entries", { keyPath: ["projectId", "path"] });
      request.result.createObjectStore("repositories", { keyPath: "projectId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Git storage is unavailable."));
    request.onblocked = () => reject(new Error("Git storage is blocked by another tab. Close older Runium tabs and retry."));
  });
}

function storageError(error: unknown): Error {
  if (error instanceof DOMException && error.name === "QuotaExceededError")
    return new Error("Git could not be saved because browser storage is full. Free space or export a backup, then retry.");
  return error instanceof Error ? error : new Error("Git storage failed. Inspect or export the repository before retrying.");
}

function normalize(path: string): string {
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") { if (!parts.length) throw fsError("EINVAL", path); parts.pop(); }
    else parts.push(part);
  }
  return "/" + parts.join("/");
}
function parent(path: string) { return path.slice(0, path.lastIndexOf("/")) || "/"; }
function fsError(code: string, path: string): Error & { code: string } {
  return Object.assign(new Error(code + ": " + path), { code });
}
function directory(path: string, mode = 0o777): Entry { return { path, kind: "dir", mode, mtimeMs: Date.now() }; }

/** A private copy-on-write view. Nothing in this view is published until its
 * entries and revision are committed together in one IndexedDB transaction. */
export class StudioGitDurableFs {
  readonly changes = new Set<string>();
  private readonly entries: Map<string, Entry>;
  readonly promises = {
    // Changes remain private until withDurableStudioGit commits the entire
    // view. The caller's flush is a barrier within this in-memory view only;
    // the outer operation awaits the IndexedDB transaction before returning.
    flush: async () => {},
    stat: async (path: string) => this.stat(path, true),
    lstat: async (path: string) => this.stat(path, false),
    readdir: async (path: string) => {
      path = normalize(path);
      if (this.get(path).kind !== "dir") throw fsError("ENOTDIR", path);
      return [...this.entries.keys()].filter(key => key !== path && parent(key) === path).map(key => key.slice(key.lastIndexOf("/") + 1));
    },
    mkdir: async (path: string, options?: { mode?: number }) => {
      path = normalize(path);
      if (this.entries.has(path)) throw fsError("EEXIST", path);
      this.requireParent(path);
      this.put(directory(path, options?.mode));
    },
    rmdir: async (path: string) => {
      path = normalize(path);
      if (path === "/" || this.get(path).kind !== "dir") throw fsError("ENOTDIR", path);
      if ([...this.entries.keys()].some(key => key !== path && parent(key) === path)) throw fsError("ENOTEMPTY", path);
      this.remove(path);
    },
    readFile: async (path: string, options?: string | { encoding?: string }) => {
      const entry = this.get(path, true);
      if (entry.kind !== "file") throw fsError("EISDIR", path);
      const bytes = Buffer.from(entry.data ?? []);
      const encoding = typeof options === "string" ? options : options?.encoding;
      return encoding ? bytes.toString(encoding as BufferEncoding) : bytes;
    },
    writeFile: async (path: string, content: string | Uint8Array, options?: string | { mode?: number; encoding?: string }) => {
      path = normalize(path); this.requireParent(path);
      const old = this.entries.get(path);
      if (old?.kind === "dir") throw fsError("EISDIR", path);
      const encoding = typeof options === "string" ? options : options?.encoding;
      const data = typeof content === "string" ? Buffer.from(content, (encoding || "utf8") as BufferEncoding) : Buffer.from(content);
      this.put({ path, kind: "file", mode: (typeof options === "object" ? options?.mode : undefined) ?? old?.mode ?? 0o666, mtimeMs: Date.now(), data: new Uint8Array(data) });
    },
    unlink: async (path: string) => {
      path = normalize(path);
      if (this.get(path).kind === "dir") throw fsError("EISDIR", path);
      this.remove(path);
    },
    rename: async (from: string, to: string) => {
      from = normalize(from); to = normalize(to);
      if (from === to) return;
      this.get(from); this.requireParent(to);
      if (to.startsWith(from + "/")) throw fsError("EINVAL", to);
      const moved = [...this.entries.values()].filter(entry => entry.path === from || entry.path.startsWith(from + "/"));
      if (this.entries.has(to)) {
        if ([...this.entries.keys()].some(key => key.startsWith(to + "/"))) throw fsError("ENOTEMPTY", to);
        this.remove(to);
      }
      for (const entry of moved) this.remove(entry.path);
      for (const entry of moved) this.put({ ...entry, path: to + entry.path.slice(from.length) });
    },
    symlink: async (target: string, path: string) => {
      path = normalize(path); this.requireParent(path);
      if (this.entries.has(path)) throw fsError("EEXIST", path);
      this.put({ path, kind: "symlink", mode: 0o777, mtimeMs: Date.now(), target });
    },
    readlink: async (path: string) => {
      const entry = this.get(path);
      if (entry.kind !== "symlink") throw fsError("EINVAL", path);
      return entry.target!;
    },
    chmod: async (path: string, mode: number) => { const entry = this.get(path); this.put({ ...entry, mode }); },
  };

  constructor(entries: Entry[], migrated = false) {
    this.entries = new Map(entries.map(entry => [entry.path, entry]));
    if (!this.entries.has("/")) this.put(directory("/"));
    if (migrated) for (const key of this.entries.keys()) this.changes.add(key);
  }
  private put(entry: Entry) { this.entries.set(entry.path, entry); this.changes.add(entry.path); }
  private remove(path: string) { this.entries.delete(path); this.changes.add(path); }
  private requireParent(path: string) {
    if (this.get(parent(path), true).kind !== "dir") throw fsError("ENOTDIR", path);
  }
  private get(path: string, follow = false, depth = 0): Entry {
    path = normalize(path);
    const entry = this.entries.get(path);
    if (!entry) throw fsError("ENOENT", path);
    if (follow && entry.kind === "symlink") {
      if (depth > 16) throw fsError("ELOOP", path);
      return this.get(entry.target!.startsWith("/") ? entry.target! : parent(path) + "/" + entry.target, true, depth + 1);
    }
    return entry;
  }
  private stat(path: string, follow: boolean) {
    const entry = this.get(path, follow);
    return { type: entry.kind, mode: entry.mode | (entry.kind === "dir" ? 0o040000 : entry.kind === "symlink" ? 0o120000 : 0o100000),
      size: entry.data?.length ?? (entry.target ? ENCODER.encode(entry.target).length : 0),
      mtimeMs: entry.mtimeMs, ctimeMs: entry.mtimeMs, mtime: new Date(entry.mtimeMs), ctime: new Date(entry.mtimeMs),
      uid: 1, gid: 1, dev: 1, ino: 1,
      isFile: () => entry.kind === "file", isDirectory: () => entry.kind === "dir", isSymbolicLink: () => entry.kind === "symlink" };
  }
  record(path: string) { return this.entries.get(path); }
}

/** Read the old filesystem without changing or deleting it. The new store is
 * authoritative only after the complete copy and its metadata commit. */
async function readLegacy(projectId: string): Promise<Entry[]> {
  const { default: FS } = await import("@isomorphic-git/lightning-fs");
  const fs: InstanceType<typeof LightningFS> = new FS("lycium-git-" + projectId, { defer: true });
  const p = fs.promises;
  const entries: Entry[] = [];
  // A missing directory map can leave file inodes behind in the old database.
  // Preserve that evidence and refuse to initialize over an ambiguous repository.
  const hasLegacyFiles = async () => {
    const name = "lycium-git-" + projectId;
    const db = await openLegacyDatabase(name);
    try {
      if (!db.objectStoreNames.contains(name + "_files")) return false;
      return await new Promise<boolean>((resolve, reject) => {
        const tx = db.transaction(name + "_files", "readonly");
        const count = tx.objectStore(name + "_files").count(IDBKeyRange.bound(0, Number.MAX_SAFE_INTEGER));
        tx.oncomplete = () => resolve(count.result > 0);
        tx.onabort = () => reject(tx.error ?? new Error("Could not inspect legacy Git storage."));
      });
    } finally { db.close(); }
  };
  try { await p.stat("/project/.git/HEAD"); }
  catch (error) {
    if ((error as { code?: string }).code !== "ENOENT") throw error;
    if (await hasLegacyFiles()) throw new Error("Legacy Git data exists but its repository map is incomplete. Preserve this browser profile and export a source backup before recovery. Do not clear site data.");
  }
  const walk = async (path: string): Promise<void> => {
    const stat = await p.lstat(path);
    const common = { path, mode: stat.mode, mtimeMs: stat.mtimeMs };
    if (stat.isDirectory()) {
      entries.push({ ...common, kind: "dir" });
      for (const name of await p.readdir(path)) await walk((path === "/" ? "" : path) + "/" + name);
    } else if (stat.isSymbolicLink()) entries.push({ ...common, kind: "symlink", target: await p.readlink(path) });
    else {
      const bytes = await p.readFile(path);
      entries.push({ ...common, kind: "file", data: typeof bytes === "string" ? ENCODER.encode(bytes) : new Uint8Array(bytes) });
    }
  };
  try { await p.stat("/project"); } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return [directory("/")];
    throw error;
  }
  await walk("/");
  return entries;
}

function openLegacyDatabase(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Legacy Git storage could not be inspected."));
  });
}

async function load(db: IDBDatabase, projectId: string): Promise<{ meta?: Meta; entries: Entry[] }> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["repositories", "entries"], "readonly");
    const meta = tx.objectStore("repositories").get(projectId);
    const entries = tx.objectStore("entries").getAll(IDBKeyRange.bound([projectId, ""], [projectId, "\uffff"]));
    tx.oncomplete = () => resolve({ meta: meta.result as Meta | undefined, entries: entries.result as Entry[] });
    tx.onabort = () => reject(tx.error ?? new Error("Git storage read aborted."));
    tx.onerror = () => reject(tx.error);
  });
}

async function persist(db: IDBDatabase, projectId: string, revision: number, fs: StudioGitDurableFs) {
  return new Promise<void>((resolve, reject) => {
    let tx: IDBTransaction;
    try { tx = db.transaction(["repositories", "entries"], "readwrite", { durability: "strict" }); }
    catch (error) {
      if (!(error instanceof TypeError)) { reject(storageError(error)); return; }
      tx = db.transaction(["repositories", "entries"], "readwrite");
    }
    let failure: Error | undefined;
    const repos = tx.objectStore("repositories"), entries = tx.objectStore("entries");
    const current = repos.get(projectId);
    current.onsuccess = () => {
      if ((current.result as Meta | undefined)?.revision !== (revision || undefined)) {
        failure = new Error("Git changed in another tab. Reopen Source Control and review the latest state before retrying.");
        tx.abort(); return;
      }
      try {
        for (const path of fs.changes) {
          const entry = fs.record(path);
          if (entry) entries.put({ ...entry, projectId });
          else entries.delete([projectId, path]);
        }
        repos.put({ projectId, revision: revision + 1 } satisfies Meta);
      } catch (error) { failure = storageError(error); tx.abort(); }
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(failure ?? storageError(tx.error));
    tx.onerror = () => { failure ??= storageError(tx.error); };
  });
}

export async function withDurableStudioGit<T>(projectId: string, operation: (fs: StudioGitDurableFs) => Promise<T>, name = "operation",
  guard?: { expected?: number; readOnly: boolean; observed: (revision: number) => void }): Promise<T> {
  const run = async () => {
    const started = performance.now();
    const report = (phase: string, computationMs?: number) => window.dispatchEvent(new CustomEvent("runium:git-operation", {
      detail: { projectId, operation: name, phase, elapsedMs: performance.now() - started, computationMs },
    }));
    report("preparing");
    const db = await openDatabase().catch(error => { throw storageError(error); });
    try {
      const snapshot = await load(db, projectId);
      const revision = snapshot.meta?.revision ?? 0;
      if (guard?.expected !== undefined && guard.expected !== revision && !guard.readOnly)
        throw new Error("Git changed in another tab. Reopen Source Control and review the latest state before retrying.");
      const fs = new StudioGitDurableFs(snapshot.meta ? snapshot.entries : await readLegacy(projectId), !snapshot.meta);
      report("executing");
      const result = await operation(fs);
      if (fs.changes.size) {
        report("persisting", performance.now() - started);
        await persist(db, projectId, snapshot.meta?.revision ?? 0, fs);
      }
      guard?.observed(revision + (fs.changes.size ? 1 : 0));
      report("completed");
      return result;
    } catch (error) { report("failed"); throw error; }
    finally { db.close(); }
  };
  // The revision check also protects browsers without Web Locks and older tabs.
  return navigator.locks ? navigator.locks.request("runium:git-operation:" + projectId, run) : run();
}
