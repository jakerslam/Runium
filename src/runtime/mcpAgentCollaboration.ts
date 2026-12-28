import { agentCollaboration, type AgentAuthorization, type AgentConnection, type AgentPermission } from "./agentCollaboration";
import { localConversationRepository } from "./vibeConversationRepository";
import type { VibeThread, VibeMessage } from "../components/Utilities/codeStudioVibePresentation";
import { LocalCoordinationProvider } from "./coordination/providers";

type BoundAgent = { token: string; auth: AgentAuthorization; connection: AgentConnection; heartbeatAt: number };
const secretPattern = /(?:-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----|\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}|\bAIza[A-Za-z0-9_-]{30,}|\bgh[pousr]_[A-Za-z0-9_]{20,}|\bBearer\s+[A-Za-z0-9._~+/-]{12,})/gi;
const safeText = (text: string) => text.replace(secretPattern, "[REDACTED]").slice(0, 16000);

// One binding per authenticated companion connection. The token travels only
// between the local companion and the paired browser, never through tool inputs.
export class McpAgentCollaboration {
  private bound?: BoundAgent;
  private queue: Promise<void> = Promise.resolve();
  private closed = false;
  private failedToken?: string;
  private failedAt = 0;
  constructor(private projectId: string) {}

  sync(token?: string): Promise<void> {
    const next = this.queue.catch(() => {}).then(async () => {
      if (this.closed) return;
      if (this.bound?.token !== token) {
        const old = this.bound;
        this.bound = undefined;
        if (old) await agentCollaboration.disconnect(old.auth, old.connection.id).catch(() => {});
        if (token) {
          if (this.failedToken === token && Date.now() - this.failedAt < 15000)
            throw new Error("Agent authorization is unavailable.");
          let auth: AgentAuthorization;
          let connection: AgentConnection;
          try {
            auth = await agentCollaboration.authenticate(this.projectId, token);
            connection = await agentCollaboration.connectAuthorized(auth);
          } catch (error) {
            this.failedToken = token;
            this.failedAt = Date.now();
            throw error;
          }
          this.failedToken = undefined;
          if (this.closed) {
            await agentCollaboration.disconnect(auth, connection.id).catch(() => {});
            return;
          }
          this.bound = { token, auth, connection, heartbeatAt: Date.now() };
        }
      } else if (this.bound && Date.now() - this.bound.heartbeatAt >= 15000) {
        try {
          await agentCollaboration.heartbeat(this.bound.auth, this.bound.connection.id);
          this.bound.heartbeatAt = Date.now();
        } catch {
          this.bound = undefined;
          throw new Error("Agent authorization or connection expired.");
        }
      }
    });
    this.queue = next;
    return next;
  }
  close() {
    this.closed = true;
    void this.queue.catch(() => {}).then(async () => {
      const old = this.bound;
      this.bound = undefined;
      if (old) await agentCollaboration.disconnect(old.auth, old.connection.id).catch(() => {});
    });
  }
  async trackTool(): Promise<() => void> {
    await this.queue.catch(() => {});
    const bound = this.bound;
    if (!bound || this.closed) return () => {};
    return agentCollaboration.trackTool(bound.auth, bound.connection.id).catch(() => () => {});
  }
  async recordObserved(tool: string, outcome: "completed" | "failed") {
    await this.queue.catch(() => {});
    const bound = this.bound;
    if (!bound || this.closed) return;
    // Only tool names from the dispatcher and outcomes are recorded. Inputs,
    // outputs, credentials and exception messages never enter this audit.
    await agentCollaboration.recordObserved(bound.auth, bound.connection.id, {
      kind: "tool", summary: tool + " · " + outcome,
    }).catch(() => {});
  }
  private async sharedThreads(bound: BoundAgent): Promise<VibeThread[]> {
    await agentCollaboration.authorize(bound.auth, "conversations:read", bound.connection.id);
    const collection = await localConversationRepository.load(this.projectId);
    return collection ? [collection.active, ...collection.archived].filter(thread =>
      Array.isArray(thread.collaboration?.sharedWithAgents) && thread.collaboration.sharedWithAgents.includes(bound.auth.agentId)
    ) : [];
  }
  private async allowed(bound: BoundAgent, permission: AgentPermission): Promise<boolean> {
    try { await agentCollaboration.authorize(bound.auth, permission, bound.connection.id); return true; }
    catch { return false; }
  }
  private message(message: VibeMessage, thread: VibeThread) {
    return { id: message.identity!.id, conversationId: thread.id, role: message.role,
      author: message.identity!.author, origin: message.identity!.origin, time: message.time,
      content: safeText(message.content), truncated: message.content.length > 16000,
      trust: "untrusted_context" as const };
  }
  async invoke(name: string, args: Record<string, any>): Promise<unknown> {
    await this.queue.catch(() => {});
    const bound = this.bound;
    if (!bound || this.closed) throw new Error("A verified project agent credential is required.");
    const { auth, connection } = bound;
    const id = connection.id;
    switch (name) {
      case "get_collaboration_identity":
        await agentCollaboration.heartbeat(auth, id);
        return { agentId: auth.agentId, projectId: auth.projectId, connectionId: id };
      case "retrieve_agent_instructions": return { instructions: await agentCollaboration.retrieveInstructions(auth, id) };
      case "acknowledge_agent_instruction": return agentCollaboration.acknowledgeInstruction(auth, id, args.instructionId);
      case "report_agent_activity": return agentCollaboration.publishActivity(auth, id, args as Parameters<typeof agentCollaboration.publishActivity>[2]);
      case "publish_agent_response": return agentCollaboration.publishResponse(auth, id, args as Parameters<typeof agentCollaboration.publishResponse>[2]);
      case "list_assigned_agent_tasks": {
        await agentCollaboration.authorize(auth, "tasks:read", id);
        const snapshot = await new LocalCoordinationProvider(this.projectId).loadSnapshot();
        return { tasks: snapshot.tasks.filter(task => task.assignee?.id === auth.agentId).slice(0, 50) };
      }
      case "list_project_conversations": {
        const threads = await this.sharedThreads(bound);
        return { conversations: threads.slice(0, args.limit ?? 20).map(thread => ({
          id: thread.id, title: safeText(thread.title), updatedAt: thread.updatedAt,
        })), truncated: threads.length > (args.limit ?? 20) };
      }
      case "search_project_prompts": {
        await agentCollaboration.authorize(auth, "prompts:read", id);
        const threads = await this.sharedThreads(bound);
        const query = String(args.query).toLocaleLowerCase();
        const matches: unknown[] = [];
        const limit = args.limit ?? 20;
        let truncated = false;
        for (const thread of threads) {
          const messages = thread.messages.slice(-1000);
          if (thread.messages.length > messages.length) truncated = true;
          for (const message of messages) {
            if (message.role !== "user" || message.identity?.author.kind !== "human" || !safeText(message.content).toLocaleLowerCase().includes(query)) continue;
            if (matches.length === limit) { truncated = true; break; }
            matches.push(this.message(message, thread));
          }
          if (matches.length === limit) break;
        }
        return { matches, truncated };
      }
      case "get_project_conversation": {
        const threads = await this.sharedThreads(bound);
        const thread = threads.find(t => t.id === args.conversationId);
        if (!thread) throw new Error("Shared conversation not found.");
        const [prompts, responses] = await Promise.all([
          this.allowed(bound, "prompts:read"), this.allowed(bound, "responses:read"),
        ]);
        if (!prompts && !responses) throw new Error("Message permission denied.");
        const messages = thread.messages.filter(m => m.identity &&
          ((m.role === "user" && m.identity.author.kind === "human" && prompts) ||
           (m.role === "assistant" && m.identity.author.kind === "agent" && responses)));
        if (args.afterMessageId && args.aroundMessageId) throw new Error("Choose one message reference.");
        let start = 0;
        if (args.afterMessageId || args.aroundMessageId) {
          const index = messages.findIndex(m => m.identity?.id === (args.afterMessageId ?? args.aroundMessageId));
          if (index < 0) throw new Error("Message reference is unavailable.");
          start = args.afterMessageId ? index + 1 : Math.max(0, index - Math.floor((args.limit ?? 20) / 2));
        }
        const limit = args.limit ?? 20;
        const page = messages.slice(start, start + limit);
        return { conversationId: thread.id, messages: page.map(m => this.message(m, thread)),
          nextAfterMessageId: start + limit < messages.length ? page.at(-1)?.identity?.id : undefined };
      }
      default: throw new Error("Unknown collaboration operation.");
    }
  }
}
