import { useState } from "react";
import { AlertTriangle, GitBranch } from "lucide-react";
import { BOARD_COLUMNS, COLUMN_DROP_STATUS, type BoardColumn } from "../../runtime/coordination/boardModel";
import { TASK_STATUS_LABELS, type DevelopmentTask, type ScopeOverlap, type TaskStatus } from "../../runtime/coordination/model";
import { isExpectedOverlap } from "../../runtime/coordination/overlapPresentation";
import {
  blockerSummary,
  formatTaskPresentation,
  primaryUnresolvedBlocker,
} from "../../runtime/coordination/taskPresentation";
import { ActorBadge } from "./CoordinationActorBadge";

export function CoordinationBoard({
  tasks,
  tasksById,
  overlaps,
  advanced,
  selectedTaskId,
  onSelectTask,
  allowLocalDragDrop,
  onMoveTask,
}: {
  tasks: DevelopmentTask[];
  tasksById: Map<string, DevelopmentTask>;
  overlaps: ScopeOverlap[];
  advanced: boolean;
  selectedTaskId?: string;
  onSelectTask: (task: DevelopmentTask) => void;
  allowLocalDragDrop?: boolean;
  onMoveTask?: (task: DevelopmentTask, status: TaskStatus) => void;
}) {
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<BoardColumn["key"] | null>(null);

  function handleDrop(columnKey: BoardColumn["key"]) {
    if (!allowLocalDragDrop || !onMoveTask || !dragTaskId) return;
    const task = tasks.find(t => t.id === dragTaskId);
    if (!task || task.source !== "local") return;
    const next = COLUMN_DROP_STATUS[columnKey];
    if (task.status !== next) onMoveTask(task, next);
    setDragTaskId(null);
    setDropColumn(null);
  }

  return (
    <div className="dc-board-scroll">
      {allowLocalDragDrop && (
        <p className="dc-drag-hint">Drag local tasks between columns to update status. GitHub tasks are read-only.</p>
      )}
      <div className="dc-board" aria-label="Task board">
        {BOARD_COLUMNS.map(column => {
          const items = tasks.filter(t => column.statuses.includes(t.status));
          return (
            <section
              key={column.key}
              className={`dc-column dc-column-${column.tone} ${dropColumn === column.key ? "dc-column-drop-target" : ""}`}
              aria-label={column.label}
              onDragOver={e => {
                if (!allowLocalDragDrop) return;
                e.preventDefault();
                setDropColumn(column.key);
              }}
              onDragLeave={() => {
                if (dropColumn === column.key) setDropColumn(null);
              }}
              onDrop={e => {
                e.preventDefault();
                handleDrop(column.key);
              }}
            >
              <div className="dc-column-head">
                <span className={`dc-column-dot dc-column-dot-${column.tone}`} aria-hidden="true" />
                <h2>{column.label}</h2>
                <span className="dc-column-count">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <p className="dc-empty">No tasks</p>
              ) : (
                <ul className="dc-card-list">
                  {items.map(task => {
                    const presentation = formatTaskPresentation(task);
                    const overlapFinding = overlaps.find(
                      o => o.kind !== "hotspot" && o.taskIds.includes(task.id),
                    );
                    const blocker = primaryUnresolvedBlocker(task);
                    const showOverlap = advanced || overlapFinding || blocker?.kind === "scope_overlap";
                    const draggable = Boolean(allowLocalDragDrop && task.source === "local");
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          className={`dc-card ${selectedTaskId === task.id ? "selected" : ""} ${dragTaskId === task.id ? "is-dragging" : ""}`}
                          aria-label={presentation.accessibleLabel}
                          draggable={draggable}
                          onDragStart={e => {
                            if (!draggable) return;
                            setDragTaskId(task.id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => {
                            setDragTaskId(null);
                            setDropColumn(null);
                          }}
                          onClick={() => onSelectTask(task)}
                        >
                          <div className="dc-card-head">
                            {presentation.identifier && (
                              <span className="dc-card-id">{presentation.identifier}</span>
                            )}
                            {presentation.commitPrefix && (
                              <span className="dc-card-prefix">{presentation.commitPrefix}</span>
                            )}
                          </div>
                          <span className="dc-card-title">{presentation.title}</span>
                          <div className="dc-card-meta">
                            <ActorBadge assignee={task.assignee} />
                            {task.status !== "blocked" && column.key !== "done" && (
                              <span className={`dc-pill dc-status-${task.status}`}>
                                {TASK_STATUS_LABELS[task.status]}
                              </span>
                            )}
                          </div>
                          {(blocker || showOverlap || (advanced && task.workingBranch)) && (
                            <div className="dc-card-flags">
                              {blocker && (
                                <span
                                  className={`dc-flag ${
                                    blocker.kind === "scope_overlap" ? "dc-flag-warn" : "dc-flag-danger"
                                  }`}
                                >
                                  <AlertTriangle size={11} aria-hidden="true" />
                                  {blockerSummary(blocker)}
                                </span>
                              )}
                              {!blocker && showOverlap && overlapFinding && (
                                <span
                                  className={`dc-flag ${
                                    isExpectedOverlap(overlapFinding, tasksById) ? "dc-flag-muted" : "dc-flag-warn"
                                  }`}
                                >
                                  <AlertTriangle size={11} aria-hidden="true" />
                                  {isExpectedOverlap(overlapFinding, tasksById)
                                    ? "Expected overlap"
                                    : "Scope overlap"}
                                </span>
                              )}
                              {advanced && task.workingBranch && (
                                <span className="dc-flag dc-flag-muted">
                                  <GitBranch size={11} aria-hidden="true" /> {task.workingBranch}
                                </span>
                              )}
                            </div>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}