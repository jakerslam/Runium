import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { parsePlaygroundManifest } from "../components/Utilities/playgroundManifest";

export const MAX_WORKSPACE_BACKUP_BYTES = 50 * 1024 * 1024;
export function createWorkspaceBackup(projects: SandboxProject[]) {
  return { format: "runium-workspace", version: 1, createdAt: new Date().toISOString(), projects: structuredClone(projects) };
}

/** Imports as independent copies; never overwrite a local project. */
export function parseWorkspaceBackup(input: unknown): SandboxProject[] {
  if (!input || typeof input !== "object") throw new Error("Invalid workspace backup.");
  const data = input as Record<string, unknown>;
  if (data.format !== "runium-workspace" || data.version !== 1 || !Array.isArray(data.projects) ||
      !data.projects.length || data.projects.length > 100) throw new Error("Unsupported workspace backup.");
  return data.projects.map(parsePlaygroundManifest);
}

export async function readWorkspaceBackup(file: File) {
  if (file.size > MAX_WORKSPACE_BACKUP_BYTES) throw new Error("Workspace backup exceeds 50 MiB.");
  return parseWorkspaceBackup(JSON.parse(await file.text()));
}
