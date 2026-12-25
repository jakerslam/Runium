import type { TaskStatus } from "./model";

export interface BoardColumn {
  key: string;
  label: string;
  statuses: TaskStatus[];
  tone: "neutral" | "active" | "blocked" | "review" | "done";
}

/** Kanban columns — blocked is its own lane (not grouped under In Progress). */
export const BOARD_COLUMNS: BoardColumn[] = [
  { key: "backlog", label: "Backlog", statuses: ["backlog", "ready", "deferred"], tone: "neutral" },
  { key: "active", label: "In progress", statuses: ["claimed", "in_progress", "reopened"], tone: "active" },
  { key: "blocked", label: "Blocked", statuses: ["blocked"], tone: "blocked" },
  { key: "review", label: "Review", statuses: ["review", "ready_to_merge"], tone: "review" },
  { key: "done", label: "Done", statuses: ["merged", "verified_in_production", "cancelled"], tone: "done" },
];

export function columnForStatus(status: TaskStatus): BoardColumn {
  return BOARD_COLUMNS.find(c => c.statuses.includes(status)) ?? BOARD_COLUMNS[0]!;
}

/** Default status applied when a local task is dropped on a column (drag-and-drop). */
export const COLUMN_DROP_STATUS: Record<BoardColumn["key"], TaskStatus> = {
  backlog: "ready",
  active: "in_progress",
  blocked: "blocked",
  review: "review",
  done: "cancelled",
};