import { readCodeArchive } from "./codeStudioArchive";
import { inferLang, type SandboxProject } from "./codePlaygroundHelpers";
import { decodeStudioTextFile, isStudioTextFile, studioBytesToDataUrl, studioMimeType } from "../../runtime/codeStudioFileContent";
import { IMPORT_LIMITS, scanImportEntries } from "../../runtime/codeStudioImportPolicy";

export { studioMimeType as mimeTypeForFile };


type Imported = SandboxProject["files"][number];
export type ImportChoice = "replace" | "skip" | "keep-both";

export async function readStudioUploads(uploaded: FileList | File[], signal?: AbortSignal): Promise<Imported[]> {
  const raw = Array.from(uploaded);
  const firstPath = raw[0]?.webkitRelativePath;
  const root = firstPath ? firstPath.split("/")[0] : "";
  const entries = raw.map(file => {
    const relative = (file.webkitRelativePath || file.name).replace(/^\/+/, "");
    const path = root && relative.startsWith(root + "/") ? relative.slice(root.length + 1) : relative;
    return { path, size: file.size, file };
  });
  const summary = scanImportEntries(entries);
  const { maxFiles, maxBytes } = IMPORT_LIMITS.folder;
  if (summary.selected.length > maxFiles || summary.selectedBytes > maxBytes) {
    const selMb = (summary.selectedBytes / (1024 * 1024)).toFixed(1);
    const excMb = (summary.excludedBytes / (1024 * 1024)).toFixed(1);
    throw new Error(`Folder import retains ${summary.selected.length} files (${selMb} MiB) after excluding ${summary.excluded.length} dependency/cache files (${excMb} MiB), exceeding the ${maxFiles}-file / ${Math.round(maxBytes / (1024 * 1024))} MiB limit.`);
  }
  const result: Imported[] = [];
  // Bound concurrent reads to avoid allocating thousands of buffers at once.
  for (let offset = 0; offset < summary.selected.length; offset += 32) {
    signal?.throwIfAborted();
    result.push(...await Promise.all(summary.selected.slice(offset, offset + 32).map(async ({ path: name, file }) => {
    if (name.split("/").some(part => !part || part === "." || part === ".." || part.includes("\\"))) throw new Error("Unsafe import path.");
    const isText = file.type.startsWith("text/") || isStudioTextFile(name);
    const content = isText ? decodeStudioTextFile(new Uint8Array(await file.arrayBuffer()), name) : await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return { id: crypto.randomUUID(), name, lang: inferLang(name), content };
    })));
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  signal?.throwIfAborted();
  return result;
}

export async function readStudioArchive(archive: File, signal?: AbortSignal): Promise<{ files: Imported[]; folders: string[] }> {
  const entries = await readCodeArchive(archive, "full", signal);
  const files: Imported[] = [], folders = new Set<string>();
  for (const [entryName, bytes] of Object.entries(entries)) {
    signal?.throwIfAborted();
    const name = entryName.replace(/\\/g, "/");
    const parts = name.split("/").filter(Boolean);
    if (!parts.length) continue;
    const path = parts.join("/");
    const count = name.endsWith("/") ? parts.length : parts.length - 1;
    for (let i = 1; i <= count; i++) folders.add(parts.slice(0, i).join("/"));
    if (name.endsWith("/")) continue;
    files.push({ id: crypto.randomUUID(), name: path, lang: inferLang(path), content: isStudioTextFile(path) ? decodeStudioTextFile(bytes, path) : studioBytesToDataUrl(bytes, studioMimeType(path)) });
    if (files.length % 64 === 0) await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  return { files, folders: [...folders] };
}

export function mergeStudioImports(project: SandboxProject, incoming: Imported[], folders: string[], choice: ImportChoice | ReadonlyMap<string, ImportChoice>) {
  const byName = new Map(project.files.map(file => [file.name, file]));
  const added: string[] = [];
  for (const file of incoming) {
    let name = file.name;
    const existing = byName.get(name);
    const fileChoice = typeof choice === "string" ? choice : choice.get(file.name) ?? "replace";
    if (existing && fileChoice === "skip") continue;
    if (existing && fileChoice === "keep-both") {
      const dot = name.lastIndexOf("."), split = dot > name.lastIndexOf("/") ? dot : name.length;
      const stem = name.slice(0, split), extension = name.slice(split);
      let index = 2;
      do { name = stem + " (" + index++ + ")" + extension; } while (byName.has(name));
    }
    byName.set(name, { ...file, name, id: byName.get(name)?.id ?? file.id });
    added.push(name);
  }
  const parents = added.flatMap(name => name.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/")));
  const importedPage = added.find(name => /\.html?$/i.test(name));
  return { project: { ...project, ...(importedPage ? { previewDocument: importedPage } : {}), files: [...byName.values()], folders: [...new Set([...(project.folders ?? []), ...folders, ...parents])] }, firstId: added[0] ? byName.get(added[0])?.id : undefined };
}
