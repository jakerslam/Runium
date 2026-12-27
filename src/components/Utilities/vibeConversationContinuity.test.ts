import { describe, expect, it } from "vitest";
import type { VibeThread } from "./codeStudioVibePresentation";
import { interruptVibeResponse, matchesVibeConversation, scopedInstructionPaths } from "./vibeConversationContinuity";

const thread: VibeThread = { id: "thread", title: "Investigation", updatedAt: 1, messages: [
  { role: "user", content: "Inspect the parser", time: 1 },
  { role: "assistant", content: "The tokenizer needs attention", time: 2 },
] };

describe("conversation continuity", () => {
  it("preserves received text and marks the response interrupted", () => {
    const result = interruptVibeResponse(thread);
    expect(result.messages).toEqual(thread.messages);
    expect(result.interrupted).toBe(true);
  });
  it("removes an empty response and restores the draft separately", () => {
    const result = interruptVibeResponse({ ...thread, messages: [thread.messages[0]!, { role: "assistant", content: "", time: 2 }] });
    expect(result.messages).toEqual([]);
  });
  it("finds later messages and ignores case and whitespace", () => {
    expect(matchesVibeConversation(thread, " TOKENIZER ")).toBe(true);
    expect(matchesVibeConversation(thread, "unrelated")).toBe(false);
    expect(matchesVibeConversation(thread, "investigation")).toBe(true);
  });
  it("limits instruction discovery to ancestor directories", () => {
    expect(scopedInstructionPaths("src/ui/App.tsx")).toEqual(["AGENTS.md", "src/AGENTS.md", "src/ui/AGENTS.md"]);
    expect(scopedInstructionPaths("../other/App.tsx")).toEqual([]);
  });
});
