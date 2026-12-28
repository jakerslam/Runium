import { AlertTriangle, ExternalLink, GitMerge, Layers, X } from "lucide-react";
import {
  TASK_STATUS_LABELS,
  normalizeRepoPath,
  type DevelopmentTask,
  type ScopeOverlap,
  type TaskStatus,
} from "../../runtime/coordination/model";
import { compareDeclaredVsObservedScope } from "../../runtime/coordination/overlap";
import type { MergeReadinessResult } from "../../runtime/coordination/model";
import { BLOCKER_KIND_SHORT, formatTaskPresentation } from "../../runtime/coordination/taskPresentation";
import { ActorBadge } from "./CoordinationActorBadge";
import { TaskAgentAssignment } from "./TaskAgentAssignment";
import { TaskFrictionLinks } from "./TaskFrictionLinks";

export function CoordinationTaskDetail({
  task,
  repository,
  relatedTasksById,
  overlaps,
  mergeReadiness,
  onClose,
  onLocalStatusChange,
  onLocalTaskUpdated,
}: {
  task: DevelopmentTask;
  repository?: string;
  relatedTasksById: Map<string, DevelopmentTask>;
  overlaps: ScopeOverlap[];
  mergeReadiness?: MergeReadinessResult;
  onClose: () => void;
  onLocalStatusChange: (task: DevelopmentTask, status: TaskStatus) => void;
  onLocalTaskUpdated: (task: DevelopmentTask) => void;
}) {
  const pres = formatTaskPresentation(task);
  const scopeCheck = compareDeclaredVsObservedScope(task.intendedScope, task.observedScope);

  return (
    <aside className="dc-detail" aria-label="Task details">
      <div className="dc-detail-head">
        <div>
          <div className="dc-card-head">
            {pres.identifier && <span className="dc-card-id">{pres.identifier}</span>}
            {pres.commitPrefix && <span className="dc-card-prefix">{pres.commitPrefix}</span>}
          </div>
          <h2>{pres.title}</h2>
        </div>
        <button type="button" className="dc-icon-btn" onClick={onClose} aria-label="Close task details">
          <X size={16} />
        </button>
      </div>
      <dl className="dc-detail-grid">
        <dt>Status</dt>
        <dd>
          {task.source === "local" ? (
            <select
              value={task.status}
              onChange={e => onLocalStatusChange(task, e.target.value as TaskStatus)}
              aria-label="Task status"
            >
              {Object.entries(TASK_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          ) : (
            <span className={`dc-pill dc-status-${task.status}`}>{TASK_STATUS_LABELS[task.status]}</span>
          )}
        </dd>
        <dt>Priority</dt>
        <dd className="dc-capitalize">{task.priority}</dd>
        <dt>Assignee</dt>
        <dd>
          <ActorBadge assignee={task.assignee} />
        </dd>
        <dt>Source</dt>
        <dd>{task.source === "github" ? "GitHub (read-only)" : "Local only (browser)"}</dd>
        {repository && (
          <>
            <dt>Repository</dt>
            <dd><code>{repository}</code></dd>
          </>
        )}
        {task.baseBranch && (
          <>
            <dt>Base branch</dt>
            <dd><code>{task.baseBranch}</code></dd>
          </>
        )}
        {task.workingBranch && (
          <>
            <dt>Working branch</dt>
            <dd><code>{task.workingBranch}</code></dd>
          </>
        )}
        {task.pullRequestUrl && (
          <>
            <dt>Pull request</dt>
            <dd>
              <a href={task.pullRequestUrl} target="_blank" rel="noreferrer">
                <GitMerge size={12} aria-hidden="true" /> #{task.pullRequestNumber} <ExternalLink size={11} aria-hidden="true" />
              </a>
            </dd>
          </>
        )}
        {mergeReadiness && (
          <>
            <dt>Merge readiness</dt>
            <dd>
              <span className={`dc-pill dc-readiness-${mergeReadiness.state}`}>{mergeReadiness.summary}</span>
            </dd>
          </>
        )}
      </dl>
      {task.source === "local" && <TaskAgentAssignment task={task} onAssigned={onLocalTaskUpdated}/>}
      {task.source === "local" && <TaskFrictionLinks task={task} onUpdated={onLocalTaskUpdated}/>}
      {task.description.trim() && (
        <div className="dc-detail-section">
          <h3>Description</h3>
          <p className="dc-detail-description">{task.description}</p>
        </div>
      )}
      {task.blockers.length > 0 && (
        <div className="dc-detail-section">
          <h3>Blockers</h3>
          <ul className="dc-check-list">
            {task.blockers.map(b => (
              <li key={b.id} className={`dc-check dc-check-${b.resolved ? "pass" : "fail"}`}>
                <AlertTriangle size={13} aria-hidden="true" />
                <span>
                  <strong>{BLOCKER_KIND_SHORT[b.kind]}</strong>
                  {b.summary ? ` — ${b.summary}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {task.dependencies.length > 0 && (
        <div className="dc-detail-section">
          <h3>Dependencies</h3>
          <ul className="dc-file-list">
            {task.dependencies.map(depId => {
              const dep = relatedTasksById.get(depId);
              return <li key={depId}>{dep ? dep.title : <code>{depId}</code>}</li>;
            })}
          </ul>
        </div>
      )}
      {overlaps.length > 0 && (
        <div className="dc-detail-section">
          <h3>Scope overlaps</h3>
          <ul className="dc-overlap-list dc-overlap-compact">
            {overlaps.map(o => (
              <li key={o.id} className={`dc-overlap dc-sev-${o.severity}`}>
                <div className="dc-overlap-head">
                  <Layers size={13} aria-hidden="true" />
                  <code>{o.path}</code>
                </div>
                <small>{o.explanation}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
      {task.intendedScope.files.length > 0 && (
        <div className="dc-detail-section">
          <h3>Declared scope</h3>
          <ul className="dc-file-list">
            {task.intendedScope.files.map(file => <li key={file}><code>{file}</code></li>)}
          </ul>
        </div>
      )}
      {task.observedScope && task.observedScope.files.length > 0 && (
        <div className="dc-detail-section">
          <h3>Observed changes ({task.observedScope.source})</h3>
          {!scopeCheck.matchesDeclared && (
            <p className="dc-flag dc-flag-warn dc-scope-drift">
              <AlertTriangle size={12} aria-hidden="true" />
              {scopeCheck.unexpectedFiles.length} file(s) outside declared scope
              {scopeCheck.deletedTestFiles.length > 0
                ? `; ${scopeCheck.deletedTestFiles.length} test file(s) deleted`
                : ""}
            </p>
          )}
          <ul className="dc-file-list">
            {task.observedScope.files.slice(0, 25).map(file => {
              const isUnexpected = scopeCheck.unexpectedFiles.includes(normalizeRepoPath(file));
              return (
                <li key={file}>
                  <code className={isUnexpected ? "dc-unexpected-file" : ""}>{file}</code>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </aside>
  );
}
