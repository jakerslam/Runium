import type { VibeThread } from "./codeStudioVibePresentation";
import type { VibeTask } from "./vibeTasks";

export type SessionGroup = "Generating" | "Needs attention" | "Ready for review" | "Completed" | "Recent";
export function groupVibeSessions(threads: VibeThread[], tasks: VibeTask[], runningId: string | null, pendingIds: ReadonlySet<string>) {
  const groups: Record<SessionGroup, VibeThread[]> = {
    Generating: [], "Needs attention": [], "Ready for review": [], Completed: [], Recent: [],
  };
  for (const thread of [...threads].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const task = tasks.find(item => item.id === thread.taskId);
    const group: SessionGroup = thread.id === runningId ? "Generating"
      : thread.interrupted || task?.status === "blocked" ? "Needs attention"
      : pendingIds.has(thread.id) || task?.status === "review" ? "Ready for review"
      : task?.status === "merged" || task?.status === "verified_in_production" ? "Completed"
      : "Recent";
    groups[group].push(thread);
  }
  return groups;
}
