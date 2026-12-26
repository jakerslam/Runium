export type VibeTaskStatus = "draft" | "active" | "blocked" | "awaiting-review" | "completed" | "archived";
export type VibeThreadStatus = "idle" | "running" | "blocked" | "completed" | "archived";

export interface VibeDevelopmentTask {
  id: string;
  projectId: string;
  title: string;
  objective: string;
  status: VibeTaskStatus;
  createdAt: number;
  updatedAt: number;
}

export interface VibeAgentThread {
  id: string;
  taskId: string;
  title: string;
  providerId: string | null;
  modelId: string | null;
  conversationId: string;
  status: VibeThreadStatus;
  createdAt: number;
  updatedAt: number;
}

export interface VibeTaskStore {
  version: 1;
  tasks: VibeDevelopmentTask[];
  threads: VibeAgentThread[];
}

const taskStoreKey = (projectId: string) => `runium:vibe:tasks:v1:${projectId}`;

export function loadVibeTaskStore(projectId: string): VibeTaskStore {
  if (typeof window === "undefined") return { version: 1, tasks: [], threads: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(taskStoreKey(projectId)) ?? "null") as Partial<VibeTaskStore> | null;
    if (raw && raw.version === 1 && Array.isArray(raw.tasks) && Array.isArray(raw.threads)) {
      return { version: 1, tasks: raw.tasks, threads: raw.threads };
    }
  } catch { /* fall through to empty store */ }
  return { version: 1, tasks: [], threads: [] };
}

export function saveVibeTaskStore(projectId: string, store: VibeTaskStore): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(taskStoreKey(projectId), JSON.stringify(store));
}

export function createVibeTask(store: VibeTaskStore, projectId: string, title: string, objective = ""): { store: VibeTaskStore; task: VibeDevelopmentTask } {
  const now = Date.now();
  const task: VibeDevelopmentTask = {
    id: crypto.randomUUID(),
    projectId,
    title: title.trim() || "Untitled task",
    objective: objective.trim(),
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
  return { store: { ...store, tasks: [task, ...store.tasks] }, task };
}

export function createVibeThread(
  store: VibeTaskStore,
  taskId: string,
  title: string,
  options: { providerId?: string | null; modelId?: string | null; conversationId?: string } = {},
): { store: VibeTaskStore; thread: VibeAgentThread } {
  if (!store.tasks.some(task => task.id === taskId)) throw new Error(`Task not found: ${taskId}`);
  const now = Date.now();
  const thread: VibeAgentThread = {
    id: crypto.randomUUID(),
    taskId,
    title: title.trim() || "New thread",
    providerId: options.providerId ?? null,
    modelId: options.modelId ?? null,
    conversationId: options.conversationId ?? crypto.randomUUID(),
    status: "idle",
    createdAt: now,
    updatedAt: now,
  };
  return {
    store: {
      ...store,
      tasks: store.tasks.map(task => task.id === taskId ? { ...task, updatedAt: now } : task),
      threads: [...store.threads, thread],
    },
    thread,
  };
}

export function threadsForTask(store: VibeTaskStore, taskId: string): VibeAgentThread[] {
  return store.threads.filter(thread => thread.taskId === taskId);
}
