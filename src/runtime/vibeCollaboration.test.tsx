import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeThread, VibeMessageAuthor, type VibeThread } from "../components/Utilities/codeStudioVibePresentation";
import { readConversationDraft, readConversationProposals, saveConversationDraft, saveConversationProposals } from "../components/Utilities/vibeConversationStorage";
import { humanParticipant, memberOf, startLocalAgentSession, taskReference, VIBE_AGENT, type ParticipantIdentity } from "./vibeCollaboration";
import { associateConversationTask, localConversationRepository, withCollaboration } from "./vibeConversationRepository";

const alice: ParticipantIdentity = { id: "alice", kind: "human", displayName: "Alice" };
const bob: ParticipantIdentity = { id: "bob", kind: "human", displayName: "Bob" };
const reviewer: ParticipantIdentity = { id: "reviewer", kind: "agent", displayName: "Reviewer" };
const system: ParticipantIdentity = { id: "system", kind: "system", displayName: "Runium service" };
const makeThread = (id: string): VibeThread => withCollaboration(normalizeThread({ id, messages: [] })!);

describe("local collaboration foundations", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("loads legacy history without claiming a current human authored it or touching drafts and reviews", async () => {
    const legacy = { id: "old", title: "Old", updatedAt: 10, messages: [
      { role: "user", content: "Hello", time: 1 }, { role: "assistant", content: "Hi", time: 2 },
    ] };
    localStorage.setItem("runium:vibe:thread:v1:p", JSON.stringify(legacy));
    saveConversationDraft("p", "old", "draft");
    const proposal = { op: "write" as const, path: "a.ts", before: "", beforeExists: false, content: "x" };
    saveConversationProposals("p", "old", [proposal]);
    const first = (await localConversationRepository.load("p"))!;
    expect(first.active.messages.map(m => m.identity?.origin)).toEqual(["legacy", "legacy"]);
    expect(first.active.messages[0]?.identity?.author.id).not.toBe(alice.id);
    expect((await localConversationRepository.load("p"))?.active.messages).toEqual(first.active.messages);
    await localConversationRepository.save("p", first);
    expect((await localConversationRepository.load("p"))?.active.messages).toEqual(first.active.messages);
    expect(readConversationDraft("p", "old")).toBe("draft");
    expect(readConversationProposals("p", "old")).toEqual([proposal]);
    expect(localStorage.getItem("runium:vibe:thread:v1:p")).toBe(JSON.stringify(legacy));
  });

  it("represents multiple authors and independent sessions linked to one coordination task", async () => {
    const task = taskReference({ id: "task-1", projectId: "p" });
    const people = [alice, bob, VIBE_AGENT, reviewer, system];
    const thread = makeThread("one");
    thread.messages = people.map((author, i) => ({
      role: author.kind === "human" ? "user" : author.kind === "agent" ? "assistant" : "system",
      content: author.displayName, time: i, identity: { id: "m" + i, author, origin: "local" },
    }));
    thread.collaboration = { mode: "hybrid", members: people.map(memberOf), task, sessions: [], events: [] };
    for (const agent of [VIBE_AGENT, reviewer]) {
      const session = startLocalAgentSession({ conversationId: thread.id, workspaceId: "p", mode: "hybrid",
        members: people.map(memberOf), initiator: alice, agent, intent: "direct_instruction", provider: "same", model: "same" })!;
      thread.collaboration.sessions.push({ ...session, task });
    }
    const other = makeThread("two");
    other.collaboration!.task = task;
    await localConversationRepository.save("p", { active: thread, archived: [other] });
    const loaded = (await localConversationRepository.load("p"))!;
    expect(loaded.active.collaboration?.sessions.map(s => s.agentId)).toEqual([VIBE_AGENT.id, reviewer.id]);
    expect(loaded.active.collaboration?.sessions.map(s => s.state)).toEqual(["interrupted", "interrupted"]);
    expect(loaded.archived[0]?.collaboration?.task).toEqual(task);
    expect(loaded.active.messages.map(message => renderToStaticMarkup(<VibeMessageAuthor message={message}/>)))
      .toEqual(people.map(p => "<strong>" + p.displayName + "</strong>"));
  });

  it("links only tasks from the selected coordination project", () => {
    const task = { id: "t", projectId: "p" };
    const thread = associateConversationTask(makeThread("c"), "p", task);
    expect(thread.collaboration?.task).toEqual({ kind: "task", projectId: "p", targetId: "t" });
    expect(() => associateConversationTask(thread, "other", task)).toThrow();
  });

  it("requires explicit human routing and never treats message text or membership as execution permission", () => {
    const input = { conversationId: "c", workspaceId: "p", mode: "hybrid" as const,
      members: [alice, bob, VIBE_AGENT, reviewer].map(memberOf), initiator: alice, agent: reviewer,
      intent: "direct_instruction" as const, provider: "p", model: "m" };
    expect(startLocalAgentSession(input)?.agentId).toBe(reviewer.id);
    expect(startLocalAgentSession({ ...input, intent: "discussion" })).toBeNull();
    expect(startLocalAgentSession({ ...input, mode: "human" })).toBeNull();
    expect(startLocalAgentSession({ ...input, initiator: VIBE_AGENT })).toBeNull();
    expect(startLocalAgentSession({ ...input, members: [memberOf(alice)] })).toBeNull();
    expect(startLocalAgentSession({ ...input, agent: { ...reviewer, id: "unknown" } })).toBeNull();
    const session = startLocalAgentSession(input)!;
    expect(session).not.toHaveProperty("permissions");
    expect(humanParticipant({ version: 1, localId: "alice", displayName: "Alice" })).toEqual(alice);
  });

  it("preserves corrupt storage for recovery instead of resetting it", async () => {
    const key = "runium:vibe:thread:v2:p";
    localStorage.setItem(key, "{broken");
    await expect(localConversationRepository.load("p")).rejects.toThrow();
    expect(localStorage.getItem(key)).toBe("{broken");
  });
});
