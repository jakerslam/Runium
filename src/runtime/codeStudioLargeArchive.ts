import { Zip, ZipDeflate, ZipPassThrough, strToU8 } from "fflate";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { isSensitiveConfigPath, IMPORT_LIMITS } from "./codeStudioImportPolicy";
import { studioDataUrlToBytes } from "./codeStudioFileContent";

export const LARGE_ARCHIVE_LIMITS = {
  files: IMPORT_LIMITS.archiveFull.maxEntries,
  entries: IMPORT_LIMITS.archiveFull.maxEntries,
  bytes: IMPORT_LIMITS.folder.maxBytes,
  archiveBytes: 272 * 1024 * 1024,
} as const;

export type ArchiveProgress = { completed: number; total: number };

/** Stream ZIP32 entries without retaining decoded copies of the entire project.
 * Run in a worker for UI downloads. No output is published until the ZIP closes.
 */
export async function writeStudioLargeArchive(
  files: SandboxProject["files"], folders: string[],
  emit: (chunk: Uint8Array) => void, progress: (value: ArchiveProgress) => void = () => {},
) {
  const included = files.filter(file => !isSensitiveConfigPath(file.name));
  if (included.some(file => file.unloaded)) throw new Error("Source files are not fully loaded. Reload the project source before exporting.");
  const directories = folders.filter(Boolean).map(path => path.replace(/\/$/, ""));
  if (included.length > LARGE_ARCHIVE_LIMITS.files || directories.length > LARGE_ARCHIVE_LIMITS.entries)
    throw new Error("Source ZIP exceeds the 20,000-entry safety limit. Your project remains unchanged.");
  const paths = new Set<string>();
  const validate = (path: string) => {
    if (!path || path.startsWith("/") || /^[a-z]:/i.test(path) || /[\\:\x00-\x1f]/.test(path) ||
      path.split("/").some(part => !part || part === "." || part === "..") ||
      strToU8(path).length > 65534) throw new Error("Invalid archive path: " + path);
    const key = path.toLowerCase();
    if (paths.has(key)) throw new Error("Conflicting archive path: " + path);
    paths.add(key);
  };
  for (const file of included) validate(file.name);
  for (const folder of directories) validate(folder);
  const filePaths = new Set(included.map(file => file.name.toLowerCase()));
  for (const path of [...included.map(file => file.name), ...directories]) {
    const parts = path.toLowerCase().split("/");
    for (let i = 1; i < parts.length; i++) {
      if (filePaths.has(parts.slice(0, i).join("/"))) throw new Error("Archive file conflicts with a directory: " + path);
    }
  }
  // Nonempty directories are implicit in ZIP paths. Avoid spending entries on
  // them, especially for large repositories with deeply nested trees.
  const parents = new Set<string>();
  for (const path of [...included.map(file => file.name), ...directories]) {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) parents.add(parts.slice(0, i).join("/").toLowerCase());
  }
  const emptyDirectories = directories.filter(path => !parents.has(path.toLowerCase()));
  if (included.length + emptyDirectories.length > LARGE_ARCHIVE_LIMITS.entries)
    throw new Error("Source ZIP exceeds the 20,000-entry safety limit. Your project remains unchanged.");
  let failure: Error | undefined;
  let outputBytes = 0;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    else if (chunk.length) {
      outputBytes += chunk.length;
      if (outputBytes > LARGE_ARCHIVE_LIMITS.archiveBytes) failure = new Error("Source ZIP exceeds the 272 MiB archive safety limit. Your project remains unchanged.");
      else emit(chunk);
    }
  });
  const total = included.length + emptyDirectories.length;
  let completed = 0, size = 0;
  progress({ completed, total });
  for (const file of included) {
    const binary = /^data:[^,]*;base64,/i.test(file.content);
    const bytes = binary ? studioDataUrlToBytes(file.content) : strToU8(file.content);
    size += bytes.length;
    if (size > LARGE_ARCHIVE_LIMITS.bytes) throw new Error("Source ZIP exceeds the 256 MiB safety limit. Your project remains unchanged.");
    // Already-compressed binary assets are stored without recompression.
    const entry = binary ? new ZipPassThrough(file.name) : new ZipDeflate(file.name, { level: 1 });
    zip.add(entry);
    if (!bytes.length) entry.push(new Uint8Array(), true);
    for (let offset = 0; offset < bytes.length; offset += 65536)
      entry.push(bytes.subarray(offset, offset + 65536), offset + 65536 >= bytes.length);
    if (failure) throw failure;
    progress({ completed: ++completed, total });
    if (completed % 32 === 0) await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  for (const folder of emptyDirectories) {
    const entry = new ZipPassThrough(folder + "/");
    zip.add(entry);
    entry.push(new Uint8Array(), true);
    progress({ completed: ++completed, total });
    if (completed % 32 === 0) await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  zip.end();
  if (failure) throw failure;
}
