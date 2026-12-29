import { githubRepository } from "../codeStudioGitHub";
import {
  EMPTY_SCOPE,
  type ActorKind,
  type BranchStatus,
  type CheckConclusion,
  type CoordinationProvider,
  type CoordinationSnapshot,
  type DeploymentInfo,
  type DevelopmentTask,
  type MergeCandidate,
  type TaskBlocker,
  type TaskInput,
  type TaskPriority,
  type TaskStatus,
  type TaskUpdate,
} from "./model";
import { detectScopeOverlaps } from "./overlap";
import { loadRepositoryInsights, type GitHubClosedPull, type InsightRange } from "./insights";
import { validateFrictionReferences } from "./taskFrictionReferences";

const LOCAL_KEY = "runium:coordination:local:v1";

interface LocalStore {
  version: 1;
  revision: number;
  tasks: DevelopmentTask[];
}

function readLocalStore(): LocalStore {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return { version: 1, revision: 0, tasks: [] };
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    return {
      version: 1,
      revision: typeof parsed.revision === "number" ? parsed.revision : 0,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
  } catch {
    return { version: 1, revision: 0, tasks: [] };
  }
}

function writeLocalStore(next: LocalStore, expectedRevision: number): void {
  const current = readLocalStore();
  if (current.revision !== expectedRevision) {
    throw new Error("Coordination state changed in another tab. Refresh and try again.");
  }
  localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...next, revision: current.revision + 1 }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event("runium-coordination-changed"));
}

function inferActorKind(login: string): ActorKind {
  // A provider username does not establish which coding agent performed work.
  if (/\[bot\]$/i.test(login)) return "agent";
  return "human";
}

function inferPriorityFromLabels(labels: string[]): TaskPriority {
  if (labels.some(l => /urgent|p0|critical/i.test(l))) return "urgent";
  if (labels.some(l => /high|p1/i.test(l))) return "high";
  if (labels.some(l => /low|p3/i.test(l))) return "low";
  return "medium";
}

function inferStatusFromLabels(labels: string[], state: string): TaskStatus {
  if (state === "closed") return "merged";
  if (labels.some(l => /blocked/i.test(l))) return "blocked";
  if (labels.some(l => /ready.to.merge/i.test(l))) return "ready_to_merge";
  if (labels.some(l => /review/i.test(l))) return "review";
  if (labels.some(l => /in.progress|doing/i.test(l))) return "in_progress";
  if (labels.some(l => /claimed/i.test(l))) return "claimed";
  if (labels.some(l => /ready/i.test(l))) return "ready";
  return "backlog";
}

/** Browser-local coordination provider for projects without a GitHub connection. */
export class LocalCoordinationProvider implements CoordinationProvider {
  readonly mode = "local" as const;
  readonly authoritative = false;
  readonly claimingGuarantee = "serialized_local" as const;

  constructor(private readonly projectId = "default") {}

  async loadSnapshot(): Promise<CoordinationSnapshot> {
    const store = readLocalStore();
    const tasks = store.tasks.filter(t => t.projectId === this.projectId || this.projectId === "*");
    return {
      mode: "local",
      authoritative: false,
      claimingGuarantee: "serialized_local",
      fetchedAt: new Date().toISOString(),
      tasks,
      branches: [],
      mergeCandidates: [],
      overlaps: detectScopeOverlaps(tasks),
      deployments: [],
      notice: "Local-only mode: tasks are stored in this browser and are not shared across independent agents or devices.",
    };
  }

  /** Preserve IDs when migrating existing local task references. */
  async restoreLocalTask(task: DevelopmentTask): Promise<void> {
    if (task.source !== "local" || (this.projectId !== "*" && task.projectId !== this.projectId)) throw new Error("Invalid local task.");
    const store = readLocalStore();
    if (store.tasks.some(item => item.id === task.id)) return;
    writeLocalStore({ ...store, tasks: [task, ...store.tasks] }, store.revision);
  }

  async deleteLocalTask(id: string, expectedRevision: number): Promise<void> {
    const store = readLocalStore();
    const task = store.tasks.find(item => item.id === id && (this.projectId === "*" || item.projectId === this.projectId));
    if (!task || task.source !== "local") throw new Error("Local task not found.");
    if (task.revision !== expectedRevision) throw new Error("Task was updated in another tab. Refresh before deleting.");
    writeLocalStore({ ...store, tasks: store.tasks.filter(item => item.id !== id) }, store.revision);
  }

  async createTask(input: TaskInput): Promise<DevelopmentTask> {
    const store = readLocalStore();
    const now = new Date().toISOString();
    const task: DevelopmentTask = {
      id: `local-${crypto.randomUUID().slice(0, 8)}`,
      projectId: input.projectId,
      title: input.title.trim(),
      description: (input.description ?? "").trim(),
      status: input.status ?? "backlog",
      priority: input.priority ?? "medium",
      assignee: input.assignee,
      intendedScope: {
        files: input.intendedScope?.files ?? [],
        directories: input.intendedScope?.directories ?? [],
        domains: input.intendedScope?.domains ?? [],
        excluded: input.intendedScope?.excluded ?? [],
      },
      workingBranch: input.workingBranch,
      baseBranch: input.baseBranch ?? "main",
      dependencies: input.dependencies ?? [],
      acceptanceCriteria: input.acceptanceCriteria ?? [],
      blockers: [],
      source: "local",
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    writeLocalStore({ version: 1, revision: store.revision, tasks: [task, ...store.tasks] }, store.revision);
    return task;
  }

  async updateTask(id: string, input: TaskUpdate): Promise<DevelopmentTask> {
    const store = readLocalStore();
    const index = store.tasks.findIndex(t => t.id === id && (this.projectId === "*" || t.projectId === this.projectId));
    if (index === -1) throw new Error("Task not found.");
    const existing = store.tasks[index]!;
    if (existing.revision !== input.expectedRevision) {
      throw new Error("Task was updated in another tab. Refresh before saving.");
    }
    const updated: DevelopmentTask = {
      ...existing,
      title: input.title !== undefined ? input.title.trim() : existing.title,
      description: input.description !== undefined ? input.description : existing.description,
      priority: input.priority ?? existing.priority,
      status: input.status ?? existing.status,
      assignee: "assignee" in input ? input.assignee : existing.assignee,
      frictionReferences: input.frictionReferences === undefined ? existing.frictionReferences : validateFrictionReferences(input.frictionReferences),
      intendedScope: input.intendedScope
        ? {
            files: input.intendedScope.files ?? existing.intendedScope.files,
            directories: input.intendedScope.directories ?? existing.intendedScope.directories,
            domains: input.intendedScope.domains ?? existing.intendedScope.domains,
            excluded: input.intendedScope.excluded ?? existing.intendedScope.excluded,
          }
        : existing.intendedScope,
      workingBranch: "workingBranch" in input ? input.workingBranch : existing.workingBranch,
      pullRequestNumber: input.pullRequestNumber !== undefined ? input.pullRequestNumber : existing.pullRequestNumber,
      pullRequestUrl: input.pullRequestUrl !== undefined ? input.pullRequestUrl : existing.pullRequestUrl,
      dependencies: input.dependencies ?? existing.dependencies,
      acceptanceCriteria: input.acceptanceCriteria ?? existing.acceptanceCriteria,
      blockers: input.blockers ?? existing.blockers,
      revision: existing.revision + 1,
      updatedAt: new Date().toISOString(),
    };
    const nextTasks = [...store.tasks];
    nextTasks[index] = updated;
    writeLocalStore({ version: 1, revision: store.revision, tasks: nextTasks }, store.revision);
    return updated;
  }
}

interface GitHubPrSummary {
  number: number;
  title: string;
  body: string | null;
  state: string;
  draft?: boolean;
  html_url: string;
  updated_at: string;
  created_at: string;
  user?: { login: string } | null;
  labels?: { name: string }[];
  head: { ref: string; sha: string };
  base: { ref: string; sha: string };
}

interface GitHubIssueSummary {
  number: number;
  title: string;
  body: string | null;
  state: string;
  html_url: string;
  created_at: string;
  updated_at: string;
  pull_request?: unknown;
  assignee?: { login: string } | null;
  labels?: { name: string }[];
}

interface GitHubPrDetail extends GitHubPrSummary {
  mergeable: boolean | null;
  mergeable_state?: string;
}

interface GitHubCheckRuns {
  check_runs?: { status: string; conclusion: string | null }[];
}

interface GitHubCompare {
  ahead_by: number;
  behind_by: number;
  status: string;
}

interface GitHubDeployment {
  id: number;
  sha: string;
  environment: string;
  created_at: string;
}

interface GitHubDeploymentStatus {
  state: string;
  environment_url?: string;
  target_url?: string;
  description?: string;
  updated_at: string;
}

function mapDeploymentStatus(state?: string): DeploymentInfo["status"] {
  if (!state) return "unknown";
  if (state === "success") return "ready";
  if (state === "pending" || state === "in_progress" || state === "queued") return "building";
  if (state === "failure" || state === "error") return "error";
  return "unknown";
}

const TEST_FILE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/i;

function summarizeChecks(payload: GitHubCheckRuns | null): CheckConclusion {
  const runs = payload?.check_runs;
  if (!runs || runs.length === 0) return "unknown";
  if (runs.some(r => r.status !== "completed")) return "pending";
  if (runs.some(r => r.conclusion === "failure" || r.conclusion === "timed_out")) return "failure";
  if (runs.some(r => r.conclusion === "cancelled")) return "cancelled";
  if (runs.every(r => r.conclusion === "success" || r.conclusion === "neutral" || r.conclusion === "skipped")) return "success";
  return "unknown";
}

/**
 * Read-only GitHub-backed coordination provider.
 * Uses api.github.com directly with an optional in-memory token (never persisted).
 */
export class GitHubCoordinationProvider implements CoordinationProvider {
  readonly mode = "github" as const;
  readonly authoritative = true;
  readonly claimingGuarantee = "advisory" as const;

  readonly repository: string;

  constructor(
    repositoryInput: string,
    private readonly token = "",
    private readonly signal?: AbortSignal,
  ) {
    this.repository = githubRepository(repositoryInput);
  }

  private async get<T>(path: string): Promise<T> {
    const response = await fetch("https://api.github.com" + path, {
      method: "GET",
      redirect: "error",
      credentials: "omit",
      signal: this.signal ? AbortSignal.any([this.signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(this.token ? { Authorization: "Bearer " + this.token } : {}),
      },
    });
    if (!response.ok) {
      if (response.status === 401) throw new Error("GitHub credentials expired or rejected. Check your token.");
      if (response.status === 403 || response.status === 429) {
        throw new Error(
          response.headers.get("x-ratelimit-remaining") === "0" || response.status === 429
            ? "GitHub API rate limit reached. Provide an optional read-only token or retry later."
            : "GitHub denied access to this repository.",
        );
      }
      if (response.status === 404) throw new Error("Repository not found or requires authentication.");
      throw new Error(`GitHub request failed (HTTP ${response.status}).`);
    }
    return await response.json() as T;
  }

  async loadInsights(range: InsightRange) {
    const prefix = "/repos/" + this.repository;
    return loadRepositoryInsights(this.repository, range, page =>
      this.get<GitHubClosedPull[]>(`${prefix}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=${page}`));
  }

  async loadSnapshot(): Promise<CoordinationSnapshot> {
    const prefix = "/repos/" + this.repository;
    const fetchedAt = new Date().toISOString();
    const [prs, issues, repoInfo, rawDeployments] = await Promise.all([
      this.get<GitHubPrSummary[]>(`${prefix}/pulls?state=open&per_page=20&sort=updated`),
      this.get<GitHubIssueSummary[]>(`${prefix}/issues?state=open&per_page=25&sort=updated`),
      this.get<{ default_branch: string }>(`${prefix}`),
      this.get<GitHubDeployment[]>(`${prefix}/deployments?per_page=10`).catch(() => [] as GitHubDeployment[]),
    ]);
    const defaultBranch = repoInfo.default_branch || "main";

    const realIssues = issues.filter(item => !item.pull_request);
    const tasks: DevelopmentTask[] = [];
    const mergeCandidates: MergeCandidate[] = [];
    const branches: BranchStatus[] = [];

    for (const issue of realIssues) {
      const labelNames = (issue.labels ?? []).map(l => l.name);
      tasks.push({
        id: `gh-issue-${issue.number}`,
        projectId: this.repository,
        title: `#${issue.number} ${issue.title}`,
        description: (issue.body ?? "").slice(0, 1000),
        status: inferStatusFromLabels(labelNames, issue.state),
        priority: inferPriorityFromLabels(labelNames),
        assignee: issue.assignee
          ? {
              id: issue.assignee.login,
              displayName: issue.assignee.login,
              kind: inferActorKind(issue.assignee.login),
              verification: "verified_provider",
            }
          : undefined,
        intendedScope: { ...EMPTY_SCOPE },
        dependencies: [],
        acceptanceCriteria: [],
        blockers: [],
        source: "github",
        revision: 1,
        createdAt: issue.created_at,
        updatedAt: issue.updated_at,
      });
    }

    // Fetch detail, check runs, compare (ahead/behind), and changed files for up to 10 most-recently-updated open PRs.
    const detailedPrs = await Promise.all(
      prs.slice(0, 10).map(async pr => {
        const compareRef = `${encodeURIComponent(pr.base.ref)}...${encodeURIComponent(pr.head.ref)}`;
        const [detail, checks, files, compare] = await Promise.all([
          this.get<GitHubPrDetail>(`${prefix}/pulls/${pr.number}`).catch(() => null),
          this.get<GitHubCheckRuns>(`${prefix}/commits/${pr.head.sha}/check-runs?per_page=30`).catch(() => null),
          this.get<{ filename: string; status?: string }[]>(`${prefix}/pulls/${pr.number}/files?per_page=50`).catch(() => []),
          this.get<GitHubCompare>(`${prefix}/compare/${compareRef}`).catch(() => null),
        ]);
        return { pr, detail, checks, files, compare };
      }),
    );

    for (const { pr, detail, checks, files, compare } of detailedPrs) {
      const changedFiles = files.map(f => f.filename);
      const testFilesChanged = files.filter(f => TEST_FILE_PATTERN.test(f.filename)).map(f => f.filename);
      const testFilesDeleted = files.filter(f => f.status === "removed" && TEST_FILE_PATTERN.test(f.filename)).map(f => f.filename);
      const checkSummary = summarizeChecks(checks);
      const aheadBy = compare?.ahead_by ?? 0;
      const behindBy = compare?.behind_by ?? 0;
      const blockers: TaskBlocker[] = [];
      if (detail?.mergeable === false) {
        blockers.push({ id: `conflict-${pr.number}`, kind: "conflict", summary: `Merge conflict with ${pr.base.ref}` });
      }
      if (checkSummary === "failure" || checkSummary === "cancelled") {
        blockers.push({ id: `ci-${pr.number}`, kind: "ci", summary: "One or more CI check runs failed" });
      }
      if (testFilesDeleted.length > 0) {
        blockers.push({
          id: `tests-removed-${pr.number}`,
          kind: "other",
          summary: `Removed ${testFilesDeleted.length} test file${testFilesDeleted.length === 1 ? "" : "s"} — verify coverage was preserved`,
        });
      }
      if (behindBy > 0) {
        blockers.push({
          id: `behind-${pr.number}`,
          kind: "branch_behind",
          summary: `Branch is ${behindBy} commit${behindBy === 1 ? "" : "s"} behind ${pr.base.ref}`,
        });
      }

      const taskStatus: TaskStatus = blockers.length > 0
        ? "blocked"
        : pr.draft
          ? "in_progress"
          : checkSummary === "success" && detail?.mergeable === true
            ? "ready_to_merge"
            : "review";

      tasks.push({
        id: `gh-pr-${pr.number}`,
        projectId: this.repository,
        title: `PR #${pr.number} ${pr.title}`,
        description: (pr.body ?? "").slice(0, 1000),
        status: taskStatus,
        priority: blockers.length > 0 ? "high" : "medium",
        assignee: pr.user
          ? {
              id: pr.user.login,
              displayName: pr.user.login,
              kind: inferActorKind(pr.user.login),
              verification: "verified_provider",
            }
          : undefined,
        intendedScope: { files: [], directories: [], domains: [], excluded: [] },
        observedScope: {
          files: changedFiles,
          source: "pull_request",
          observedAt: fetchedAt,
          testFilesChanged,
          testFilesDeleted,
        },
        baseBranch: pr.base.ref,
        baseCommit: pr.base.sha,
        workingBranch: pr.head.ref,
        pullRequestNumber: pr.number,
        pullRequestUrl: pr.html_url,
        dependencies: [],
        acceptanceCriteria: [],
        blockers,
        source: "github",
        revision: 1,
        createdAt: pr.created_at,
        updatedAt: pr.updated_at,
      });

      mergeCandidates.push({
        id: `mc-${pr.number}`,
        taskId: `gh-pr-${pr.number}`,
        pullRequestNumber: pr.number,
        title: pr.title,
        url: pr.html_url,
        headBranch: pr.head.ref,
        headSha: pr.head.sha,
        baseBranch: pr.base.ref,
        mergeable: detail ? detail.mergeable : null,
        mergeableState: detail?.mergeable_state,
        checks: checkSummary,
        draft: Boolean(pr.draft),
        aheadBy: compare ? aheadBy : undefined,
        behindBy: compare ? behindBy : undefined,
        changedFiles,
        author: pr.user
          ? {
              id: pr.user.login,
              displayName: pr.user.login,
              kind: inferActorKind(pr.user.login),
              verification: "verified_provider",
            }
          : undefined,
        updatedAt: pr.updated_at,
        blockers,
      });

      const branchStatus: BranchStatus["status"] = detail?.mergeable === false
        ? "diverged"
        : compare
          ? behindBy === 0
            ? "current"
            : aheadBy > 0
              ? "diverged"
              : "behind"
          : "unknown";

      branches.push({
        name: pr.head.ref,
        baseBranch: pr.base.ref || defaultBranch,
        headSha: pr.head.sha,
        aheadBy,
        behindBy,
        status: branchStatus,
        lastCheckedAt: fetchedAt,
      });
    }

    const deployments: DeploymentInfo[] = await Promise.all(
      rawDeployments.slice(0, 5).map(async dep => {
        const statuses = await this.get<GitHubDeploymentStatus[]>(`${prefix}/deployments/${dep.id}/statuses?per_page=1`).catch(() => []);
        const latest = statuses[0];
        const env: DeploymentInfo["environment"] = /prod/i.test(dep.environment) ? "production" : "preview";
        return {
          environment: env,
          commitSha: dep.sha,
          status: mapDeploymentStatus(latest?.state),
          url: latest?.environment_url || latest?.target_url,
          checkedAt: latest?.updated_at || dep.created_at,
          note: latest?.description || `GitHub environment: ${dep.environment}. Smoke-test before marking verified.`,
        };
      }),
    );

    return {
      mode: "github",
      repository: this.repository,
      authoritative: true,
      claimingGuarantee: "advisory",
      fetchedAt,
      tasks,
      branches,
      mergeCandidates,
      overlaps: detectScopeOverlaps(tasks),
      deployments,
      notice: "Read-only GitHub view. Task claiming via GitHub labels is advisory — Runium does not enforce distributed atomic locks.",
    };
  }
}
