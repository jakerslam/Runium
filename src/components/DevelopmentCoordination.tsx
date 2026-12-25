import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  GitMerge,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import {
  RUNIUM_HOTSPOTS,
  TASK_STATUS_LABELS,
  type ActorKind,
  type CoordinationSnapshot,
  type DevelopmentTask,
  type MergeCandidate,
  type TaskPriority,
  type TaskStatus,
} from "../runtime/coordination/model";
import { evaluateMergeReadiness } from "../runtime/coordination/overlap";
import { GitHubCoordinationProvider, LocalCoordinationProvider } from "../runtime/coordination/providers";
import "./developmentCoordination.css";

type CoordTab = "overview" | "tasks" | "branches" | "queue" | "overlaps";

const COLUMNS: { key: string; label: string; statuses: TaskStatus[] }[] = [
  { key: "backlog", label: "Backlog", statuses: ["backlog", "ready", "deferred"] },
  { key: "active", label: "In Progress", statuses: ["claimed", "in_progress", "blocked", "reopened"] },
  { key: "review", label: "Review", statuses: ["review", "ready_to_merge"] },
  { key: "done", label: "Done", statuses: ["merged", "verified_in_production", "cancelled"] },
];

const REPO_PREF_KEY = "runium:coordination:repo:v1";

function loadSavedRepo(): string {
  try { return localStorage.getItem(REPO_PREF_KEY) || "jakerslam/Runium"; } catch { return "jakerslam/Runium"; }
}

function ActorBadge({ kind, name }: { kind?: ActorKind; name?: string }) {
  if (!name) return <span className="dc-muted">Unassigned</span>;
  const Icon = kind === "human" ? User : Bot;
  return (
    <span className={`dc-actor dc-actor-${kind ?? "agent"}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{name}</span>
    </span>
  );
}

function readinessLabel(state: ReturnType<typeof evaluateMergeReadiness>["state"]) {
  if (state === "ready") return "Ready to merge";
  if (state === "pending") return "Checks running";
  if (state === "blocked") return "Blocked";
  if (state === "requires_authorization") return "Needs sync";
  return "Unknown";
}

export function DevelopmentCoordination() {
  const [tab, setTab] = useState<CoordTab>("overview");
  const [mode, setMode] = useState<"github" | "local">("github");
  const [advanced, setAdvanced] = useState(false);
  const [repoInput, setRepoInput] = useState(loadSavedRepo);
  const [token, setToken] = useState("");
  const [snapshot, setSnapshot] = useState<CoordinationSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedTask, setSelectedTask] = useState<DevelopmentTask | null>(null);
  const [creating, setCreating] = useState(false);
  const refreshGeneration = useRef(0);
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");
  const [newScopeFiles, setNewScopeFiles] = useState("");
  const [newAssignee, setNewAssignee] = useState("");

  async function refresh(targetMode = mode, repo = repoInput) {
    const generation = ++refreshGeneration.current;
    setLoading(true);
    setError("");
    try {
      if (targetMode === "github") {
        const provider = new GitHubCoordinationProvider(repo, token.trim());
        const next = await provider.loadSnapshot();
        if (generation !== refreshGeneration.current) return;
        try { localStorage.setItem(REPO_PREF_KEY, provider.repository); } catch { /* optional */ }
        setSnapshot(next);
      } else {
        const provider = new LocalCoordinationProvider("*");
        const next = await provider.loadSnapshot();
        if (generation !== refreshGeneration.current) return;
        setSnapshot(next);
      }
    } catch (reason) {
      if (generation !== refreshGeneration.current) return;
      setError(reason instanceof Error ? reason.message : "Could not load coordination data.");
    } finally {
      if (generation === refreshGeneration.current) setLoading(false);
    }
  }

  useEffect(() => {
    void refresh(mode, repoInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  async function handleCreateLocalTask(event: React.FormEvent) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    setError("");
    try {
      const provider = new LocalCoordinationProvider("*");
      const files = newScopeFiles.split(",").map(s => s.trim()).filter(Boolean);
      const assigneeName = newAssignee.trim();
      await provider.createTask({
        projectId: "default",
        title: newTitle,
        priority: newPriority,
        status: "backlog",
        intendedScope: { files },
        assignee: assigneeName
          ? {
              id: assigneeName.toLowerCase().replace(/\s+/g, "-"),
              displayName: assigneeName,
              kind: /codex/i.test(assigneeName) ? "codex" : /gemini/i.test(assigneeName) ? "gemini" : /claude/i.test(assigneeName) ? "claude" : "human",
              verification: "self_reported",
            }
          : undefined,
      });
      setNewTitle("");
      setNewScopeFiles("");
      setNewAssignee("");
      setCreating(false);
      await refresh("local", repoInput);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create task.");
    }
  }

  async function handleLocalStatusChange(task: DevelopmentTask, nextStatus: TaskStatus) {
    try {
      const provider = new LocalCoordinationProvider("*");
      const updated = await provider.updateTask(task.id, { expectedRevision: task.revision, status: nextStatus });
      setSelectedTask(updated);
      await refresh("local", repoInput);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update task.");
    }
  }

  const metrics = useMemo(() => {
    const tasks = snapshot?.tasks ?? [];
    const active = tasks.filter(t => !["merged", "verified_in_production", "cancelled", "deferred"].includes(t.status)).length;
    const readyToMerge = (snapshot?.mergeCandidates ?? []).filter(c => evaluateMergeReadiness(c).state === "ready").length;
    const blocked = tasks.filter(t => t.status === "blocked" || t.blockers.some(b => !b.resolved)).length;
    const overlaps = (snapshot?.overlaps ?? []).filter(o => o.kind !== "hotspot").length;
    return { active, readyToMerge, blocked, overlaps };
  }, [snapshot]);

  const queueItems = useMemo(() => {
    return (snapshot?.mergeCandidates ?? []).map(candidate => ({
      candidate,
      readiness: evaluateMergeReadiness(candidate),
    }));
  }, [snapshot]);

  return (
    <section className="dc-root" aria-label="Development Coordination">
      <header className="dc-header">
        <div>
          <p className="dc-eyebrow">Runium / Development</p>
          <h1>Development Coordination</h1>
          <p className="dc-subtitle">
            Coordinate parallel human and agent work, surface scope overlaps, and verify merge readiness.
          </p>
        </div>
        <div className="dc-header-actions">
          <div className="dc-mode-switch" role="group" aria-label="Coordination source">
            <button
              type="button"
              className={mode === "github" ? "active" : ""}
              aria-pressed={mode === "github"}
              onClick={() => { setMode("github"); setSelectedTask(null); }}
            >
              GitHub
            </button>
            <button
              type="button"
              className={mode === "local" ? "active" : ""}
              aria-pressed={mode === "local"}
              onClick={() => { setMode("local"); setSelectedTask(null); }}
            >
              Local only
            </button>
          </div>
          <label className="dc-toggle">
            <input type="checkbox" checked={advanced} onChange={e => setAdvanced(e.target.checked)} />
            <span>Advanced</span>
          </label>
          {mode === "local" && (
            <button type="button" className="dc-btn dc-btn-primary" onClick={() => setCreating(true)}>
              <Plus size={14} aria-hidden="true" /> New task
            </button>
          )}
          <button type="button" className="dc-btn" disabled={loading} onClick={() => void refresh()}>
            <RefreshCw size={14} className={loading ? "dc-spin" : ""} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      {mode === "github" && (
        <form
          className="dc-connect-bar"
          onSubmit={e => { e.preventDefault(); void refresh("github", repoInput); }}
        >
          <label className="dc-field">
            <span>Repository</span>
            <input
              type="text"
              value={repoInput}
              onChange={e => setRepoInput(e.target.value)}
              placeholder="owner/repository"
              aria-label="GitHub repository"
            />
          </label>
          <label className="dc-field">
            <span>Optional token (memory only)</span>
            <input
              type="password"
              value={token}
              onChange={e => setToken(e.target.value)}
              placeholder="ghp_... (optional, never saved)"
              autoComplete="off"
              aria-label="Optional GitHub token"
            />
          </label>
          <button type="submit" className="dc-btn dc-btn-primary" disabled={loading}>Load</button>
        </form>
      )}

      {snapshot?.notice && (
        <div className="dc-notice" role="status">
          <ShieldAlert size={15} aria-hidden="true" />
          <span>{snapshot.notice}</span>
        </div>
      )}

      {error && (
        <div className="dc-error" role="alert">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <nav className="dc-tabs" aria-label="Coordination views">
        {(
          [
            ["overview", "Overview"],
            ["tasks", "Tasks"],
            ["branches", "Branches"],
            ["queue", "Merge Queue"],
            ["overlaps", "Overlaps & Hotspots"],
          ] as [CoordTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? "active" : ""}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="dc-summary-strip" role="region" aria-label="Coordination summary">
        <div className="dc-metric"><strong>{metrics.active}</strong><span>Active tasks</span></div>
        <div className="dc-metric"><strong>{metrics.readyToMerge}</strong><span>Ready to merge</span></div>
        <div className="dc-metric"><strong>{metrics.blocked}</strong><span>Blocked</span></div>
        <div className="dc-metric"><strong>{metrics.overlaps}</strong><span>Overlap warnings</span></div>
      </div>

      {creating && mode === "local" && (
        <form className="dc-create-card" onSubmit={handleCreateLocalTask}>
          <div className="dc-create-head">
            <h2>New local task</h2>
            <button type="button" className="dc-icon-btn" onClick={() => setCreating(false)} aria-label="Cancel new task">
              <X size={16} />
            </button>
          </div>
          <div className="dc-create-grid">
            <label className="dc-field">
              <span>Title</span>
              <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Fix editor focus after Escape" required />
            </label>
            <label className="dc-field">
              <span>Priority</span>
              <select value={newPriority} onChange={e => setNewPriority(e.target.value as TaskPriority)}>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
            <label className="dc-field">
              <span>Assignee (optional)</span>
              <input value={newAssignee} onChange={e => setNewAssignee(e.target.value)} placeholder="Codex, Gemini, or name" />
            </label>
            <label className="dc-field">
              <span>Intended scope files (comma-separated)</span>
              <input value={newScopeFiles} onChange={e => setNewScopeFiles(e.target.value)} placeholder="src/App.tsx, api/vibe.ts" />
            </label>
          </div>
          <div className="dc-create-actions">
            <button type="button" className="dc-btn" onClick={() => setCreating(false)}>Cancel</button>
            <button type="submit" className="dc-btn dc-btn-primary">Create task</button>
          </div>
        </form>
      )}

      <div className="dc-body">
        <div className="dc-main">
          {(tab === "overview" || tab === "tasks") && (
            <div className="dc-board" aria-label="Task board">
              {COLUMNS.map(column => {
                const items = (snapshot?.tasks ?? []).filter(t => column.statuses.includes(t.status));
                return (
                  <div key={column.key} className="dc-column">
                    <div className="dc-column-head">
                      <h2>{column.label}</h2>
                      <span>{items.length}</span>
                    </div>
                    {items.length === 0 ? (
                      <p className="dc-empty">No tasks</p>
                    ) : (
                      <ul className="dc-card-list">
                        {items.map(task => {
                          const hasOverlap = (snapshot?.overlaps ?? []).some(o => o.kind !== "hotspot" && o.taskIds.includes(task.id));
                          return (
                            <li key={task.id}>
                              <button
                                type="button"
                                className={`dc-card ${selectedTask?.id === task.id ? "selected" : ""}`}
                                onClick={() => setSelectedTask(task)}
                              >
                                <span className="dc-card-title">{task.title}</span>
                                <div className="dc-card-meta">
                                  <ActorBadge kind={task.assignee?.kind} name={task.assignee?.displayName} />
                                  <span className={`dc-pill dc-status-${task.status}`}>{TASK_STATUS_LABELS[task.status]}</span>
                                </div>
                                {(advanced || hasOverlap) && (
                                  <div className="dc-card-flags">
                                    {hasOverlap && (
                                      <span className="dc-flag dc-flag-warn">
                                        <AlertTriangle size={11} aria-hidden="true" /> Scope overlap
                                      </span>
                                    )}
                                    {advanced && task.workingBranch && (
                                      <span className="dc-flag">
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
                  </div>
                );
              })}
            </div>
          )}

          {tab === "branches" && (
            <div className="dc-list-panel">
              <h2>Active branches</h2>
              {!snapshot?.branches.length ? (
                <p className="dc-empty">No open pull request branches loaded. Connect a GitHub repository to inspect active branches.</p>
              ) : (
                <table className="dc-table">
                  <thead>
                    <tr><th>Branch</th><th>Base</th><th>Ahead</th><th>Behind</th><th>Head SHA</th><th>Status</th><th>Checked</th></tr>
                  </thead>
                  <tbody>
                    {snapshot.branches.map(branch => (
                      <tr key={branch.name}>
                        <td><code>{branch.name}</code></td>
                        <td><code>{branch.baseBranch}</code></td>
                        <td>{branch.status === "unknown" ? "—" : `+${branch.aheadBy}`}</td>
                        <td>{branch.status === "unknown" ? "—" : `-${branch.behindBy}`}</td>
                        <td><code>{branch.headSha.slice(0, 7)}</code></td>
                        <td><span className={`dc-pill dc-branch-${branch.status}`}>{branch.status}</span></td>
                        <td>{new Date(branch.lastCheckedAt).toLocaleTimeString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === "queue" && (
            <div className="dc-list-panel">
              <h2>Merge Queue (read-only view)</h2>
              <p className="dc-muted">
                Readiness is derived from live GitHub mergeability and check-run status. Merging requires repository authorization.
              </p>
              {queueItems.length === 0 ? (
                <p className="dc-empty">No open pull requests in the queue.</p>
              ) : (
                <ul className="dc-queue-list">
                  {queueItems.map(({ candidate, readiness }, index) => (
                    <li key={candidate.id} className="dc-queue-item">
                      <div className="dc-queue-head">
                        <span className="dc-queue-order">{index + 1}</span>
                        <div>
                          <a href={candidate.url} target="_blank" rel="noreferrer" className="dc-queue-title">
                            PR #{candidate.pullRequestNumber} {candidate.title} <ExternalLink size={12} aria-hidden="true" />
                          </a>
                          <div className="dc-queue-sub">
                            <code>{candidate.headBranch}</code> → <code>{candidate.baseBranch}</code>
                          </div>
                        </div>
                        <span className={`dc-pill dc-readiness-${readiness.state}`}>
                          {readinessLabel(readiness.state)}
                        </span>
                      </div>
                      {advanced && (
                        <ul className="dc-check-list">
                          {readiness.checks.map(check => (
                            <li key={check.label} className={`dc-check dc-check-${check.status}`}>
                              {check.status === "pass" ? <CheckCircle2 size={13} /> : check.status === "pending" ? <Clock size={13} /> : <AlertTriangle size={13} />}
                              <span>{check.label}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {(snapshot?.deployments ?? []).length > 0 && (
                <>
                  <h3>Recent deployments</h3>
                  <ul className="dc-hotspot-list">
                    {snapshot!.deployments.map(dep => (
                      <li key={`${dep.environment}-${dep.commitSha ?? dep.checkedAt}`}>
                        <strong>{dep.environment}</strong>{" "}
                        <span className={`dc-pill dc-readiness-${dep.status === "ready" ? "ready" : dep.status === "error" ? "blocked" : "pending"}`}>
                          {dep.status}
                        </span>{" "}
                        {dep.commitSha && <code>{dep.commitSha.slice(0, 7)}</code>}{" "}
                        {dep.url && <a href={dep.url} target="_blank" rel="noreferrer">Open <ExternalLink size={11} aria-hidden="true" /></a>}
                        {dep.note && <div className="dc-muted">{dep.note}</div>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {tab === "overlaps" && (
            <div className="dc-list-panel">
              <h2>Detected Scope Overlaps</h2>
              {!snapshot?.overlaps.length ? (
                <p className="dc-empty">No overlapping scopes or hotspot hits detected across active tasks.</p>
              ) : (
                <ul className="dc-overlap-list">
                  {snapshot.overlaps.map(overlap => (
                    <li key={overlap.id} className={`dc-overlap dc-sev-${overlap.severity}`}>
                      <div className="dc-overlap-head">
                        <Layers size={14} aria-hidden="true" />
                        <code>{overlap.path}</code>
                        <span className="dc-pill">{overlap.kind.replace(/_/g, " ")}</span>
                      </div>
                      <p>{overlap.explanation}</p>
                      <small>Tasks: {overlap.taskTitles.join(" · ")}</small>
                    </li>
                  ))}
                </ul>
              )}
              <h3>Known repository merge hotspots</h3>
              <ul className="dc-hotspot-list">
                {RUNIUM_HOTSPOTS.map(hotspot => (
                  <li key={hotspot.path}>
                    <code>{hotspot.path}</code>
                    <span className="dc-muted">{hotspot.commitsInWindow} commits / 100 — {hotspot.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {selectedTask && (
          <aside className="dc-detail" aria-label="Task details">
            <div className="dc-detail-head">
              <h2>{selectedTask.title}</h2>
              <button type="button" className="dc-icon-btn" onClick={() => setSelectedTask(null)} aria-label="Close task details">
                <X size={16} />
              </button>
            </div>
            <dl className="dc-detail-grid">
              <dt>Status</dt>
              <dd>
                {selectedTask.source === "local" ? (
                  <select
                    value={selectedTask.status}
                    onChange={e => void handleLocalStatusChange(selectedTask, e.target.value as TaskStatus)}
                    aria-label="Task status"
                  >
                    {Object.entries(TASK_STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                ) : (
                  <span className={`dc-pill dc-status-${selectedTask.status}`}>{TASK_STATUS_LABELS[selectedTask.status]}</span>
                )}
              </dd>
              <dt>Assignee</dt>
              <dd><ActorBadge kind={selectedTask.assignee?.kind} name={selectedTask.assignee?.displayName} /></dd>
              <dt>Source</dt>
              <dd>{selectedTask.source === "github" ? "GitHub (authoritative)" : "Local only (browser)"}</dd>
              {selectedTask.workingBranch && (<><dt>Branch</dt><dd><code>{selectedTask.workingBranch}</code></dd></>)}
              {selectedTask.pullRequestUrl && (
                <>
                  <dt>Pull Request</dt>
                  <dd>
                    <a href={selectedTask.pullRequestUrl} target="_blank" rel="noreferrer">
                      <GitMerge size={12} aria-hidden="true" /> #{selectedTask.pullRequestNumber}
                    </a>
                  </dd>
                </>
              )}
            </dl>
            {selectedTask.blockers.length > 0 && (
              <div className="dc-detail-section">
                <h3>Blockers</h3>
                <ul className="dc-check-list">
                  {selectedTask.blockers.map(b => (
                    <li key={b.id} className="dc-check dc-check-fail">
                      <AlertTriangle size={13} /> <span>{b.summary}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {selectedTask.intendedScope.files.length > 0 && (
              <div className="dc-detail-section">
                <h3>Intended scope</h3>
                <ul className="dc-file-list">
                  {selectedTask.intendedScope.files.map(file => <li key={file}><code>{file}</code></li>)}
                </ul>
              </div>
            )}
            {selectedTask.observedScope && selectedTask.observedScope.files.length > 0 && (
              <div className="dc-detail-section">
                <h3>Observed changed files ({selectedTask.observedScope.files.length})</h3>
                <ul className="dc-file-list">
                  {selectedTask.observedScope.files.slice(0, 20).map(file => <li key={file}><code>{file}</code></li>)}
                </ul>
              </div>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
