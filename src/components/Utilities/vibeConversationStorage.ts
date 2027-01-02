import { isProtectedVibePath, type VibeProposal } from "./codeStudioVibePresentation";

const draftKey = (project: string) => "runium:vibe:conversation-drafts:v1:" + project;
const proposalKey = (project: string, thread: string) => "runium:vibe:proposals:v1:" + project + ":" + thread;

export function readConversationDraft(project: string, thread: string): string {
  try {
    const drafts = JSON.parse(localStorage.getItem(draftKey(project)) ?? "{}") as Record<string, unknown>;
    return typeof drafts[thread] === "string" ? drafts[thread] as string : "";
  } catch { return ""; }
}

export function saveConversationDraft(project: string, thread: string, draft: string) {
  try {
    const drafts = JSON.parse(localStorage.getItem(draftKey(project)) ?? "{}") as Record<string, string>;
    if (draft) drafts[thread] = draft;
    else delete drafts[thread];
    localStorage.setItem(draftKey(project), JSON.stringify(drafts));
  } catch { /* Storage may be unavailable. */ }
}

export function readConversationProposals(project: string, thread: string): VibeProposal[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(proposalKey(project, thread)) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.slice(0, 100).filter((item): item is VibeProposal => {
      if (!item || typeof item !== "object" || !["write", "delete", "rename", "package-add", "package-remove"].includes(item.op)) return false;
      if (typeof item.path !== "string" || isProtectedVibePath(item.path) || typeof item.before !== "string" || typeof item.beforeExists !== "boolean") return false;
      return (item.content === undefined || typeof item.content === "string") &&
        (item.to === undefined || typeof item.to === "string") &&
        (item.packageName === undefined || typeof item.packageName === "string") &&
        (item.visual === undefined || (item.visual && typeof item.visual.projectRevision === "string" && typeof item.visual.impact === "string"));
    });
  } catch { return []; }
}

export function saveConversationProposals(project: string, thread: string, proposals: VibeProposal[]) {
  try {
    const key = proposalKey(project, thread);
    if (proposals.length) localStorage.setItem(key, JSON.stringify(proposals));
    else localStorage.removeItem(key);
  } catch { /* Storage may be unavailable. */ }
}
