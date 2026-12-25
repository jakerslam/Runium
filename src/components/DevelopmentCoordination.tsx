import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  RUNIUM_HOTSPOTS,
  type CoordinationSnapshot,
  type DevelopmentTask,
  type MergeCandidate,
  type TaskPriority,
  type TaskStatus,
} from "../runtime/coordination/model";
import { evaluateMergeReadiness } from "../runtime/coordination/overlap";
import { GitHubCoordinationProvider, LocalCoordinationProvider } from "../runtime/coordination/providers";
import { CoordinationBoard } from "./coordination/CoordinationBoard";
import { CoordinationOverview } from "./coordination/CoordinationOverview";
import { CoordinationTaskDetail } from "./coordination/CoordinationTaskDetail";
import { CoordinationTaskList } from "./coordination/CoordinationTaskList";
import { CoordinationTaskToolbar } from "./coordination/CoordinationTaskToolbar";
import {
  overlapAttentionLabel,
  overlapKindLabel,
} from "../runtime/coordination/overlapPresentation";
import {
  DEFAULT_TASK_FILTERS,
  filterTasks,
  overlapsForTask,
  readinessForTask,
  sortTasksForList,
  type TaskListFilters,
  type TaskPresentationMode,
} from "../runtime/coordination/taskSelectors";
import "./developmentCoordination.css";

type CoordTab = "overview" | "tasks" | "branches" | "queue" | "overlaps";

const REPO_PREF_KEY = "runium:coordination:repo:v1";
const TASKS_VIEW_PREF_KEY = "runium:coordination:tasks-view:v1";
const FILTER_PREF_KEY = "runium:coordination:filters:v1";

function loadTasksView(): TaskPresentationMode {
  try {
    return localStorage.getItem(TASKS_VIEW_PREF_KEY) === "list" ? "list" : "board";
  } catch {
    return "board";
  }
}

function loadSavedFilters(): TaskListFilters {
  try {
    const raw = localStorage.getItem(FILTER_PREF_KEY);
    if (!raw) return DEFAULT_TASK_FILTERS;
    return { ...DEFAULT_TASK_FILTERS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_TASK_FILTERS;
  }
}

function loadSavedRepo(): string {
  try { return localStorage.getItem(REPO_PREF_KEY) || "jakerslam/Runium"; } catch { return "jakerslam/Runium"; }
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
  const [taskPresentation, setTaskPresentation] = useState<TaskPresentationMode>(loadTasksView);
  const [taskFilters, setTaskFilters] = useState<TaskListFilters>(loadSavedFilters);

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

  const tasksById = useMemo(() => {
    const map = new Map<string, DevelopmentTask>();
    for (const task of snapshot?.tasks ?? []) map.set(task.id, task);
    return map;
  }, [snapshot?.tasks]);

  const filteredTasks = useMemo(() => {
    if (!snapshot) return [];
    const context = { mergeCandidates: snapshot.mergeCandidates };
    const filtered = filterTasks(snapshot.tasks, taskFilters, context);
    return taskPresentation === "list" ? sortTasksForList(filtered) : filtered;
  }, [snapshot, taskFilters, taskPresentation]);

  function updateTaskFilters(next: TaskListFilters) {
    setTaskFilters(next);
    try { localStorage.setItem(FILTER_PREF_KEY, JSON.stringify(next)); } catch { /* optional */ }
  }

  function updateTaskPresentation(next: TaskPresentationMode) {
    setTaskPresentation(next);
    try { localStorage.setItem(TASKS_VIEW_PREF_KEY, next); } catch { /* optional */ }
  }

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

      <div className={`dc-summary-strip ${loading && snapshot ? "is-refreshing" : ""}`} role="region" aria-label="Coordination summary">
        <button type="button" className="dc-metric" onClick={() => setTab("tasks")}>
          <strong>{snapshot ? metrics.active : "—"}</strong><span>Active tasks</span>
        </button>
        <button type="button" className="dc-metric" onClick={() => setTab("queue")}>
          <strong>{snapshot ? metrics.readyToMerge : "—"}</strong><span>Ready to merge</span>
        </button>
        <button type="button" className="dc-metric" onClick={() => setTab("tasks")}>
          <strong>{snapshot ? metrics.blocked : "—"}</strong><span>Blocked</span>
        </button>
        <button type="button" className="dc-metric" onClick={() => setTab("overlaps")}>
          <strong>{snapshot ? metrics.overlaps : "—"}</strong><span>Overlap warnings</span>
        </button>
      </div>

      {!snapshot && loading && (
        <p className="dc-loading" role="status">
          <RefreshCw size={18} className="dc-spin" aria-hidden="true" /> Loading coordination data…
        </p>
      )}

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
          {tab === "overview" && snapshot && (
            <CoordinationOverview
              snapshot={snapshot}
              onOpenTasks={() => setTab("tasks")}
              onOpenQueue={() => setTab("queue")}
              onOpenOverlaps={() => setTab("overlaps")}
              onSelectTask={task => {
                setSelectedTask(task);
                setTab("tasks");
              }}
            />
          )}

          {tab === "tasks" && snapshot && (
            <>
              <CoordinationTaskToolbar
                presentation={taskPresentation}
                onPresentationChange={updateTaskPresentation}
                filters={taskFilters}
                onFiltersChange={updateTaskFilters}
              />
              {taskPresentation === "board" ? (
                <CoordinationBoard
                  tasks={filteredTasks}
                  tasksById={tasksById}
                  overlaps={snapshot.overlaps}
                  advanced={advanced}
                  selectedTaskId={selectedTask?.id}
                  onSelectTask={setSelectedTask}
                />
              ) : (
                <CoordinationTaskList
                  tasks={filteredTasks}
                  mergeCandidates={snapshot.mergeCandidates}
                  selectedTaskId={selectedTask?.id}
                  onSelectTask={setSelectedTask}
                />
              )}
            </>
          )}

          {(tab === "overview" || tab === "tasks") && !snapshot && !loading && (
            <p className="dc-empty">
              {mode === "github"
                ? "Enter a repository and choose Load to fetch open issues and pull requests."
                : "Switch to Local only and create a task to populate the board."}
            </p>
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
                            {(candidate.aheadBy !== undefined || candidate.behindBy !== undefined) && (
                              <span className="dc-queue-divergence">
                                {candidate.aheadBy !== undefined && ` · +${candidate.aheadBy}`}
                                {candidate.behindBy !== undefined && ` · −${candidate.behindBy} behind`}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="dc-queue-badges">
                          {candidate.draft && <span className="dc-pill dc-queue-draft">Draft</span>}
                          <span className={`dc-pill dc-readiness-${readiness.state}`}>
                            {readinessLabel(readiness.state)}
                          </span>
                        </div>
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
                        <span className="dc-pill">{overlapKindLabel(overlap.kind)}</span>
                        <span className="dc-pill dc-overlap-attention">
                          {overlapAttentionLabel(overlap, tasksById)}
                        </span>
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
          <CoordinationTaskDetail
            task={selectedTask}
            repository={snapshot?.repository}
            relatedTasksById={tasksById}
            overlaps={overlapsForTask(selectedTask.id, snapshot?.overlaps ?? [])}
            mergeReadiness={readinessForTask(selectedTask, snapshot?.mergeCandidates ?? [])}
            onClose={() => setSelectedTask(null)}
            onLocalStatusChange={(task, status) => void handleLocalStatusChange(task, status)}
          />
        )}
      </div>
    </section>
  );
}
