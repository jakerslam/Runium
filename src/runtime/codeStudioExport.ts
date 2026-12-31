import { strToU8, zipSync } from "fflate";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { isSensitiveConfigPath } from "./codeStudioImportPolicy";
import { studioProjectRevisionId, studioSha256Hex } from "./codeStudioRevision";

/** Omit known secret-bearing paths from portable exports without changing the workspace. */
export function portableStudioProject(project: SandboxProject): SandboxProject {
  const files = project.files.filter(file => !isSensitiveConfigPath(file.name));
  return { ...project, files,
    ...(project.entryFile && isSensitiveConfigPath(project.entryFile) ? { entryFile: undefined } : {}),
    ...(project.previewDocument && isSensitiveConfigPath(project.previewDocument) ? { previewDocument: undefined } : {}) };
}

/** Portable source archive shared by downloads and permissioned agent exports. */
export function studioArchive(files: SandboxProject["files"], folders: string[] = []): Uint8Array<ArrayBuffer> {
  const entries: Record<string, Uint8Array> = Object.create(null) as Record<string, Uint8Array>;
  if (files.length > 2000 || folders.length > 2000) throw new Error("Source ZIP supports up to 2,000 files and 2,000 folders. Your project remains unchanged.");
  const add = (path: string, bytes: Uint8Array) => {
    if (!path || path.startsWith("/") || path.split("/").some(part => !part || part === "." || part === ".." || part.includes("\\"))) throw new Error("Invalid archive path.");
    if (Object.hasOwn(entries, path)) throw new Error("Duplicate archive path.");
    entries[path] = bytes;
  };
  let size = 0;
  for (const file of files) {
    if (isSensitiveConfigPath(file.name)) continue;
    const binary = file.content.match(/^data:[^;]+;base64,(.*)$/s);
    const bytes = binary ? Uint8Array.from(atob(binary[1]!), char => char.charCodeAt(0)) : strToU8(file.content);
    size += bytes.length;
    if (size > 32 * 1024 * 1024) throw new Error("Source ZIP supports up to 32 MiB of content. Your project remains unchanged.");
    add(file.name, bytes);
  }
  for (const folder of folders) if (folder) { add(folder.replace(/\/$/, ""), new Uint8Array()); const path = folder.replace(/\/$/, ""); entries[path + "/"] = entries[path]!; delete entries[path]; }
  return zipSync(entries);
}

export function studioArchiveBase64(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

export async function studioBuildManifest(project: SandboxProject, pages: { name: string; html: string }[]) {
  const encoder = new TextEncoder();
  const sourceRevisionId = await studioProjectRevisionId(project);
  const outputs = await Promise.all(pages.map(async page => ({
    path: `dist/${page.name}`,
    sha256: await studioSha256Hex(encoder.encode(page.html)),
  })));
  const buildId = await studioSha256Hex(encoder.encode(JSON.stringify({ sourceRevisionId, outputs })));
  return { format: 1, sourceRevisionId, buildId, outputs };
}

export async function studioBuildArchive(project: SandboxProject, signal?: AbortSignal) {
  // Keep the exported source and generated files on the same revision while compilation runs.
  const revision = portableStudioProject(structuredClone(project));
  const { buildPlaygroundPages } = await import("../components/Utilities/playgroundExport");
  const pages = await buildPlaygroundPages(revision, signal);
  const manifest = await studioBuildManifest(revision, pages);
  const readme = `# ${revision.name}\n\nServe the dist directory with a static HTTP server. Open the desired HTML entry page.\n\nEditable source is in src/. External CDN dependencies require network access.\n\nbuild-manifest.json records the source revision and SHA-256 hashes of generated pages.\n`;
  const publicFiles = revision.files.flatMap(file => {
    const publicPath = file.name.startsWith("public/") ? file.name.slice("public/".length) : file.content.startsWith("data:") ? file.name : "";
    return publicPath ? [{ ...file, name: `dist/${publicPath}` }] : [];
  });
  return studioArchive([
    ...revision.files.map(file => ({ ...file, name: `src/${file.name}` })),
    ...pages.map(page => ({ id: "dist:" + page.name, name: `dist/${page.name}`, lang: "html" as const, content: page.html })),
    ...publicFiles,
    { id: "config", name: "playground.json", lang: "js", content: JSON.stringify(revision, null, 2) },
    { id: "manifest", name: "build-manifest.json", lang: "js", content: JSON.stringify(manifest, null, 2) },
    { id: "readme", name: "README.md", lang: "html", content: readme },
  ]);
}
