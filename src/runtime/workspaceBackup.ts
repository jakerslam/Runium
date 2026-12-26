import { portableStudioProject } from "./codeStudioExport";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { parsePlaygroundManifest } from "../components/Utilities/playgroundManifest";
import { emptyMetadata, type LibraryMetadata, type LibraryState } from "./projectLibraryModel";

export const MAX_WORKSPACE_BACKUP_BYTES = 50 * 1024 * 1024;
export function createWorkspaceBackup(projects: SandboxProject[], library?: LibraryState) {
  const included = new Set(projects.map(project => project.id));
  return { format: "runium-workspace", version: 1, createdAt: new Date().toISOString(), projects: structuredClone(projects.map(portableStudioProject)),
    ...(library ? { library: structuredClone({ collections: library.collections,
      projects: Object.fromEntries(Object.entries(library.projects).filter(([id]) => included.has(id))) }) } : {}) };
}

/** Imports as independent copies; never overwrite a local project. */
export function parseWorkspaceBackup(input: unknown): SandboxProject[] {
  if (!input || typeof input !== "object") throw new Error("Invalid workspace backup.");
  const data = input as Record<string, unknown>;
  if (data.format !== "runium-workspace" || data.version !== 1 || !Array.isArray(data.projects) ||
      !data.projects.length || data.projects.length > 1000) throw new Error("Unsupported workspace backup.");
  return data.projects.map(parsePlaygroundManifest);
}

export async function readWorkspaceBackup(file: File) {
  if (file.size > MAX_WORKSPACE_BACKUP_BYTES) throw new Error("Workspace backup exceeds 50 MiB.");
  return parseWorkspaceBackup(JSON.parse(await file.text()));
}

/** Preserve optional library organization while assigning fresh IDs to imported projects. */
export function parseWorkspaceBackupWithLibrary(input: unknown): { projects: SandboxProject[]; library: LibraryState } {
  const projects = parseWorkspaceBackup(input);
  const data = input as { projects: Array<{ id?: unknown }>; library?: { projects?: Record<string, unknown>; collections?: unknown } };
  const records: LibraryState["projects"] = {};
  const raw = data.library;
  for (let i = 0; i < projects.length; i++) {
    const sourceId = data.projects[i]?.id;
    const value = typeof sourceId === "string" ? raw?.projects?.[sourceId] : undefined;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const m = value as Partial<LibraryMetadata>;
    const date = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : 0;
    const text = (s: unknown) => typeof s === "string" ? s.slice(0, 1000) : "";
    records[projects[i]!.id] = { ...emptyMetadata(), description: text(m.description),
      tags: Array.isArray(m.tags) ? m.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 100).map(tag => tag.slice(0, 100)) : [],
      collection: text(m.collection), favorite: m.favorite === true, archived: m.archived === true, deleted: m.deleted === true,
      created: date(m.created), modified: date(m.modified), opened: date(m.opened),
      ...(typeof m.thumbnail === "string" && /^data:image\/(jpeg|png|webp);base64,/i.test(m.thumbnail) && m.thumbnail.length <= 300000 ? { thumbnail: m.thumbnail } : {}) };
  }
  const collections = [...new Set([
    ...(Array.isArray(raw?.collections) ? raw.collections.filter((c): c is string => typeof c === "string").map(c => c.slice(0, 1000)) : []),
    ...Object.values(records).map(m => m.collection)
  ].filter(Boolean))].sort();
  return { projects, library: { projects: records, collections } };
}
export async function readWorkspaceBackupWithLibrary(file: File) {
  if (file.size > MAX_WORKSPACE_BACKUP_BYTES) throw new Error("Workspace backup exceeds 50 MiB.");
  return parseWorkspaceBackupWithLibrary(JSON.parse(await file.text()));
}
