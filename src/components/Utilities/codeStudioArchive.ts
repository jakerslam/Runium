import { unzipSync } from "fflate";

export const MAX_SOURCE_ARCHIVE_BYTES = 32 * 1024 * 1024;
export function sourceProfilePath(name: string) {
  return !name.split("/").some(part => part.startsWith(".") || ["node_modules", "dist", "build", "coverage", "__pycache__"].includes(part.toLowerCase())) &&
    /(?:\.(?:[cm]?[jt]sx?|html?|css|scss|sass|less|md|py|json|ya?ml|toml|svg)|(?:^|\/)Dockerfile)$/i.test(name) &&
    !/(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|credentials\.json|secrets\.json)$/i.test(name);
}
export const MAX_CODE_ARCHIVE_BYTES = 10 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 512;

/** Bound extraction before allocating output buffers; never normalize traversal into a valid path. */
export async function readCodeArchive(file: File, profile: "full" | "source" = "full"): Promise<Record<string, Uint8Array>> {
  if (file.size > (profile === "source" ? MAX_SOURCE_ARCHIVE_BYTES : MAX_CODE_ARCHIVE_BYTES)) throw new Error("Import exceeds the 10 MiB limit.");
  let total = 0;
  let count = 0;
  let selected = 0;
  let metadataBytes = 0;
  const names = new Set<string>();
  return unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: entry => {
    if (++count > (profile === "source" ? 5000 : MAX_ARCHIVE_ENTRIES)) throw new Error("Archive exceeds the 512 entry limit.");
    const name = entry.name.replace(/\\/g, "/");
    if (name.startsWith("/") || /^[a-z]:/i.test(name) || name.split("/").some(part => part === ".." || part === ".")) {
      throw new Error(`Unsafe archive path: ${entry.name}`);
    }
    const key = name.toLowerCase();
    if (names.has(key)) throw new Error(`Conflicting archive path: ${name}`);
    names.add(key);
    if (!Number.isSafeInteger(entry.originalSize) || entry.originalSize < 0) throw new Error("Invalid archive size.");
    metadataBytes += entry.originalSize;
    if (profile === "source" && metadataBytes > 128 * 1024 * 1024) throw new Error("Archive metadata exceeds the safety limit.");
    if (profile === "source" && (name.endsWith("/") || !sourceProfilePath(name))) return false;
    if (++selected > (profile === "source" ? 2000 : MAX_ARCHIVE_ENTRIES)) throw new Error("Too many selected files.");
    total += entry.originalSize;
    if (!Number.isSafeInteger(total) || total > (profile === "source" ? 16 * 1024 * 1024 : MAX_CODE_ARCHIVE_BYTES)) throw new Error("Expanded archive exceeds the 10 MiB limit.");
    return true;
  } });
}
