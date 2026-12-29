import { HomePageHeader } from "./HomePageHeader";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  GitBranch,
  Plus,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  type CoordinationSnapshot,
  type DevelopmentTask,
  type TaskPriority,
  type TaskStatus,
} from "../runtime/coordination/model";
import { evaluateMergeReadiness } from "../runtime/coordination/overlap";
import { GitHubCoordinationProvider, LocalCoordinationProvider } from "../runtime/coordination/providers";
import { buildGitHubHandoff, githubRepositoryKey, queueGitHubHandoff } from "../runtime/coordination/githubHandoff";
import { clearSearchPulls, publishSearchPulls, readSearchPulls, type SearchPull } from "../runtime/coordination/searchPullCache";
import { CoordinationBoard } from "./coordination/CoordinationBoard";
import { CoordinationBoardSkeleton } from "./coordination/CoordinationBoardSkeleton";
import { CoordinationBranchesPanel } from "./coordination/CoordinationBranchesPanel";
import { CoordinationOverlapsPanel } from "./coordination/CoordinationOverlapsPanel";
import { CoordinationInsights } from "./coordination/CoordinationInsights";
import { CoordinationOverview } from "./coordination/CoordinationOverview";
import { CoordinationTaskDetail } from "./coordination/CoordinationTaskDetail";
import { CoordinationTaskList } from "./coordination/CoordinationTaskList";
import { CoordinationTaskToolbar } from "./coordination/CoordinationTaskToolbar";
import { CoordinationMergeQueue } from "./coordination/CoordinationMergeQueue";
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

type CoordTab = "overview" | "tasks" | "branches" | "queue" | "overlaps" | "insights";

const REPO_PREF_KEY = "runium:coordination:repo:v1";
const TASKS_VIEW_PREF_KEY = "runium:coordination:tasks-view:v1";
const FILTER_PREF_KEY = "runium:coordination:filters:v1";

function loadTasksView(): TaskPresentationMode {
  try {
    const saved = localStorage.getItem(TASKS_VIEW_PREF_KEY);
    if (saved === "list" || saved === "board") return saved;
    return window.matchMedia("(max-width: 760px)").matches ? "list" : "board";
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
  try { return localStorage.getItem(REPO_PREF_KEY) || ""; } catch { return "jakerslam/Runium"; }
}

export function DevelopmentCoordination({ projects = [] }: { projects?: { id: string; name: string; repository?: string }[] }) {
  const [tab, setTab] = useState<CoordTab>("tasks");
  const [mode, setMode] = useState<"github" | "local">("local");
  const [advanced, setAdvanced] = useState(false);
  const [repoInput, setRepoInput] = useState(loadSavedRepo);
  const [token, setToken] = useState("");
  const [localProject, setLocalProject] = useState("*");
  const [taskProject, setTaskProject] = useState("default");
  const [snapshot, setSnapshot] = useState<CoordinationSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedTask, setSelectedTask] = useState<DevelopmentTask | null>(null);
  const [searchPull, setSearchPull] = useState<SearchPull | null>(null);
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
        publishSearchPulls(provider.repository, next.mergeCandidates);
      } else {
        const provider = new LocalCoordinationProvider(localProject);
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
    ++refreshGeneration.current;
    setLoading(false);
    setSnapshot(null);
    setSelectedTask(null);
    setError("");
    if (mode === "local") void refresh("local");
    // GitHub loads only after an explicit request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, localProject]);

  useEffect(() => {
    const selectFromSearch = () => {
      const match = /^#\/home\/development\/task\/([^/]+)$/.exec(location.hash);
      if (!match || !snapshot) return;
      let id: string;
      try { id = decodeURIComponent(match[1]!); } catch { return; }
      const task = snapshot.tasks.find(item => item.id === id);
      if (task) { setTab("tasks"); setSelectedTask(task); }
    };
    selectFromSearch();
    window.addEventListener("hashchange", selectFromSearch);
    return () => window.removeEventListener("hashchange", selectFromSearch);
  }, [snapshot]);

  useEffect(() => {
    const selectPull = () => {
      const match = /^#\/home\/development\/pr\/([^/]+)\/(\d+)$/.exec(location.hash);
      if (!match) { setSearchPull(null); return; }
      let repository: string | null;
      try { repository = githubRepositoryKey(decodeURIComponent(match[1]!)); } catch { return; }
      const pull = readSearchPulls().find(item => item.projectId === repository && item.number === Number(match[2]));
      setSearchPull(pull ?? null);
      if (pull) { setRepoInput(pull.projectId); setMode("github"); setTab("queue"); }
    };
    selectPull();
    window.addEventListener("hashchange", selectPull);
    return () => window.removeEventListener("hashchange", selectPull);
  }, []);

  const repositoryKey = snapshot?.repository ? githubRepositoryKey(snapshot.repository) : null;
  const linkedProjects = repositoryKey
    ? projects.filter(project => project.repository && githubRepositoryKey(project.repository) === repositoryKey)
    : [];
  function openPullRequestInVibe(number: number, projectId: string) {
    const candidate = snapshot?.mergeCandidates.find(item => item.pullRequestNumber === number);
    if (!candidate || !snapshot?.repository || !linkedProjects.some(project => project.id === projectId)) return;
    const draft = buildGitHubHandoff(snapshot.repository, candidate);
    if (!draft) return;
    queueGitHubHandoff(projectId, draft);
    location.hash = "/studio/" + encodeURIComponent(projectId);
  }

  async function handleCreateLocalTask(event: React.FormEvent) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    setError("");
    try {
      const provider = new LocalCoordinationProvider("*");
      const files = newScopeFiles.split(",").map(s => s.trim()).filter(Boolean);
      const assigneeName = newAssignee.trim();
      await provider.createTask({
        projectId: taskProject,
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
      if (localProject !== "*" && localProject !== taskProject) {
        setLocalProject(taskProject);
      } else {
        await refresh("local", repoInput);
      }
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

  function openTasksWith(patch: Partial<TaskListFilters>) {
    updateTaskFilters({ ...DEFAULT_TASK_FILTERS, ...patch });
    setTaskPresentation("list");
    setTab("tasks");
  }

  return (
    <section className="dc-root" aria-label="Development Coordination">
      <header className="dc-header">
        <div>
          <HomePageHeader page="development" />
          {snapshot && mode === "github" && (
            <p
              className={`dc-freshness ${loading ? "is-refreshing" : ""} ${
                Date.now() - new Date(snapshot.fetchedAt).getTime() > 5 * 60 * 1000 ? "is-stale" : ""
              }`}
              aria-live="polite"
            >
              {loading ? "Refreshing snapshot…" : `Snapshot ${new Date(snapshot.fetchedAt).toLocaleString()}`}
              {snapshot.repository ? ` · ${snapshot.repository}` : ""}
            </p>
          )}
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
              onClick={() => { clearSearchPulls(); setSearchPull(null); setMode("local"); setSelectedTask(null); }}
            >
              Local only
            </button>
          </div>
          <label className="dc-toggle">
            <input type="checkbox" checked={advanced} onChange={e => setAdvanced(e.target.checked)} />
            <span>Advanced</span>
          </label>
          {mode === "local" && (
            <button type="button" className="dc-btn dc-btn-primary" onClick={() => { setTaskProject(localProject === "*" ? "default" : localProject); setCreating(true); }}>
              <Plus size={14} aria-hidden="true" /> New task
            </button>
          )}
          <button type="button" className="dc-btn" disabled={loading} onClick={() => void refresh()}>
            <RefreshCw size={14} className={loading ? "dc-spin" : ""} aria-hidden="true" /> Refresh
          </button>
        </div>
      </header>

      {mode === "local" && <div className="dc-connect-bar">
        <label className="dc-field"><span>Project scope</span>
          <select value={localProject} onChange={e => setLocalProject(e.target.value)} aria-label="Local project scope">
            <option value="*">All local projects</option><option value="default">Workspace tasks</option>
            {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>

      </div>}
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
              onChange={e => { setRepoInput(e.target.value); setSearchPull(null); clearSearchPulls(); }}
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
          <button type="submit" className="dc-btn dc-btn-primary" disabled={loading || !repoInput.trim()}>{loading ? "Loading…" : "Load"}</button>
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
            ["insights", "Insights"],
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

      {tab === "overview" && <div className={`dc-summary-strip ${loading && snapshot ? "is-refreshing" : ""}`} role="region" aria-label="Coordination summary">
        <button type="button" className="dc-metric" onClick={() => openTasksWith({ lifecycle: "active" })}>
          <strong>{snapshot ? metrics.active : "—"}</strong><span>Active tasks</span>
        </button>
        <button type="button" className="dc-metric" onClick={() => setTab("queue")}>
          <strong>{snapshot?.repository ? metrics.readyToMerge : "—"}</strong><span>Ready to merge</span>
        </button>
        <button
          type="button"
          className="dc-metric"
          onClick={() => openTasksWith({ lifecycle: "blocked_attention", column: "blocked" })}
        >
          <strong>{snapshot ? metrics.blocked : "—"}</strong><span>Blocked</span>
        </button>
        <button type="button" className="dc-metric" onClick={() => setTab("overlaps")}>
          <strong>{snapshot ? metrics.overlaps : "—"}</strong><span>Overlap warnings</span>
        </button>
      </div>}

      {!snapshot && mode === "github" && !loading && !error && <p className="dc-empty">Enter a GitHub repository and select Load to inspect its work.</p>}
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
            <label className="dc-field"><span>Project</span>
              <select value={taskProject} onChange={e => setTaskProject(e.target.value)}>
                <option value="default">Workspace tasks</option>
                {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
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
          {tab === "insights" && <CoordinationInsights repository={mode === "github" ? snapshot?.repository : undefined} token={token} />}
          {tab === "overview" && snapshot && (
            <CoordinationOverview
              snapshot={snapshot}
              onOpenTasks={() => setTab("tasks")}
              onOpenBlockedTasks={() => openTasksWith({ lifecycle: "blocked_attention" })}
              onOpenQueue={() => setTab("queue")}
              onOpenOverlaps={() => setTab("overlaps")}
              onSelectTask={task => {
                setSelectedTask(task);
                setTab("tasks");
              }}
            />
          )}

          {tab === "tasks" && loading && !snapshot && <CoordinationBoardSkeleton />}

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
                  allowLocalDragDrop={mode === "local"}
                  onMoveTask={(task, status) => void handleLocalStatusChange(task, status)}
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

          {tab === "branches" && snapshot && (
            <div className="dc-list-panel">
              <h2>Active branches</h2>
              <CoordinationBranchesPanel branches={snapshot.branches} />
            </div>
          )}

          {tab === "queue" && (
            <div className="dc-list-panel">
              <h2>Merge Queue (read-only view)</h2>
              <p className="dc-muted">
                Readiness is derived from live GitHub mergeability and check-run status. Merging requires repository authorization.
              </p>
              {searchPull && <p role="status">
                Search result from the last loaded snapshot: <a href={`https://github.com/${searchPull.projectId}/pull/${searchPull.number}`} target="_blank" rel="noreferrer">
                  #{searchPull.number} {searchPull.title}
                </a>. Load the repository to refresh its status.
              </p>}
              {mode === "github" && !snapshot ? <p className="dc-empty">Load a repository to inspect its merge queue.</p> : <CoordinationMergeQueue
                linkedProjects={linkedProjects}
                onOpenInVibe={openPullRequestInVibe}
                candidates={snapshot?.mergeCandidates ?? []}
                advanced={advanced}
              />}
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

          {tab === "overlaps" && snapshot && (
            <div className="dc-list-panel">
              <h2>Detected Scope Overlaps</h2>
              <CoordinationOverlapsPanel snapshot={snapshot} tasksById={tasksById} />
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
            onLocalTaskUpdated={task => { setSelectedTask(task); void refresh("local"); }}
          />
        )}
      </div>
    </section>
  );
}
