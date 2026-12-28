import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentCollaboration, agentPresence, type AgentAuthorization } from "./agentCollaboration";

// Exercise the authorization state machine with an isolated store. IndexedDB
// transaction completion and reload are covered by the browser integration.
const memory = vi.hoisted(() => new Map<string, unknown>());
vi.mock("./agentCollaborationStore", () => ({
  async updateCollaboration<T, R>(id: string, initial: () => T, update: (value: T) => R, write: boolean): Promise<R> {
    const value = structuredClone((memory.get(id) as T | undefined) ?? initial());
    const result = update(value);
    if (write) memory.set(id, value);
    return structuredClone(result);
  },
}));

beforeEach(() => { memory.clear(); vi.restoreAllMocks(); });

describe("agent collaboration", () => {
  it("replaces credentials without changing identity or losing history", async () => {
    const { agent, token } = await agentCollaboration.associate("project", {
      displayName: "Dot", permissions: ["instructions:read"],
    });
    const auth = await agentCollaboration.authenticate("project", token);
    const connection = await agentCollaboration.connectAuthorized(auth);
    const saved = await agentCollaboration.saveInstruction("project", agent.id, "Keep this", "human");
    const replacement = await agentCollaboration.replaceCredential("project", agent.id);
    await expect(agentCollaboration.authenticate("project", token)).rejects.toThrow();
    await expect(agentCollaboration.retrieveInstructions(auth, connection.id)).rejects.toThrow();
    const next = await agentCollaboration.authenticate("project", replacement);
    const nextConnection = await agentCollaboration.connectAuthorized(next);
    expect(next.agentId).toBe(agent.id);
    expect((await agentCollaboration.retrieveInstructions(next, nextConnection.id))[0]?.id).toBe(saved.id);
  });
  it("persists targeted instructions and reconnects the same identity", async () => {
    const { agent, token } = await agentCollaboration.associate("project", {
      displayName: "Dot", permissions: ["instructions:read", "instructions:ack", "conversations:write"],
    });
    const saved = await agentCollaboration.saveInstruction("project", agent.id, "Inspect the build", "human");
    expect(saved.state).toBe("pending");
    const auth = await agentCollaboration.authenticate("project", token);
    const connection = await agentCollaboration.connectAuthorized(auth);
    await expect(agentCollaboration.acknowledgeInstruction(auth, connection.id, saved.id)).rejects.toThrow("Retrieve");
    expect((await agentCollaboration.retrieveInstructions(auth, connection.id))[0]?.state).toBe("retrieved");
    const ack = await agentCollaboration.acknowledgeInstruction(auth, connection.id, saved.id);
    expect(await agentCollaboration.acknowledgeInstruction(auth, connection.id, saved.id)).toEqual(ack);
    const response = await agentCollaboration.publishResponse(auth, connection.id, { instructionId: saved.id, text: "Build inspected" });
    await agentCollaboration.disconnect(auth, connection.id);
    const reconnected = await agentCollaboration.authenticate("project", token);
    const next = await agentCollaboration.connectAuthorized(reconnected);
    expect(next.agentId).toBe(agent.id);
    expect(next.id).not.toBe(connection.id);
    const snapshot = await agentCollaboration.load("project");
    expect(snapshot.instructions[0]?.responseId).toBe(response.id);
    expect(snapshot.activity[0]?.provenance).toBe("agent_reported");
    expect(snapshot.grants[0]).not.toHaveProperty("credentialHash");
  });

  it("rejects forged identities, cross project access, revoked permissions and stale sessions", async () => {
    const dot = await agentCollaboration.associate("project", { displayName: "Dot", permissions: ["instructions:read"] });
    const dash = await agentCollaboration.associate("project", { displayName: "Dash", permissions: ["instructions:read"] });
    const auth = await agentCollaboration.authenticate("project", dot.token);
    const connection = await agentCollaboration.connectAuthorized(auth);
    const other = await agentCollaboration.authenticate("project", dash.token);
    const otherConnection = await agentCollaboration.connectAuthorized(other);
    const instruction = await agentCollaboration.saveInstruction("project", dot.agent.id, "Private", "human");
    await expect(agentCollaboration.authenticate("other", dot.token)).rejects.toThrow();
    await expect(agentCollaboration.connectAuthorized({ projectId: "project", agentId: dot.agent.id } as AgentAuthorization)).rejects.toThrow();
    expect(await agentCollaboration.retrieveInstructions(other, otherConnection.id)).toEqual([]);
    await expect(agentCollaboration.retrieveInstructions(other, connection.id)).rejects.toThrow();
    await expect(agentCollaboration.acknowledgeInstruction(auth, connection.id, instruction.id)).rejects.toThrow();
    await agentCollaboration.updateGrant("project", dot.agent.id, []);
    await expect(agentCollaboration.retrieveInstructions(auth, connection.id)).rejects.toThrow();
    await agentCollaboration.revoke("project", dot.agent.id);
    await expect(agentCollaboration.authenticate("project", dot.token)).rejects.toThrow();
    await expect(agentCollaboration.heartbeat(auth, connection.id)).rejects.toThrow();
    const clock = vi.spyOn(Date, "now").mockReturnValue(otherConnection.lastSeenAt + 90_001);
    await expect(agentCollaboration.heartbeat(other, otherConnection.id)).rejects.toThrow();
    expect(agentPresence(await agentCollaboration.load("project"), dash.agent.id)).toBe("unknown");
    clock.mockRestore();
  });
});
