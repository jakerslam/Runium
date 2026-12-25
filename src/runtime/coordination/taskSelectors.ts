import { BOARD_COLUMNS, columnForStatus, type BoardColumn } from "./boardModel";
import type {
  ActorKind,
  DevelopmentTask,
  IdentityVerification,
  MergeCandidate,
  ScopeOverlap,
  TaskBlocker,
  TaskPriority,
  TaskStatus,
} from "./model";
import { evaluateMergeReadiness } from "./overlap";
import type { MergeReadinessResult } from "./model";
import { formatTaskPresentation } from "./taskPresentation";

export type TaskPresentationMode = "board" | "list";

export type ColumnFilterKey = "all" | BoardColumn["key"];

export interface TaskListFilters {
  search: string;
  column: ColumnFilterKey;
  priority: "all" | TaskPriority;
  actorKind: "all" | ActorKind;
  blockerKind: "all" | TaskBlocker["kind"] | "none";
  mergeReadiness: "all" | MergeReadinessResult["state"];
  identityVerification: "all" | IdentityVerification | "unassigned";
  /** Active = excluding done lifecycle statuses. */
  lifecycle: "all" | "active" | "blocked_attention" | "done";
}

export const DEFAULT_TASK_FILTERS: TaskListFilters = {
  search: "",
  column: "all",
  priority: "all",
  actorKind: "all",
  blockerKind: "all",
  mergeReadiness: "all",
  identityVerification: "all",
  lifecycle: "all",
};

const DONE_STATUSES: TaskStatus[] = ["merged", "verified_in_production", "cancelled"];

function matchesLifecycle(task: DevelopmentTask, lifecycle: TaskListFilters["lifecycle"]): boolean {
  if (lifecycle === "all") return true;
  if (lifecycle === "done") return DONE_STATUSES.includes(task.status);
  if (lifecycle === "active") return !DONE_STATUSES.includes(task.status) && task.status !== "deferred";
  if (lifecycle === "blocked_attention") {
    return task.status === "blocked" || task.blockers.some(b => !b.resolved);
  }
  return true;
}

export function mergeCandidateForTask(
  task: DevelopmentTask,
  candidates: MergeCandidate[],
): MergeCandidate | undefined {
  if (!task.pullRequestNumber) return undefined;
  return candidates.find(c => c.pullRequestNumber === task.pullRequestNumber);
}

export function readinessForTask(
  task: DevelopmentTask,
  candidates: MergeCandidate[],
): MergeReadinessResult | undefined {
  const candidate = mergeCandidateForTask(task, candidates);
  if (!candidate) return undefined;
  return evaluateMergeReadiness(candidate);
}

export function overlapsForTask(taskId: string, overlaps: ScopeOverlap[]): ScopeOverlap[] {
  return overlaps.filter(o => o.kind !== "hotspot" && o.taskIds.includes(taskId));
}

function matchesSearch(task: DevelopmentTask, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  const pres = formatTaskPresentation(task);
  const haystack = [
    pres.accessibleLabel,
    task.workingBranch ?? "",
    task.assignee?.displayName ?? "",
    task.description,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function matchesColumn(task: DevelopmentTask, column: ColumnFilterKey): boolean {
  if (column === "all") return true;
  const boardCol = BOARD_COLUMNS.find(c => c.key === column);
  return boardCol ? boardCol.statuses.includes(task.status) : true;
}

function matchesBlockerFilter(task: DevelopmentTask, blockerKind: TaskListFilters["blockerKind"]): boolean {
  if (blockerKind === "all") return true;
  const open = task.blockers.filter(b => !b.resolved);
  if (blockerKind === "none") return open.length === 0;
  return open.some(b => b.kind === blockerKind);
}

export function filterTasks(
  tasks: DevelopmentTask[],
  filters: TaskListFilters,
  context: { mergeCandidates: MergeCandidate[] },
): DevelopmentTask[] {
  return tasks.filter(task => {
    if (!matchesSearch(task, filters.search)) return false;
    if (!matchesColumn(task, filters.column)) return false;
    if (filters.priority !== "all" && task.priority !== filters.priority) return false;
    if (filters.actorKind !== "all") {
      const kind = task.assignee?.kind ?? "human";
      if (kind !== filters.actorKind) return false;
    }
    if (!matchesBlockerFilter(task, filters.blockerKind)) return false;
    if (filters.mergeReadiness !== "all") {
      const readiness = readinessForTask(task, context.mergeCandidates);
      if (!readiness || readiness.state !== filters.mergeReadiness) return false;
    }
    if (filters.identityVerification !== "all") {
      if (filters.identityVerification === "unassigned") {
        if (task.assignee) return false;
      } else if (task.assignee?.verification !== filters.identityVerification) {
        return false;
      }
    }
    if (!matchesLifecycle(task, filters.lifecycle)) return false;
    return true;
  });
}

const STATUS_ORDER: TaskStatus[] = [
  "blocked",
  "in_progress",
  "claimed",
  "reopened",
  "review",
  "ready_to_merge",
  "ready",
  "backlog",
  "deferred",
  "merged",
  "verified_in_production",
  "cancelled",
];

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function sortTasksForList(tasks: DevelopmentTask[]): DevelopmentTask[] {
  return [...tasks].sort((a, b) => {
      const colA = columnForStatus(a.status).key;
    const colB = columnForStatus(b.status).key;
    const colOrder = BOARD_COLUMNS.map(c => c.key);
    const colCmp = colOrder.indexOf(colA) - colOrder.indexOf(colB);
    if (colCmp !== 0) return colCmp;
    const priCmp = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (priCmp !== 0) return priCmp;
    const stCmp = STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
    if (stCmp !== 0) return stCmp;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}