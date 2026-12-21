import { inferLang, type IdeFile, type SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { mimeTypeForFile } from "../components/Utilities/codeStudioProjectImports";

export interface StudioFileHandle {
  kind: "file";
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: string | Uint8Array): Promise<void>; close(): Promise<void> }>;
}

export interface StudioDirectoryHandle {
  kind: "directory";
  name: string;
  entries(): AsyncIterableIterator<[string, StudioFileHandle | StudioDirectoryHandle]>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<StudioDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<StudioFileHandle>;
}

export interface StudioDirectoryContents {
  files: IdeFile[];
  folders: string[];
}

export interface StudioDirectoryChanges {
  conflicts: string[];
  writePaths: string[];
  externalOnly: string[];
  removedInRunium: string[];
}

const TEXT_EXTENSIONS = new Set([
  "c", "cc", "cpp", "css", "csv", "go", "h", "html", "htm", "java", "js", "json", "jsx", "md", "markdown", "mjml", "mjs", "mts", "njk", "nunjucks", "pug", "py", "rs", "sass", "scss", "sh", "sql", "styl", "stylus", "svelte", "toml", "ts", "tsx", "txt", "vue", "xml", "yaml", "yml",
]);

function isTextFile(file: File): boolean {
  const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  return TEXT_EXTENSIONS.has(extension) || file.type.startsWith("text/") || /(?:json|javascript|xml|yaml)/i.test(file.type);
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(binary);
}

function decodeDataUrl(content: string): Uint8Array | null {
  const match = content.match(/^data:([^;,]+);base64,([a-z\d+/]*={0,2})$/i);
  if (!match) return null;
  return Uint8Array.from(atob(match[2]!), char => char.charCodeAt(0));
}

export async function pickStudioDirectory(): Promise<StudioDirectoryHandle> {
  const picker = (window as Window & { showDirectoryPicker?: (options: { mode: "readwrite" }) => Promise<StudioDirectoryHandle> }).showDirectoryPicker;
  if (!picker) throw new Error("This browser does not support local folder access. Use Upload Folder or ZIP import instead.");
  return picker({ mode: "readwrite" });
}

export async function readStudioDirectory(root: StudioDirectoryHandle): Promise<StudioDirectoryContents> {
  const files: IdeFile[] = [];
  const folders: string[] = [];
  const visit = async (directory: StudioDirectoryHandle, prefix: string) => {
    for await (const [name, handle] of directory.entries()) {
      const path = prefix ? `${prefix}/${name}` : name;
      if (handle.kind === "directory") {
        folders.push(path);
        await visit(handle, path);
        continue;
      }
      const source = await handle.getFile();
      let content: string;
      if (isTextFile(source)) content = await source.text();
      else content = `data:${source.type || mimeTypeForFile(name)};base64,${encodeBase64(new Uint8Array(await source.arrayBuffer()))}`;
      files.push({ id: crypto.randomUUID(), name: path, lang: inferLang(name), content });
    }
  };
  await visit(root, "");
  return { files: files.sort((left, right) => left.name.localeCompare(right.name)), folders: folders.sort() };
}

export async function readStudioDirectoryFile(root: StudioDirectoryHandle, path: string): Promise<string | null> {
  const parts = path.split("/").filter(Boolean);
  if (!parts.length || parts.some(part => part === "." || part === "..")) throw new Error("Invalid local folder path.");
  let directory = root;
  for (const part of parts.slice(0, -1)) directory = await directory.getDirectoryHandle(part);
  try {
    const file = await (await directory.getFileHandle(parts.at(-1)!)).getFile();
    return isTextFile(file) ? file.text() : `data:${file.type || mimeTypeForFile(file.name)};base64,${encodeBase64(new Uint8Array(await file.arrayBuffer()))}`;
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError") return null;
    throw error;
  }
}

export async function writeStudioDirectoryFile(root: StudioDirectoryHandle, path: string, content: string): Promise<void> {
  const parts = path.split("/").filter(Boolean);
  if (!parts.length || parts.some(part => part === "." || part === "..")) throw new Error("Invalid local folder path.");
  let directory = root;
  for (const part of parts.slice(0, -1)) directory = await directory.getDirectoryHandle(part, { create: true });
  const file = await directory.getFileHandle(parts.at(-1)!, { create: true });
  const writable = await file.createWritable();
  try {
    const bytes = decodeDataUrl(content);
    await writable.write(bytes ?? content);
  } finally { await writable.close(); }
}

export function studioDirectorySnapshot(project: Pick<SandboxProject, "files">): Map<string, string> {
  return new Map(project.files.map(file => [file.name, file.content]));
}

export function compareStudioDirectoryChanges(
  baseline: Map<string, string>,
  local: Map<string, string>,
  disk: Map<string, string>,
): StudioDirectoryChanges {
  const paths = new Set([...baseline.keys(), ...local.keys(), ...disk.keys()]);
  const changed = (current: Map<string, string>, path: string) => baseline.has(path)
    ? !current.has(path) || current.get(path) !== baseline.get(path)
    : current.has(path);
  const conflicts: string[] = [];
  const writePaths: string[] = [];
  const externalOnly: string[] = [];
  const removedInRunium: string[] = [];
  for (const path of paths) {
    const localChanged = changed(local, path);
    const externalChanged = changed(disk, path);
    const differs = local.has(path) !== disk.has(path) || local.get(path) !== disk.get(path);
    if (localChanged && externalChanged && differs) conflicts.push(path);
    else if (localChanged && local.has(path)) writePaths.push(path);
    else if (externalChanged && !localChanged) externalOnly.push(path);
    if (localChanged && !local.has(path)) removedInRunium.push(path);
  }
  return { conflicts, writePaths, externalOnly, removedInRunium };
}
