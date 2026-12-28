export type TaskStatus =
  | "backlog"
  | "ready"
  | "claimed"
  | "in_progress"
  | "review"
  | "ready_to_merge"
  | "merged"
  | "verified_in_production"
  | "blocked"
  | "cancelled"
  | "reopened"
  | "deferred";

export type TaskPriority = "urgent" | "high" | "medium" | "low";

export type ActorKind = "human" | "codex" | "claude" | "gemini" | "agent";

export type IdentityVerification = "verified_provider" | "local_session" | "self_reported";

export interface ActorReference {
  id: string;
  displayName: string;
  kind: ActorKind;
  sessionId?: string;
  verification: IdentityVerification;
}

export interface ScopeDeclaration {
  files: string[];
  directories: string[];
  domains: string[];
  excluded: string[];
}

export interface ObservedScope {
  files: string[];
  source: "local_worktree" | "branch_diff" | "pull_request" | "commit_history";
  observedAt: string;
  testFilesChanged?: string[];
  testFilesDeleted?: string[];
}

export interface TaskBlocker {
  id: string;
  kind: "ci" | "conflict" | "dependency" | "scope_overlap" | "branch_behind" | "review" | "deployment" | "other";
  summary: string;
  resolved?: boolean;
}

// A locator for an independently managed Runium issue. It grants no access.
export interface TaskFrictionReference {
  kind: "runium_friction";
  issueNumber: number;
  url: string;
}

export interface DevelopmentTask {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee?: ActorReference;
  intendedScope: ScopeDeclaration;
  observedScope?: ObservedScope;
  baseBranch?: string;
  baseCommit?: string;
  workingBranch?: string;
  pullRequestNumber?: number;
  pullRequestUrl?: string;
  dependencies: string[];
  acceptanceCriteria: string[];
  blockers: TaskBlocker[];
  frictionReferences?: TaskFrictionReference[];
  source: "github" | "local";
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface BranchStatus {
  name: string;
  baseBranch: string;
  headSha: string;
  aheadBy: number;
  behindBy: number;
  status: "current" | "behind" | "diverged" | "unknown";
  lastCheckedAt: string;
  cached?: boolean;
}

export type CheckConclusion = "success" | "failure" | "pending" | "cancelled" | "neutral" | "unknown";

export type MergeReadinessState = "ready" | "pending" | "blocked" | "unknown" | "requires_authorization";

export interface MergeReadinessCheck {
  label: string;
  status: "pass" | "warn" | "fail" | "pending" | "unknown";
  detail?: string;
}

export interface MergeCandidate {
  id: string;
  taskId?: string;
  pullRequestNumber: number;
  title: string;
  url: string;
  headBranch: string;
  headSha: string;
  baseBranch: string;
  mergeable: boolean | null;
  mergeableState?: string;
  checks: CheckConclusion;
  draft: boolean;
  behindBy?: number;
  aheadBy?: number;
  changedFiles?: string[];
  author?: ActorReference;
  updatedAt: string;
  blockers: TaskBlocker[];
}

export interface MergeReadinessResult {
  state: MergeReadinessState;
  checks: MergeReadinessCheck[];
  summary: string;
}

export interface DeploymentInfo {
  environment: "preview" | "production";
  commitSha?: string;
  mergedCommitSha?: string;
  status: "unknown" | "building" | "ready" | "error" | "verified";
  url?: string;
  checkedAt: string;
  note?: string;
}

export type OverlapKind = "exact_file" | "directory_prefix" | "shared_contract" | "hotspot";

export interface ScopeOverlap {
  id: string;
  kind: OverlapKind;
  path: string;
  taskIds: string[];
  taskTitles: string[];
  severity: "high" | "medium" | "low";
  explanation: string;
}

export interface CoordinationHotspot {
  path: string;
  commitsInWindow: number;
  reason: string;
}

/** Seeded from the last 100 commits on origin/main (2026-12-24). */
export const RUNIUM_HOTSPOTS: CoordinationHotspot[] = [
  { path: "e2e/project-lifecycle.spec.ts", commitsInWindow: 11, reason: "Shared lifecycle acceptance suite frequently touched across Home/Studio PRs." },
  { path: "docs/github-agent-integrations/assessment.md", commitsInWindow: 8, reason: "Frequently updated status/evidence document." },
  { path: "src/components/Utilities/CodeStudioWorkspace.tsx", commitsInWindow: 7, reason: "Core Studio orchestration component shared by editor, preview, and Vibe workflows." },
  { path: "src/components/ProjectLibrary.tsx", commitsInWindow: 7, reason: "Home navigation and project management shell." },
  { path: "scripts/verify-local-mcp.mjs", commitsInWindow: 5, reason: "Shared MCP verification harness." },
  { path: "experimental/native-runtime/server.mjs", commitsInWindow: 5, reason: "Companion runtime server." },
  { path: "src/components/Utilities/AiConnectionPanels.tsx", commitsInWindow: 4, reason: "Shared AI provider connection UI." },
  { path: ".github/workflows/project-home-replay.yml", commitsInWindow: 4, reason: "CI workflow configuration." },
];

export type ClaimGuarantee = "advisory" | "serialized_local" | "exclusive_backend";

export interface CoordinationSnapshot {
  mode: "github" | "local";
  repository?: string;
  authoritative: boolean;
  claimingGuarantee: ClaimGuarantee;
  fetchedAt: string;
  tasks: DevelopmentTask[];
  branches: BranchStatus[];
  mergeCandidates: MergeCandidate[];
  overlaps: ScopeOverlap[];
  deployments: DeploymentInfo[];
  notice?: string;
  error?: string;
}

export interface TaskInput {
  projectId: string;
  title: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  assignee?: ActorReference;
  intendedScope?: Partial<ScopeDeclaration>;
  workingBranch?: string;
  baseBranch?: string;
  dependencies?: string[];
  acceptanceCriteria?: string[];
}

export interface TaskUpdate {
  expectedRevision: number;
  title?: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  assignee?: ActorReference;
  intendedScope?: Partial<ScopeDeclaration>;
  workingBranch?: string;
  pullRequestNumber?: number;
  pullRequestUrl?: string;
  dependencies?: string[];
  acceptanceCriteria?: string[];
  blockers?: TaskBlocker[];
  frictionReferences?: TaskFrictionReference[];
}

export interface CoordinationProvider {
  readonly mode: "github" | "local";
  readonly authoritative: boolean;
  readonly claimingGuarantee: ClaimGuarantee;
  loadSnapshot(): Promise<CoordinationSnapshot>;
  createTask?(input: TaskInput): Promise<DevelopmentTask>;
  updateTask?(id: string, input: TaskUpdate): Promise<DevelopmentTask>;
}

export const EMPTY_SCOPE: ScopeDeclaration = {
  files: [],
  directories: [],
  domains: [],
  excluded: [],
};

export function normalizeRepoPath(raw: string): string {
  return raw.trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "").replace(/\/+$/, "");
}

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  backlog: "Backlog",
  ready: "Ready",
  claimed: "Claimed",
  in_progress: "In Progress",
  review: "Review",
  ready_to_merge: "Ready to Merge",
  merged: "Merged",
  verified_in_production: "Verified in Production",
  blocked: "Blocked",
  cancelled: "Cancelled",
  reopened: "Reopened",
  deferred: "Deferred",
};

export const ACTIVE_TASK_STATUSES: ReadonlySet<TaskStatus> = new Set<TaskStatus>([
  "ready",
  "claimed",
  "in_progress",
  "review",
  "ready_to_merge",
  "blocked",
  "reopened",
]);
