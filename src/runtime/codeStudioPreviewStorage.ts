const STORAGE_PREFIX = "runium.preview.storage.v1:";
export const MAX_STUDIO_PREVIEW_STORAGE_BYTES = 512 * 1024;

export type StudioPreviewStorage = Record<string, string>;
export class PreviewStorageConflictError extends Error {}
type StorageAdapter = Pick<Storage, "getItem" | "setItem">;

const storageKey = (projectId: string) => STORAGE_PREFIX + projectId;

function normalizeSnapshot(value: unknown): StudioPreviewStorage {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new TypeError("Preview storage must be a string map.");
  }
  const entries: [string, string][] = [];
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string" || key.length > 8192) {
      throw new TypeError("Preview storage contains an invalid key or value.");
    }
    entries.push([key, entry]);
  }
  // Object.fromEntries preserves keys such as "__proto__" as own properties.
  return Object.fromEntries(entries);
}

function assertWithinQuota(snapshot: StudioPreviewStorage): void {
  const size = new TextEncoder().encode(JSON.stringify(snapshot)).byteLength;
  if (size > MAX_STUDIO_PREVIEW_STORAGE_BYTES) {
    throw new DOMException("Preview storage quota exceeded.", "QuotaExceededError");
  }
}

export function readStudioPreviewStorage(projectId: string, storage: StorageAdapter = localStorage): StudioPreviewStorage {
  const serialized = storage.getItem(storageKey(projectId));
  if (serialized === null) return {};
  if (new TextEncoder().encode(serialized).byteLength > MAX_STUDIO_PREVIEW_STORAGE_BYTES)
    throw new Error("Stored preview data exceeds the recovery limit.");
  return normalizeSnapshot(JSON.parse(serialized));
}

export function writeStudioPreviewStorage(projectId: string, snapshot: unknown, storage: StorageAdapter = localStorage): StudioPreviewStorage {
  const normalized = normalizeSnapshot(snapshot);
  assertWithinQuota(normalized);
  // A failed read must never turn an existing snapshot into an empty replacement.
  readStudioPreviewStorage(projectId, storage);
  storage.setItem(storageKey(projectId), JSON.stringify(normalized));
  return normalized;
}

/** Serialize cooperating preview hosts and reject stale snapshots before writing. */
export async function commitStudioPreviewStorage(projectId: string, snapshot: unknown, base: unknown): Promise<StudioPreviewStorage> {
  if (!navigator.locks) throw new Error("Preview storage requires browser locking support.");
  return navigator.locks.request(storageKey(projectId), () => {
    const expected = normalizeSnapshot(base);
    const current = readStudioPreviewStorage(projectId);
    const keys = Object.keys(current);
    if (keys.length !== Object.keys(expected).length || keys.some(key => !Object.hasOwn(expected, key) || current[key] !== expected[key])) {
      throw new PreviewStorageConflictError("Preview data changed in another window. Reload the preview before saving.");
    }
    return writeStudioPreviewStorage(projectId, snapshot);
  });
}
