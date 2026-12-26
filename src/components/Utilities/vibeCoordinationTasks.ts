import { LocalCoordinationProvider } from "../../runtime/coordination/providers";
import { EMPTY_SCOPE, type DevelopmentTask, type TaskStatus } from "../../runtime/coordination/model";
import type { VibeTask } from "./vibeTasks";

export function coordinationTaskView(task: DevelopmentTask, local?: VibeTask): VibeTask {
  return {
    id: task.id, title: task.title, objective: task.description,
    createdAt: Date.parse(task.createdAt) || Date.now(),
    archived: task.status === "deferred", findings: local?.findings ?? [],
    acceptanceCriteria: task.acceptanceCriteria, baseCommit: task.baseCommit, revision: task.revision, status: task.status, previousStatus: local?.previousStatus,
  };
}

export async function loadVibeCoordinationTasks(projectId: string, legacy: VibeTask[]): Promise<VibeTask[]> {
  const provider = new LocalCoordinationProvider(projectId);
  let snapshot = await provider.loadSnapshot();
  const migrationKey = "runium:vibe:coordination-migrated:v1:" + projectId;
  for (const task of localStorage.getItem(migrationKey) ? [] : legacy) {
    if (snapshot.tasks.some(item => item.id === task.id)) continue;
    const date = new Date(task.createdAt).toISOString();
    await provider.restoreLocalTask({
      id: task.id, projectId, title: task.title, description: task.objective,
      status: task.archived ? "deferred" : "backlog", priority: "medium", intendedScope: { ...EMPTY_SCOPE },
      dependencies: [], acceptanceCriteria: [], blockers: [], source: "local",
      revision: 1, createdAt: date, updatedAt: date,
    });
  }
  localStorage.setItem(migrationKey, "1");
  snapshot = await provider.loadSnapshot();
  return snapshot.tasks.map(task => coordinationTaskView(task, legacy.find(item => item.id === task.id)));
}

export async function createVibeCoordinationTask(projectId: string, title: string, objective: string) {
  const task = await new LocalCoordinationProvider(projectId).createTask({ projectId, title, description: objective });
  return coordinationTaskView(task);
}

export async function updateVibeCoordinationTask(projectId: string, id: string, change: { title: string; objective: string }) {
  const provider = new LocalCoordinationProvider(projectId);
  const task = (await provider.loadSnapshot()).tasks.find(item => item.id === id);
  if (!task) throw new Error("Task not found in Development Coordination.");
  return coordinationTaskView(await provider.updateTask(id, { expectedRevision: task.revision, title: change.title, description: change.objective }));
}

export async function deleteVibeCoordinationTask(projectId: string, id: string) {
  const provider = new LocalCoordinationProvider(projectId);
  const task = (await provider.loadSnapshot()).tasks.find(item => item.id === id);
  if (!task) throw new Error("Task not found in Development Coordination.");
  await provider.deleteLocalTask(id, task.revision);
}

export async function archiveVibeCoordinationTask(projectId: string, id: string, archived: boolean, previousStatus?: TaskStatus) {
  const provider = new LocalCoordinationProvider(projectId);
  const task = (await provider.loadSnapshot()).tasks.find(item => item.id === id);
  if (!task) throw new Error("Task not found in Development Coordination.");
  return { ...coordinationTaskView(await provider.updateTask(id, { expectedRevision: task.revision, status: archived ? "deferred" : previousStatus ?? "backlog" })), previousStatus: archived ? task.status : undefined };
}
