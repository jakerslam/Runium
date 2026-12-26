import type { TaskStatus } from "../../runtime/coordination/model";
export type VibeTask = { id: string; title: string; objective: string; archived: boolean; createdAt: number; acceptanceCriteria?: string[]; baseCommit?: string; revision?: number; status?: TaskStatus; previousStatus?: TaskStatus; findings?: { id: string; threadId: string; source: string; content: string }[] };
export type ThreadConfiguration = {
  provider?: string;
  model?: string;
  local?: boolean;
  localModel?: string;
  contextIds?: string[];
  projectAccess?: boolean;
  includeDiagnostics?: boolean;
};
type TaskData = { tasks: VibeTask[]; configurations: Record<string, ThreadConfiguration> };
const key = (project: string) => "runium:vibe:tasks:v1:" + project;

export function readVibeTasks(project: string): TaskData {
  const empty: TaskData = { tasks: [], configurations: {} };
  try {
    const value = JSON.parse(localStorage.getItem(key(project)) ?? "null") as Partial<TaskData> | null;
    if (!value || !Array.isArray(value.tasks)) return empty;
    const tasks = value.tasks.filter(task => task && typeof task.id === "string" && typeof task.title === "string" &&
      typeof task.objective === "string" && typeof task.archived === "boolean" && typeof task.createdAt === "number").map(task => ({
        ...task, findings: Array.isArray(task.findings) ? task.findings.filter(finding => finding && typeof finding.id === "string" &&
          typeof finding.threadId === "string" && typeof finding.source === "string" && typeof finding.content === "string").slice(0, 50) : [],
      }));
    const configurations: TaskData["configurations"] = {};
    if (value.configurations && typeof value.configurations === "object") {
      for (const [id, config] of Object.entries(value.configurations)) {
        if (!config || typeof config !== "object") continue;
        configurations[id] = {
          provider: typeof config.provider === "string" ? config.provider : undefined,
          model: typeof config.model === "string" ? config.model : undefined,
          local: config.local === true,
          localModel: typeof config.localModel === "string" ? config.localModel : undefined,
          contextIds: Array.isArray(config.contextIds) ? config.contextIds.filter(id => typeof id === "string") : [],
          projectAccess: config.projectAccess === true,
          includeDiagnostics: config.includeDiagnostics === true,
        };
      }
    }
    return { tasks, configurations };
  } catch { return empty; }
}

export function saveVibeTasks(project: string, data: TaskData) {
  try {
    // Store only selection metadata. Provider credentials remain in the connection manager.
    localStorage.setItem(key(project), JSON.stringify(data));
  } catch { /* Storage may be unavailable. */ }
}

export type VibeActivity = { id: string; label: string; state: "pending" | "running" | "done" | "failed" | "cancelled" | "review"; detail: string; time: number };
const activityKey = (project: string, thread: string) => "runium:vibe:activity:v1:" + project + ":" + thread;
export function readVibeActivity(project: string, thread: string, running = false): VibeActivity[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(activityKey(project, thread)) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.slice(-20).filter((item): item is VibeActivity => !!item && typeof item.id === "string" &&
      typeof item.label === "string" && typeof item.detail === "string" && typeof item.time === "number" &&
      ["pending", "running", "done", "failed", "cancelled", "review"].includes(item.state))
      .map(item => !running && (item.state === "running" || item.state === "pending")
        ? { ...item, state: "cancelled", detail: "Interrupted before completion. " + item.detail } : item);
  } catch { return []; }
}
export function saveVibeActivity(project: string, thread: string, activity: VibeActivity[]) {
  try {
    const key = activityKey(project, thread);
    if (activity.length) localStorage.setItem(key, JSON.stringify(activity.slice(-20).map(item => ({ ...item, detail: item.detail.slice(0, 16000) }))));
    else localStorage.removeItem(key);
  } catch { /* Storage may be unavailable. */ }
}
