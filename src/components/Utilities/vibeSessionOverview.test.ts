import { describe, expect, it } from "vitest";
import { groupVibeSessions } from "./groupVibeSessions";
import type { VibeThread } from "./codeStudioVibePresentation";
import type { VibeTask } from "./vibeTasks";

const thread = (id: string, extra: Partial<VibeThread> = {}): VibeThread => ({ id, title: id, updatedAt: 1, messages: [], ...extra });
const task = (id: string, status: VibeTask["status"]): VibeTask => ({ id, title: id, objective: "", archived: false, createdAt: 1, status });

describe("session overview", () => {
  it("uses recorded state and live generation without inferring completion from a conversation", () => {
    const groups = groupVibeSessions([
      thread("live"), thread("interrupted", { interrupted: true }),
      thread("review", { taskId: "review-task" }), thread("merged", { taskId: "merged-task" }),
      thread("unknown"), thread("proposal"),
    ], [task("review-task", "review"), task("merged-task", "merged")], "live", new Set(["proposal"]));
    expect(groups.Generating.map(t => t.id)).toEqual(["live"]);
    expect(groups["Needs attention"].map(t => t.id)).toEqual(["interrupted"]);
    expect(groups["Ready for review"].map(t => t.id)).toEqual(["review", "proposal"]);
    expect(groups.Completed.map(t => t.id)).toEqual(["merged"]);
    expect(groups.Recent.map(t => t.id)).toEqual(["unknown"]);
  });
});
