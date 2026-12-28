import { AlertTriangle, GitMerge, Layers } from "lucide-react";
import type { CoordinationSnapshot, DevelopmentTask } from "../../runtime/coordination/model";
import { evaluateMergeReadiness } from "../../runtime/coordination/overlap";
import { formatTaskPresentation, primaryUnresolvedBlocker } from "../../runtime/coordination/taskPresentation";

export function CoordinationOverview({
  snapshot,
  onOpenTasks,
  onOpenBlockedTasks,
  onOpenQueue,
  onOpenOverlaps,
  onSelectTask,
}: {
  snapshot: CoordinationSnapshot;
  onOpenTasks: () => void;
  onOpenBlockedTasks?: () => void;
  onOpenQueue: () => void;
  onOpenOverlaps: () => void;
  onSelectTask: (task: DevelopmentTask) => void;
}) {
  const tasks = snapshot.tasks ?? [];
  const blockedTasks = tasks.filter(
    t => t.status === "blocked" || t.blockers.some(b => !b.resolved),
  );
  const overlapFindings = (snapshot.overlaps ?? []).filter(o => o.kind !== "hotspot");
  const readyCandidates = (snapshot.mergeCandidates ?? []).filter(
    c => evaluateMergeReadiness(c).state === "ready",
  );

  return (
    <div className="dc-overview" aria-label="Development overview">
      <div className="dc-overview-grid">
        <section className="dc-overview-panel">
          <header>
            <h2>
              <AlertTriangle size={16} aria-hidden="true" /> Blocked work
            </h2>
            <button type="button" className="dc-link-btn" onClick={onOpenBlockedTasks ?? onOpenTasks}>
              View filtered list
            </button>
          </header>
          {blockedTasks.length === 0 ? (
            <p className="dc-empty">No blocked tasks in the current snapshot.</p>
          ) : (
            <ul className="dc-overview-list">
              {blockedTasks.slice(0, 8).map(task => {
                const pres = formatTaskPresentation(task);
                const blocker = primaryUnresolvedBlocker(task);
                return (
                  <li key={task.id}>
                    <button type="button" className="dc-overview-item" onClick={() => onSelectTask(task)}>
                      <span className="dc-overview-item-title">
                        {pres.identifier && <span className="dc-card-id">{pres.identifier}</span>}
                        {pres.title}
                      </span>
                      <span className="dc-overview-item-sub">
                        {blocker?.summary ?? "Blocked — see task details"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="dc-overview-panel">
          <header>
            <h2>
              <GitMerge size={16} aria-hidden="true" /> Merge-ready
            </h2>
            <button type="button" className="dc-link-btn" onClick={onOpenQueue}>
              Merge queue
            </button>
          </header>
          {readyCandidates.length === 0 ? (
            <p className="dc-empty">{snapshot.repository ? "No PRs are ready to merge in this snapshot." : "Connect a repository to inspect merge readiness."}</p>
          ) : (
            <ul className="dc-overview-list">
              {readyCandidates.slice(0, 6).map(c => (
                <li key={c.id}>
                  <a className="dc-overview-item" href={c.url} target="_blank" rel="noreferrer">
                    <span className="dc-overview-item-title">PR #{c.pullRequestNumber}</span>
                    <span className="dc-overview-item-sub">{c.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="dc-overview-panel">
          <header>
            <h2>
              <Layers size={16} aria-hidden="true" /> Scope overlaps
            </h2>
            <button type="button" className="dc-link-btn" onClick={onOpenOverlaps}>
              All overlaps
            </button>
          </header>
          {overlapFindings.length === 0 ? (
            <p className="dc-empty">No scope overlaps detected.</p>
          ) : (
            <ul className="dc-overview-list">
              {overlapFindings.slice(0, 6).map(f => (
                <li key={f.id}>
                  <div className="dc-overview-item dc-overview-static">
                    <span className="dc-overview-item-title">{f.explanation}</span>
                    <span className="dc-overview-item-sub">{f.path}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}