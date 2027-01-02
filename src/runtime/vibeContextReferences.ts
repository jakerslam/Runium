import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { safeContextFile } from "../components/Utilities/codeStudioVibePresentation";
import type { VisualConversationSelection } from "./visualDev/conversation";
import { studioProjectRevisionId } from "./codeStudioRevision";

export type VibeContextKind = "selection" | "diagnostic" | "test" | "git" | "symbol" | "architecture" | "visual";
export type VibeContextReference = {
  projectId: string;
  fileId: string;
  path: string;
  revision: string;
  projectRevision?: string;
  kind: VibeContextKind;
  label: string;
  excerpt: string;
  visualSelection?: VisualConversationSelection;
};

async function revisionOf(content: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function createVibeContextReference(project: SandboxProject, fileId: string, kind: VibeContextKind, label: string, excerpt: string, expectedProjectRevision?: string): Promise<VibeContextReference | null> {
  const file = project.files.find(item => item.id === fileId);
  if (!file || file.unloaded || !safeContextFile(file)) return null;
  const projectRevision = kind === "architecture" || kind === "symbol" || kind === "test" ? await studioProjectRevisionId(project) : undefined;
  if (expectedProjectRevision && expectedProjectRevision !== projectRevision) return null;
  return { projectId: project.id, fileId, path: file.name, revision: await revisionOf(file.content), projectRevision, kind,
    label: label.slice(0, 200), excerpt: excerpt.slice(0, 20_000) };
}

export async function currentVibeContextReference(project: SandboxProject, ref: VibeContextReference): Promise<boolean> {
  const file = project.files.find(item => item.id === ref.fileId && item.name === ref.path);
  return project.id === ref.projectId && !!file && !file.unloaded && safeContextFile(file) && await revisionOf(file.content) === ref.revision &&
    (!ref.projectRevision || await studioProjectRevisionId(project) === ref.projectRevision) &&
    (!ref.visualSelection || await studioProjectRevisionId(project) === ref.visualSelection.projectRevision);
}

// Preserve existing attachments when the same selection is attached again or the limit is reached.
export function mergeVibeContextReferences(existing: VibeContextReference[], incoming: VibeContextReference[]) {
  const references = [...existing];
  let omitted = 0;
  for (const ref of incoming) {
    const duplicate = references.some(item => item.projectId === ref.projectId && item.fileId === ref.fileId &&
      item.kind === ref.kind && item.revision === ref.revision && item.projectRevision === ref.projectRevision &&
      item.label === ref.label && item.excerpt === ref.excerpt);
    if (duplicate) continue;
    if (references.length >= 20) { omitted++; continue; }
    references.push(ref);
  }
  return { references, omitted };
}

const pending = new Map<string, VibeContextReference[]>();
export function findVibeContextFile(project: SandboxProject, location: string) {
  return project.files.filter(file => location === file.name || location.startsWith(file.name + ":"))
    .sort((a, b) => b.name.length - a.name.length)[0];
}
export function testVibeContextPath(result: { location?: { fileName: string }; id?: string }): string {
  if (result.location) return result.location.fileName;
  try {
    const id: unknown = JSON.parse(result.id ?? "null");
    return Array.isArray(id) && typeof id[0] === "string" ? id[0] : "";
  } catch { return ""; }
}
export function queueVibeContext(ref: VibeContextReference) {
  pending.set(ref.projectId, [...(pending.get(ref.projectId) ?? []), ref].slice(-20));
  window.dispatchEvent(new CustomEvent("runium-vibe-context-ready", { detail: ref.projectId }));
}
export function takeVibeContext(projectId: string): VibeContextReference[] {
  const refs = pending.get(projectId) ?? [];
  pending.delete(projectId);
  return refs;
}

export function readVibeContextDraft(projectId: string, threadId: string): VibeContextReference[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem("runium:vibe:context:" + projectId + ":" + threadId) ?? "[]");
    if (!Array.isArray(data)) return [];
    return data.filter((r): r is VibeContextReference => r && r.projectId === projectId && typeof r.fileId === "string" &&
      typeof r.path === "string" && typeof r.revision === "string" && /^[a-f0-9]{64}$/.test(r.revision) &&
      ["selection", "diagnostic", "test", "git", "symbol", "architecture", "visual"].includes(r.kind) && typeof r.label === "string" && typeof r.excerpt === "string" &&
      (r.visualSelection === undefined || (r.kind === "visual" && typeof r.visualSelection?.projectRevision === "string" &&
        /^[a-f0-9]{64}$/.test(r.visualSelection.projectRevision) && Array.isArray(r.visualSelection.keys) &&
        r.visualSelection.keys.length > 0 && r.visualSelection.keys.length <= 20 && r.visualSelection.keys.every((key: unknown) => typeof key === "string" && /^\d+$/.test(key))))).slice(0, 20);
  } catch { return []; }
}
export function saveVibeContextDraft(projectId: string, threadId: string, refs: VibeContextReference[]) {
  try {
    const key = "runium:vibe:context:" + projectId + ":" + threadId;
    if (refs.length) localStorage.setItem(key, JSON.stringify(refs)); else localStorage.removeItem(key);
  } catch { /* Storage may be unavailable. */ }
}
