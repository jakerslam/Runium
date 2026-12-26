import { describe, expect, it } from "vitest";
import { createVibeTask, createVibeThread, threadsForTask, type VibeTaskStore } from "./vibeTasks";

describe("vibeTasks (Stage II model)", () => {
  it("groups multiple independent agent threads under one task", () => {
    const empty: VibeTaskStore = { version: 1, tasks: [], threads: [] };
    const { store: s1, task } = createVibeTask(empty, "proj-1", "Import scalability", "Raise limits safely");
    const { store: s2, thread: impl } = createVibeThread(s1, task.id, "Implementation", { providerId: "codex" });
    const { store: s3, thread: review } = createVibeThread(s2, task.id, "Architecture review", { providerId: "claude" });

    const threads = threadsForTask(s3, task.id);
    expect(threads).toHaveLength(2);
    expect(impl.conversationId).not.toBe(review.conversationId);
    expect(impl.providerId).toBe("codex");
    expect(review.providerId).toBe("claude");
  });

  it("rejects creating a thread for an unknown task", () => {
    const empty: VibeTaskStore = { version: 1, tasks: [], threads: [] };
    expect(() => createVibeThread(empty, "missing", "Orphan")).toThrow(/Task not found/);
  });
});
