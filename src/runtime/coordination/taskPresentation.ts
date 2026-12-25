import type { DevelopmentTask, TaskBlocker } from "./model";

const CONVENTIONAL_PREFIX =
  /^(feat|fix|perf|refactor|test|docs|style|ci|build|chore|revert)(\([^)]+\))?(!)?:\s*/i;

export interface TaskPresentation {
  identifier: string | null;
  commitPrefix: string | null;
  title: string;
  accessibleLabel: string;
}

export const BLOCKER_KIND_SHORT: Record<TaskBlocker["kind"], string> = {
  ci: "Failed CI",
  conflict: "Merge conflict",
  dependency: "Dependency blocker",
  scope_overlap: "Scope overlap",
  branch_behind: "Branch behind base",
  review: "Review required",
  deployment: "Deployment",
  other: "Blocked",
};

function splitConventional(raw: string): { commitPrefix: string | null; title: string } {
  const match = raw.match(CONVENTIONAL_PREFIX);
  if (!match) return { commitPrefix: null, title: raw.trim() };
  const commitPrefix = match[0].replace(/:\s*$/, "");
  return { commitPrefix, title: raw.slice(match[0].length).trim() || raw.trim() };
}

export function formatTaskPresentation(task: DevelopmentTask): TaskPresentation {
  let raw = task.title.trim();
  let identifier: string | null = null;

  const leadingIssue = raw.match(/^#(\d+)\s+(.+)$/);
  if (leadingIssue) {
    identifier = `#${leadingIssue[1]}`;
    raw = leadingIssue[2]!;
  } else if (task.pullRequestNumber) {
    identifier = `PR #${task.pullRequestNumber}`;
  }

  const { commitPrefix, title } = splitConventional(raw);
  const accessibleLabel = [identifier, commitPrefix, title].filter(Boolean).join(" — ");

  return { identifier, commitPrefix, title, accessibleLabel };
}

export function primaryUnresolvedBlocker(task: DevelopmentTask): TaskBlocker | undefined {
  const open = task.blockers.filter(b => !b.resolved);
  if (!open.length) return undefined;
  const priority: TaskBlocker["kind"][] = [
    "conflict",
    "ci",
    "dependency",
    "review",
    "branch_behind",
    "scope_overlap",
    "deployment",
    "other",
  ];
  for (const kind of priority) {
    const hit = open.find(b => b.kind === kind);
    if (hit) return hit;
  }
  return open[0];
}

export function blockerSummary(blocker: TaskBlocker): string {
  const short = BLOCKER_KIND_SHORT[blocker.kind];
  const detail = blocker.summary.trim();
  if (!detail || detail.toLowerCase() === short.toLowerCase()) return short;
  if (detail.length <= 72) return detail;
  return `${short}: ${detail.slice(0, 69)}…`;
}