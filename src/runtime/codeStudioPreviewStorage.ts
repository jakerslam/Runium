const STORAGE_PREFIX = "runium.preview.storage.v1:";
export const MAX_STUDIO_PREVIEW_STORAGE_BYTES = 512 * 1024;

export type StudioPreviewStorage = Record<string, string>;
type StorageAdapter = Pick<Storage, "getItem" | "setItem">;

const storageKey = (projectId: string) => STORAGE_PREFIX + projectId;

function normalizeSnapshot(value: unknown): StudioPreviewStorage {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const normalized: StudioPreviewStorage = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string" || key.length > 8192) continue;
    normalized[key] = entry;
  }
  return normalized;
}

function assertWithinQuota(snapshot: StudioPreviewStorage): void {
  const size = new TextEncoder().encode(JSON.stringify(snapshot)).byteLength;
  if (size > MAX_STUDIO_PREVIEW_STORAGE_BYTES) {
    throw new DOMException("Preview storage quota exceeded.", "QuotaExceededError");
  }
}

export function readStudioPreviewStorage(projectId: string, storage: StorageAdapter = localStorage): StudioPreviewStorage {
  try {
    const serialized = storage.getItem(storageKey(projectId));
    if (!serialized || new TextEncoder().encode(serialized).byteLength > MAX_STUDIO_PREVIEW_STORAGE_BYTES) return {};
    return normalizeSnapshot(JSON.parse(serialized));
  } catch {
    return {};
  }
}

export function writeStudioPreviewStorage(projectId: string, snapshot: unknown, storage: StorageAdapter = localStorage): StudioPreviewStorage {
  const normalized = normalizeSnapshot(snapshot);
  assertWithinQuota(normalized);
  storage.setItem(storageKey(projectId), JSON.stringify(normalized));
  return normalized;
}
