import type { VibeThread } from "../components/Utilities/codeStudioVibePresentation";
import { normalizeThread } from "../components/Utilities/codeStudioVibePresentation";
import { legacyMessageIdentity, memberOf, VIBE_AGENT, type ConversationMetadata, type AgentSession, type ExecutionEvent, type ConversationMember } from "./vibeCollaboration";
import { isParticipantIdentity, taskReference } from "./vibeCollaboration";
import type { DevelopmentTask } from "./coordination/model";

export type ConversationCollection = { active: VibeThread; archived: VibeThread[] };
export interface ConversationRepository {
  load(projectId: string): Promise<ConversationCollection | null>;
  save(projectId: string, collection: ConversationCollection): Promise<void>;
}
const key = (id: string) => "runium:vibe:thread:v2:" + id;

export function withCollaboration(thread: VibeThread): VibeThread {
  const messages = thread.messages.map((message, index) => {
    const identity = message.identity;
    return { ...message, identity: identity && typeof identity.id === "string" && isParticipantIdentity(identity.author) &&
      (identity.origin === "local" || identity.origin === "legacy") ? identity : legacyMessageIdentity(thread.id, index, message.role) };
  });
  const old = thread.collaboration;
  const members = new Map<string, ReturnType<typeof memberOf>>();
  for (const message of messages) if (message.identity) members.set(message.identity.author.id, memberOf(message.identity.author));
  members.set(VIBE_AGENT.id, memberOf(VIBE_AGENT));
  const validMember = (m: ConversationMember) => m && typeof m.participantId === "string" &&
    ["human", "agent", "service", "system"].includes(m.kind);
  const validSession = (s: AgentSession) => s && typeof s.id === "string" && typeof s.agentId === "string" &&
    typeof s.initiatedBy === "string" && typeof s.conversationId === "string" && typeof s.workspaceId === "string" &&
    typeof s.provider === "string" && typeof s.model === "string" && typeof s.startedAt === "number" &&
    ["running", "completed", "failed", "cancelled", "interrupted"].includes(s.state);
  const validEvent = (e: ExecutionEvent) => e && typeof e.id === "string" && e.kind === "activity" &&
    typeof e.label === "string" && typeof e.detail === "string" && typeof e.time === "number" &&
    ["pending", "running", "done", "failed", "cancelled", "review"].includes(e.state);
  const collaboration: ConversationMetadata = old && ["agent", "human", "hybrid"].includes(old.mode) &&
    Array.isArray(old.members) && Array.isArray(old.sessions) && Array.isArray(old.events)
    ? { ...old, members: old.members.filter(validMember), events: old.events.filter(validEvent),
      sessions: old.sessions.filter(validSession).map(session => session.state === "running" ? { ...session, state: "interrupted" as const } : session) }
    : { mode: "agent", members: [...members.values()], sessions: [], events: [] };
  const interrupted = new Set(collaboration.sessions.filter(s => s.state === "interrupted").map(s => s.id));
  collaboration.events = collaboration.events.map(event => event.sessionId && interrupted.has(event.sessionId) && event.state === "running"
    ? { ...event, state: "cancelled", detail: "Execution was interrupted before the conversation was reopened." } : event);
  return { ...thread, messages, collaboration };
}

// Associate the authoritative coordination record without copying its state.
// The caller supplies the project identity used by that coordination provider.
export function associateConversationTask(thread: VibeThread, projectId: string,
  task: Pick<DevelopmentTask, "id" | "projectId">): VibeThread {
  if (task.projectId !== projectId || !task.id) throw new Error("Task does not belong to this project.");
  const next = thread.collaboration ? thread : withCollaboration(thread);
  return { ...next, collaboration: { ...next.collaboration!, task: taskReference(task) } };
}

// The existing v2 key remains the write target; v1 is read only. Drafts and
// proposals retain their existing per-conversation storage and recovery paths.
export const localConversationRepository: ConversationRepository = {
  async load(projectId) {
    const raw = localStorage.getItem(key(projectId)) ?? localStorage.getItem("runium:vibe:thread:v1:" + projectId);
    if (!raw) return null;
    const source: unknown = JSON.parse(raw);
    if (!source || typeof source !== "object") throw new Error("Invalid conversation storage.");
    const record = source as { active?: unknown; archived?: unknown };
    const normalizeStored = (value: unknown, suffix: string) => {
      if (!value || typeof value !== "object") return null;
      const item = value as { id?: unknown };
      return normalizeThread({ ...item, id: typeof item.id === "string" ? item.id : "legacy:" + projectId + ":" + suffix });
    };
    const active = normalizeStored("active" in record ? record.active : source, "active");
    if (!active) throw new Error("Invalid conversation collection.");
    const archived = Array.isArray(record.archived) ? record.archived.map((item, index) => normalizeStored(item, "archived:" + index))
      .filter((t): t is VibeThread => !!t).slice(0, 30).map(withCollaboration) : [];
    return { active: withCollaboration(active), archived };
  },
  async save(projectId, collection) {
    localStorage.setItem(key(projectId), JSON.stringify(collection));
  },
};
