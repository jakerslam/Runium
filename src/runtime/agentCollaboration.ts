import { updateCollaboration } from "./agentCollaborationStore";

export const AGENT_PERMISSIONS = [
  "conversations:read", "conversations:write", "prompts:read", "responses:read", "instructions:read",
  "instructions:ack", "activity:write", "tasks:read",
] as const;
export type AgentPermission = typeof AGENT_PERMISSIONS[number];
export type PersistentAgent = { id: string; displayName: string; createdAt: number };
export type AgentGrant = {
  agentId: string; projectId: string; permissions: AgentPermission[]; revokedAt?: number;
};
export type AgentConnection = {
  id: string; agentId: string; projectId: string; connectedAt: number;
  lastSeenAt: number; disconnectedAt?: number;
};
export type AgentInstruction = {
  id: string; agentId: string; projectId: string; text: string; authorId: string;
  createdAt: number; state: "pending" | "retrieved" | "acknowledged" | "responded" | "failed";
  retrievedAt?: number; acknowledgedAt?: number; respondedAt?: number; responseId?: string;
};
export type AgentActivityKind = "progress" | "blocked" | "review" | "test" | "commit" | "pull_request" | "outcome";
export type AgentActivity = {
  id: string; projectId: string; agentId: string; connectionId: string; createdAt: number;
  kind: AgentActivityKind | "response" | "tool"; summary: string; reference?: string;
  provenance: "agent_reported" | "observed"; instructionId?: string;
};
export type AgentCollaborationSnapshot = {
  agents: PersistentAgent[]; grants: AgentGrant[]; connections: AgentConnection[];
  instructions: AgentInstruction[]; activity: AgentActivity[];
};
type StoredGrant = AgentGrant & { credentialHash: string };
type StoredProject = Omit<AgentCollaborationSnapshot, "grants"> & { grants: StoredGrant[] };
export type AgentAuthorization = Readonly<{ projectId: string; agentId: string }>;
// Authorization objects are capabilities within this runtime. Caller-created
// objects are rejected even when they contain a valid project or agent ID.
const credentials = new WeakMap<AgentAuthorization, string>();
// Persisted connections are history until this runtime establishes a connection.
const liveConnections = new Set<string>();
const activeTools = new Map<string, number>();
const listeners = new Map<string, Set<() => void>>();
let channel: BroadcastChannel | undefined;
function notify(projectId: string) {
  for (const listener of listeners.get(projectId) ?? []) {
    try { listener(); } catch { /* A subscriber cannot undo a committed update. */ }
  }
}
function ensureChannel() {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel("runium-agent-collaboration");
      channel.onmessage = event => { if (typeof event.data === "string") notify(event.data); };
    } catch { /* Cross-tab notifications are optional. */ }
  }
}
function initial(): StoredProject { return { agents: [], grants: [], connections: [], instructions: [], activity: [] }; }
function snapshot(value: StoredProject): AgentCollaborationSnapshot {
  return { ...value, grants: value.grants.map(({ credentialHash: _hash, ...grant }) => grant) };
}
async function change<R>(projectId: string, fn: (project: StoredProject) => R): Promise<R> {
  const result = await updateCollaboration(projectId, initial, fn, true);
  ensureChannel();
  notify(projectId);
  try { channel?.postMessage(projectId); } catch { /* The update is already committed. */ }
  return result;
}
function read<R>(projectId: string, fn: (project: StoredProject) => R): Promise<R> {
  return updateCollaboration(projectId, initial, fn, false);
}
async function hash(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}
function cleanText(value: string, limit: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > limit) throw new Error("Invalid collaboration text.");
  return value.trim();
}
function grantFor(project: StoredProject, digest: string): StoredGrant {
  const grant = project.grants.find(item => item.credentialHash === digest && !item.revokedAt);
  if (!grant) throw new Error("Agent authorization is invalid or revoked.");
  return grant;
}
export const AGENT_CONNECTION_TTL_MS = 90_000;
function check(project: StoredProject, auth: AgentAuthorization, connectionId: string, permission?: AgentPermission) {
  const digest = credentials.get(auth);
  if (!digest) throw new Error("Agent authorization is invalid.");
  const grant = grantFor(project, digest);
  const connection = project.connections.find(c => c.id === connectionId && c.agentId === grant.agentId &&
    c.projectId === auth.projectId && !c.disconnectedAt && Date.now() - c.lastSeenAt < AGENT_CONNECTION_TTL_MS);
  if (grant.agentId !== auth.agentId || !connection || (permission && !grant.permissions.includes(permission)))
    throw new Error("Agent permission or connection is unavailable.");
  return { grant, connection };
}
function instruction(project: StoredProject, auth: AgentAuthorization, id: string): AgentInstruction {
  const item = project.instructions.find(i => i.id === id && i.agentId === auth.agentId && i.projectId === auth.projectId);
  if (!item) throw new Error("Instruction not found.");
  return item;
}
function addActivity(project: StoredProject, auth: AgentAuthorization, connectionId: string,
  kind: AgentActivity["kind"], summary: string, reference?: string, instructionId?: string): AgentActivity {
  const item: AgentActivity = { id: crypto.randomUUID(), projectId: auth.projectId, agentId: auth.agentId,
    connectionId, createdAt: Date.now(), kind, summary: cleanText(summary, 8000), reference, instructionId,
    provenance: "agent_reported" };
  project.activity.push(item);
  return item;
}
export function agentPresence(snapshot: AgentCollaborationSnapshot, agentId: string):
  "offline" | "connected" | "working" | "waiting" | "blocked" | "disconnected" | "unknown" {
  const grant = snapshot.grants.find(g => g.agentId === agentId);
  if (!grant || grant.revokedAt) return "offline";
  const connections = snapshot.connections.filter(c => c.agentId === agentId).sort((a, b) => b.connectedAt - a.connectedAt);
  const active = connections.find(c => liveConnections.has(c.id) && !c.disconnectedAt && Date.now() - c.lastSeenAt < AGENT_CONNECTION_TTL_MS);
  if (!active) return connections.some(c => !c.disconnectedAt) ? "unknown" : connections.length ? "disconnected" : "offline";
  if ((activeTools.get(active.id) ?? 0) > 0) return "working";
  const last = snapshot.activity.filter(a => a.connectionId === active.id && a.provenance === "agent_reported").at(-1);
  if (last?.kind === "blocked") return "blocked";
  if (last?.kind === "review") return "waiting";
  // A reported progress update does not establish that a tool is still running.
  return "connected";
}

export const agentCollaboration = {
  load(projectId: string): Promise<AgentCollaborationSnapshot> { return read(projectId, snapshot); },
  subscribe(projectId: string, callback: () => void): () => void {
    ensureChannel();
    const set = listeners.get(projectId) ?? new Set<() => void>();
    set.add(callback); listeners.set(projectId, set);
    return () => { set.delete(callback); if (!set.size) listeners.delete(projectId); };
  },
  async associate(projectId: string, input: { displayName: string; permissions: AgentPermission[] }) {
    const displayName = cleanText(input.displayName, 100);
    if (!Array.isArray(input.permissions) || input.permissions.some(p => !AGENT_PERMISSIONS.includes(p)))
      throw new Error("Invalid agent permissions.");
    const permissions = [...new Set(input.permissions)];
    const token = crypto.randomUUID() + "." + crypto.randomUUID();
    const credentialHash = await hash(token);
    const agent: PersistentAgent = { id: crypto.randomUUID(), displayName, createdAt: Date.now() };
    await change(projectId, project => {
      project.agents.push(agent);
      project.grants.push({ agentId: agent.id, projectId, permissions, credentialHash });
    });
    return { agent, token };
  },
  revoke(projectId: string, agentId: string): Promise<void> {
    return change(projectId, project => {
      const grant = project.grants.find(g => g.agentId === agentId);
      if (!grant) throw new Error("Agent not found.");
      grant.revokedAt ??= Date.now();
      for (const connection of project.connections) if (connection.agentId === agentId) connection.disconnectedAt ??= Date.now();
    });
  },
  updateGrant(projectId: string, agentId: string, permissions: AgentPermission[]): Promise<void> {
    if (!Array.isArray(permissions) || permissions.some(p => !AGENT_PERMISSIONS.includes(p)))
      return Promise.reject(new Error("Invalid agent permissions."));
    return change(projectId, project => {
      grantForAgent(project, agentId).permissions = [...new Set(permissions)];
    });
  },
  async replaceCredential(projectId: string, agentId: string): Promise<string> {
    const token = crypto.randomUUID() + "." + crypto.randomUUID();
    const credentialHash = await hash(token);
    await change(projectId, project => {
      grantForAgent(project, agentId).credentialHash = credentialHash;
      for (const connection of project.connections) {
        if (connection.agentId === agentId) connection.disconnectedAt ??= Date.now();
      }
    });
    return token;
  },
  saveInstruction(projectId: string, agentId: string, text: string, authorId: string): Promise<AgentInstruction> {
    const body = cleanText(text, 16000);
    if (!authorId || authorId.length > 256) throw new Error("Invalid author.");
    return change(projectId, project => {
      grantForAgent(project, agentId);
      const item: AgentInstruction = { id: crypto.randomUUID(), agentId, projectId, text: body, authorId,
        createdAt: Date.now(), state: "pending" };
      project.instructions.push(item);
      return item;
    });
  },
  async authenticate(projectId: string, token: string): Promise<AgentAuthorization> {
    if (typeof token !== "string" || token.length > 256) throw new Error("Invalid agent credential.");
    const digest = await hash(token);
    const agentId = await read(projectId, project => grantFor(project, digest).agentId);
    const auth = Object.freeze({ projectId, agentId });
    credentials.set(auth, digest);
    return auth;
  },
  connect(projectId: string, token: string): Promise<AgentConnection> {
    return this.authenticate(projectId, token).then(auth => this.connectAuthorized(auth));
  },
  async connectAuthorized(auth: AgentAuthorization): Promise<AgentConnection> {
    const connection = await change(auth.projectId, project => {
      const digest = credentials.get(auth);
      if (!digest) throw new Error("Agent authorization is invalid.");
      const grant = grantFor(project, digest);
      const now = Date.now();
      const connection: AgentConnection = { id: crypto.randomUUID(), agentId: grant.agentId,
        projectId: auth.projectId, connectedAt: now, lastSeenAt: now };
      project.connections.push(connection);
      return connection;
    });
    liveConnections.add(connection.id);
    notify(auth.projectId);
    return connection;
  },
  async disconnect(auth: AgentAuthorization, connectionId: string): Promise<void> {
    await change(auth.projectId, project => { check(project, auth, connectionId).connection.disconnectedAt = Date.now(); });
    liveConnections.delete(connectionId);
    notify(auth.projectId);
  },
  heartbeat(auth: AgentAuthorization, connectionId: string): Promise<void> {
    return change(auth.projectId, project => { check(project, auth, connectionId).connection.lastSeenAt = Date.now(); });
  },
  async trackTool(auth: AgentAuthorization, connectionId: string): Promise<() => void> {
    await read(auth.projectId, project => check(project, auth, connectionId));
    activeTools.set(connectionId, (activeTools.get(connectionId) ?? 0) + 1);
    notify(auth.projectId);
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      const remaining = (activeTools.get(connectionId) ?? 1) - 1;
      if (remaining > 0) activeTools.set(connectionId, remaining);
      else activeTools.delete(connectionId);
      notify(auth.projectId);
    };
  },
  authorize(auth: AgentAuthorization, permission: AgentPermission, connectionId: string): Promise<{ agentId: string; projectId: string }> {
    return read(auth.projectId, project => {
      check(project, auth, connectionId, permission);
      return { agentId: auth.agentId, projectId: auth.projectId };
    });
  },
  retrieveInstructions(auth: AgentAuthorization, connectionId: string): Promise<AgentInstruction[]> {
    return change(auth.projectId, project => {
      check(project, auth, connectionId, "instructions:read");
      return project.instructions.filter(i => i.agentId === auth.agentId && i.state !== "responded" && i.state !== "failed").map(i => {
        if (i.state === "pending") { i.state = "retrieved"; i.retrievedAt = Date.now(); }
        return { ...i };
      });
    });
  },
  acknowledgeInstruction(auth: AgentAuthorization, connectionId: string, id: string): Promise<AgentInstruction> {
    return change(auth.projectId, project => {
      check(project, auth, connectionId, "instructions:ack");
      const item = instruction(project, auth, id);
      if (item.state === "pending") throw new Error("Retrieve the instruction before acknowledging it.");
      if (item.state === "retrieved") { item.state = "acknowledged"; item.acknowledgedAt = Date.now(); }
      return { ...item };
    });
  },
  publishActivity(auth: AgentAuthorization, connectionId: string,
    input: { kind: AgentActivityKind; summary: string; reference?: string }): Promise<AgentActivity> {
    if (!["progress", "blocked", "review", "test", "commit", "pull_request", "outcome"].includes(input.kind))
      return Promise.reject(new Error("Invalid activity kind."));
    return change(auth.projectId, project => {
      check(project, auth, connectionId, "activity:write");
      return addActivity(project, auth, connectionId, input.kind, input.summary, input.reference?.slice(0, 1000));
    });
  },
  // The workspace records its own tool outcomes. Agent inputs cannot choose
  // this provenance or supply tool output as observed evidence.
  recordObserved(auth: AgentAuthorization, connectionId: string,
    input: { kind: "tool"; summary: string; reference?: string }): Promise<AgentActivity> {
    return change(auth.projectId, project => {
      check(project, auth, connectionId);
      const item = addActivity(project, auth, connectionId, input.kind, input.summary, input.reference);
      item.provenance = "observed";
      return item;
    });
  },
  publishResponse(auth: AgentAuthorization, connectionId: string, input: { instructionId: string; text: string }): Promise<AgentActivity> {
    return change(auth.projectId, project => {
      check(project, auth, connectionId, "conversations:write");
      const item = instruction(project, auth, input.instructionId);
      if (item.state === "responded") {
        const existing = project.activity.find(a => a.id === item.responseId);
        if (existing) return existing;
      }
      if (item.state !== "acknowledged") throw new Error("Acknowledge the instruction before responding.");
      const response = addActivity(project, auth, connectionId, "response", input.text, undefined, item.id);
      item.state = "responded"; item.respondedAt = Date.now(); item.responseId = response.id;
      return response;
    });
  },
};

function grantForAgent(project: StoredProject, agentId: string): StoredGrant {
  const grant = project.grants.find(g => g.agentId === agentId && !g.revokedAt);
  if (!grant) throw new Error("Agent is not associated or has been revoked.");
  return grant;
}
