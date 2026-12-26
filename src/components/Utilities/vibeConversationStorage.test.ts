import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readConversationDraft, readConversationProposals, saveConversationDraft, saveConversationProposals } from "./vibeConversationStorage";

describe("Vibe conversation storage", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("isolates drafts and pending reviews by project and conversation", () => {
    saveConversationDraft("project", "first", "A draft");
    saveConversationDraft("project", "second", "Another draft");
    const proposal = { op: "write" as const, path: "notes.txt", before: "", beforeExists: false, content: "Notes" };
    saveConversationProposals("project", "first", [proposal]);
    expect(readConversationDraft("project", "first")).toBe("A draft");
    expect(readConversationDraft("project", "second")).toBe("Another draft");
    expect(readConversationDraft("other", "first")).toBe("");
    expect(readConversationProposals("project", "first")).toEqual([proposal]);
    expect(readConversationProposals("project", "second")).toEqual([]);
    saveConversationDraft("project", "first", "");
    saveConversationProposals("project", "first", []);
    expect(readConversationDraft("project", "first")).toBe("");
    expect(readConversationProposals("project", "first")).toEqual([]);
  });

  it("drops malformed and protected persisted proposals", () => {
    localStorage.setItem("runium:vibe:proposals:v1:p:t", JSON.stringify([
      null, { op: "write", path: ".env", before: "", beforeExists: false, content: "secret" },
      { op: "unknown", path: "a", before: "", beforeExists: false },
      { op: "write", path: "safe.txt", before: "", beforeExists: false, content: "safe" },
    ]));
    expect(readConversationProposals("p", "t")).toHaveLength(1);
    expect(readConversationProposals("p", "t")[0]?.path).toBe("safe.txt");
  });
});
