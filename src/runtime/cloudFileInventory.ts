import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

// A file inventory is one part of a future cloud revision. It is not a backup.
export type CloudFileEntry = {
  id: string;
  path: string;
  lang: "html" | "css" | "js";
  encoding: "utf8";
  sha256: string;
  bytes: number;
};
export type CloudFileInventory = { schemaVersion: 1; files: CloudFileEntry[] };
const MAX_FILES = 10_000;
const MAX_FILE_BYTES = 32 * 1024 * 1024;
const MAX_TOTAL_BYTES = 128 * 1024 * 1024;
const encoder = new TextEncoder();

function validPath(path: unknown): path is string {
  return typeof path === "string" && path.length > 0 && path.length <= 1024 &&
    new TextDecoder("utf-8", { ignoreBOM: true }).decode(encoder.encode(path)) === path &&
    !/[\\\u0000-\u001f\u007f]/.test(path) && !/^[a-z]:/i.test(path) &&
    path.split("/").every(part => part !== "" && part !== "." && part !== "..");
}

async function hash(bytes: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Hash the exact UTF-8 representation, including binary data URLs used by local projects. */
export async function createCloudFileInventory(project: Pick<SandboxProject, "files">) {
  if (project.files.length > MAX_FILES) throw new Error("Too many project files.");
  // Capture one coherent in-memory snapshot before yielding to hashing.
  const source = project.files.map(file => ({ ...file }));
  const blobs = new Map<string, Uint8Array<ArrayBuffer>>();
  const files: CloudFileEntry[] = [];
  let total = 0;
  for (const file of source) {
    if (file.unloaded) throw new Error("Load all project files before preparing a backup.");
    if (!validPath(file.name)) throw new Error("Project contains an unsafe file path.");
    if (typeof file.content !== "string" || file.content.length > MAX_FILE_BYTES)
      throw new Error("Project exceeds the proposed backup size limit.");
    const bytes = encoder.encode(file.content);
    if (new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes) !== file.content)
      throw new Error("Project contains text that cannot be encoded losslessly as UTF-8.");
    total += bytes.byteLength;
    if (bytes.byteLength > MAX_FILE_BYTES || total > MAX_TOTAL_BYTES) throw new Error("Project exceeds the proposed backup size limit.");
    const sha256 = await hash(bytes);
    files.push({ id: file.id, path: file.name, lang: file.lang, encoding: "utf8", sha256, bytes: bytes.byteLength });
    blobs.set(sha256, bytes);
  }
  files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const inventory: CloudFileInventory = { schemaVersion: 1, files };
  validateCloudFileInventory(inventory);
  return { inventory, blobs };
}

/** Validate untrusted metadata before fetching or restoring any object. */
export function validateCloudFileInventory(value: unknown): asserts value is CloudFileInventory {
  if (!value || typeof value !== "object") throw new Error("Invalid file inventory.");
  const inventory = value as { schemaVersion?: unknown; files?: unknown };
  if (inventory.schemaVersion !== 1 || !Array.isArray(inventory.files) || inventory.files.length > MAX_FILES)
    throw new Error("Unsupported or invalid file inventory.");
  const paths = new Set<string>();
  const ids = new Set<string>();
  let total = 0;
  for (const raw of inventory.files) {
    if (!raw || typeof raw !== "object") throw new Error("Invalid file entry.");
    const file = raw as Partial<CloudFileEntry>;
    if (typeof file.id !== "string" || !file.id || file.id.length > 200 || ids.has(file.id) ||
      !validPath(file.path) || paths.has(file.path) || !["html", "css", "js"].includes(file.lang ?? "") ||
      file.encoding !== "utf8" || typeof file.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(file.sha256) ||
      !Number.isSafeInteger(file.bytes) || file.bytes! < 0 || file.bytes! > MAX_FILE_BYTES)
      throw new Error("Invalid or duplicate file entry.");
    paths.add(file.path);
    ids.add(file.id);
    total += file.bytes!;
    if (total > MAX_TOTAL_BYTES) throw new Error("Project exceeds the proposed backup size limit.");
  }
  for (const path of paths) {
    const parts = path.split("/");
    parts.pop();
    while (parts.length) {
      if (paths.has(parts.join("/"))) throw new Error("File and directory paths conflict.");
      parts.pop();
    }
  }
}

/** Verify every referenced body before returning any restored files. */
export async function verifyCloudFileInventory(value: unknown, blobs: ReadonlyMap<string, Uint8Array<ArrayBuffer>>) {
  validateCloudFileInventory(value);
  const entries = value.files.map(file => ({ ...file }));
  const bodies = new Map<string, Uint8Array<ArrayBuffer>>();
  for (const file of entries) {
    const bytes = blobs.get(file.sha256);
    if (!bytes || bytes.byteLength !== file.bytes)
      throw new Error("Backup file is missing or failed integrity verification.");
    if (!bodies.has(file.sha256)) bodies.set(file.sha256, new Uint8Array(bytes));
  }
  const files: SandboxProject["files"] = [];
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  for (const file of entries) {
    const bytes = bodies.get(file.sha256);
    if (!bytes || bytes.byteLength !== file.bytes || await hash(bytes) !== file.sha256)
      throw new Error("Backup file is missing or failed integrity verification.");
    files.push({ id: file.id, name: file.path, lang: file.lang, content: decoder.decode(bytes) });
  }
  return files;
}
