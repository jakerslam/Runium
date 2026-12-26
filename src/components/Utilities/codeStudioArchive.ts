import { unzip } from "fflate";
import { DEFAULT_IMPORT_EXCLUDED_DIRS, isSensitiveConfigPath, IMPORT_LIMITS } from "../../runtime/codeStudioImportPolicy";

export const MAX_SOURCE_ARCHIVE_BYTES = IMPORT_LIMITS.archiveSource.maxCompressedBytes;
export const MAX_CODE_ARCHIVE_BYTES = IMPORT_LIMITS.archiveFull.maxCompressedBytes;

export function sourceProfilePath(name: string) {
  const parts = name.split("/");
  return !parts.slice(0, -1).some(part => DEFAULT_IMPORT_EXCLUDED_DIRS.has(part.toLowerCase()))
    && !isSensitiveConfigPath(name) && !parts.some(part => part.startsWith(".private"));
}

/** Validate the directory before extraction and cancel the worker when the import is abandoned. */
export async function readCodeArchive(file: File, profile: "full" | "source" = "full", signal?: AbortSignal): Promise<Record<string, Uint8Array>> {
  const limits = profile === "source" ? IMPORT_LIMITS.archiveSource : IMPORT_LIMITS.archiveFull;
  if (file.size > limits.maxCompressedBytes) throw new Error("Compressed archive exceeds the import size limit.");
  signal?.throwIfAborted();
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();
  let total = 0, count = 0, selected = 0, metadataBytes = 0;
  const names = new Set<string>();
  return new Promise((resolve, reject) => {
    let terminate: (() => void) | undefined;
    const abort = () => { terminate?.(); reject(signal?.reason ?? new DOMException("Import cancelled.", "AbortError")); };
    signal?.addEventListener("abort", abort, { once: true });
    try {
      terminate = unzip(bytes, { filter: entry => {
        if (++count > limits.maxEntries) throw new Error(`Archive contains more than ${limits.maxEntries} entries.`);
        const name = entry.name.replace(/\\/g, "/");
        if (name.startsWith("/") || /^[a-z]:/i.test(name) || name.includes("\0") || name.split("/").some((part, index, parts) => part === ".." || part === "." || (!part && index < parts.length - 1)))
          throw new Error(`Unsafe archive path: ${entry.name}`);
        const key = name.toLowerCase();
        if (names.has(key)) throw new Error(`Conflicting archive path: ${name}`);
        names.add(key);
        if (!Number.isSafeInteger(entry.originalSize) || entry.originalSize < 0) throw new Error("Invalid archive size.");
        metadataBytes += entry.originalSize;
        if (metadataBytes > IMPORT_LIMITS.archiveSource.maxMetadataBytes) throw new Error("Archive metadata exceeds the safety limit.");
        if (profile === "source" && (name.endsWith("/") || !sourceProfilePath(name))) return false;
        if (++selected > IMPORT_LIMITS.archiveSource.maxSelectedFiles) throw new Error("Archive selects too many files.");
        total += entry.originalSize;
        if (!Number.isSafeInteger(total) || total > limits.maxExpandedBytes) throw new Error("Expanded archive exceeds the import size limit.");
        return true;
      } }, (error, result) => {
        signal?.removeEventListener("abort", abort);
        if (error) reject(error); else resolve(result);
      });
    } catch (error) {
      signal?.removeEventListener("abort", abort);
      terminate?.();
      reject(error);
    }
  });
}
