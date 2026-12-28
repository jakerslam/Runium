import type { DevelopmentTask } from "./coordination/model";
import type { LocalProfile } from "./localProfile";

export type ParticipantKind = "human" | "agent" | "service" | "system";
export type ParticipantIdentity = { id: string; kind: ParticipantKind; displayName: string };
export type ConversationMember = { participantId: string; kind: ParticipantKind };
export type DevelopmentReference = {
  kind: "file" | "commit" | "branch" | "pull_request" | "task" | "execution" | "build" | "test";
  projectId: string;
  targetId: string;
  revision?: string;
};
export type MessageOrigin = "local" | "legacy";
export type MessageIdentity = {
  id: string;
  author: ParticipantIdentity;
  origin: MessageOrigin;
  replyToId?: string;
  references?: DevelopmentReference[];
  sessionId?: string;
};
export type AgentSession = {
  id: string;
  agentId: string;
  initiatedBy: string;
  conversationId: string;
  task?: DevelopmentReference;
  workspaceId: string;
  provider: string;
  model: string;
  state: "running" | "completed" | "failed" | "cancelled" | "interrupted";
  startedAt: number;
  endedAt?: number;
};
export type ExecutionEvent = {
  id: string;
  sessionId?: string;
  kind: "activity";
  label: string;
  state: "pending" | "running" | "done" | "failed" | "cancelled" | "review";
  detail: string;
  time: number;
};
export type ConversationMetadata = {
  /** Explicit owner opt-in. Absent means the conversation is private. */
  sharedWithAgents?: string[];
  mode: "agent" | "human" | "hybrid";
  members: ConversationMember[];
  task?: DevelopmentReference;
  sessions: AgentSession[];
  events: ExecutionEvent[];
};

export const VIBE_AGENT: ParticipantIdentity = { id: "runium:coding-assistant", kind: "agent", displayName: "Runium" };
export function humanParticipant(profile: LocalProfile): ParticipantIdentity {
  return { id: profile.localId, kind: "human", displayName: profile.displayName };
}
export function memberOf(identity: ParticipantIdentity): ConversationMember {
  return { participantId: identity.id, kind: identity.kind };
}

// This validates routing only. Execution authorization remains with the existing
// provider, context selection, terminal restrictions and proposal review paths.
export function startLocalAgentSession(input: {
  conversationId: string; workspaceId: string; mode: ConversationMetadata["mode"];
  members: ConversationMember[]; initiator: ParticipantIdentity; agent: ParticipantIdentity;
  intent: "direct_instruction" | "discussion"; provider: string; model: string;
}): AgentSession | null {
  const has = (p: ParticipantIdentity) => input.members.some(m => m.participantId === p.id && m.kind === p.kind);
  if (input.mode === "human" || input.intent !== "direct_instruction" ||
    input.initiator.kind !== "human" || input.agent.kind !== "agent" || !has(input.initiator) || !has(input.agent)) return null;
  return { id: crypto.randomUUID(), agentId: input.agent.id, initiatedBy: input.initiator.id,
    conversationId: input.conversationId, workspaceId: input.workspaceId, provider: input.provider,
    model: input.model, state: "running", startedAt: Date.now() };
}

// Link to the coordination record; do not copy its mutable task fields.
export function taskReference(task: Pick<DevelopmentTask, "id" | "projectId">): DevelopmentReference {
  return { kind: "task", projectId: task.projectId, targetId: task.id };
}

export function legacyMessageIdentity(threadId: string, index: number, role: "user" | "assistant" | "system" | "service"): MessageIdentity {
  const author: ParticipantIdentity = role === "assistant" ? VIBE_AGENT :
    role === "user" ? { id: "legacy:" + threadId + ":human", kind: "human", displayName: "Earlier developer" } :
    { id: "legacy:" + threadId + ":" + role, kind: role, displayName: "Imported " + role };
  return { id: "legacy:" + threadId + ":" + index, author, origin: "legacy" };
}

export function isParticipantIdentity(value: unknown): value is ParticipantIdentity {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<ParticipantIdentity>;
  return typeof p.id === "string" && !!p.id && typeof p.displayName === "string" &&
    ["human", "agent", "service", "system"].includes(p.kind ?? "");
}
