import { AlertTriangle } from "lucide-react";
import { TASK_STATUS_LABELS, type DevelopmentTask } from "../../runtime/coordination/model";
import { blockerSummary, formatTaskPresentation, primaryUnresolvedBlocker } from "../../runtime/coordination/taskPresentation";
import { readinessForTask } from "../../runtime/coordination/taskSelectors";
import type { MergeCandidate, MergeReadinessState } from "../../runtime/coordination/model";
import { ActorBadge } from "./CoordinationActorBadge";

function mergeLabel(state: MergeReadinessState | undefined): string {
  if (!state) return "—";
  if (state === "ready") return "Ready";
  if (state === "pending") return "Pending";
  if (state === "blocked") return "Blocked";
  if (state === "requires_authorization") return "Auth";
  return "Unknown";
}

export function CoordinationTaskList({
  tasks,
  mergeCandidates,
  selectedTaskId,
  onSelectTask,
}: {
  tasks: DevelopmentTask[];
  mergeCandidates: MergeCandidate[];
  selectedTaskId?: string;
  onSelectTask: (task: DevelopmentTask) => void;
}) {
  if (!tasks.length) {
    return <p className="dc-empty">No tasks match the current filters.</p>;
  }

  return (
    <div className="dc-table-wrap">
      <table className="dc-table dc-task-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Title</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Assignee</th>
            <th>Branch</th>
            <th>Blocker</th>
            <th>Merge</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map(task => {
            const pres = formatTaskPresentation(task);
            const blocker = primaryUnresolvedBlocker(task);
            const readiness = readinessForTask(task, mergeCandidates);
            return (
              <tr
                key={task.id}
                className={selectedTaskId === task.id ? "selected" : ""}
                onClick={() => onSelectTask(task)}
                onKeyDown={e => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectTask(task);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={pres.accessibleLabel}
              >
                <td>{pres.identifier ?? "—"}</td>
                <td>
                  <div className="dc-list-title">
                    {pres.commitPrefix && <span className="dc-card-prefix">{pres.commitPrefix}</span>}
                    <span>{pres.title}</span>
                  </div>
                </td>
                <td><span className={`dc-pill dc-status-${task.status}`}>{TASK_STATUS_LABELS[task.status]}</span></td>
                <td className="dc-muted">{task.priority}</td>
                <td><ActorBadge kind={task.assignee?.kind} name={task.assignee?.displayName} verification={task.assignee?.verification} /></td>
                <td><code>{task.workingBranch ?? "—"}</code></td>
                <td>
                  {blocker ? (
                    <span className="dc-flag dc-flag-warn dc-list-flag">
                      <AlertTriangle size={11} aria-hidden="true" />
                      {blockerSummary(blocker)}
                    </span>
                  ) : "—"}
                </td>
                <td>
                  {readiness ? (
                    <span className={`dc-pill dc-readiness-${readiness.state}`}>{mergeLabel(readiness.state)}</span>
                  ) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}