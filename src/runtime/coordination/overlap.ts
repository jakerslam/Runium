import {
  ACTIVE_TASK_STATUSES,
  RUNIUM_HOTSPOTS,
  normalizeRepoPath,
  type CoordinationHotspot,
  type DevelopmentTask,
  type MergeCandidate,
  type MergeReadinessCheck,
  type MergeReadinessResult,
  type ObservedScope,
  type ScopeDeclaration,
  type ScopeOverlap,
} from "./model";

function isContractFile(path: string): boolean {
  return /(?:contract|types|schema|registry|package\.json|vercel\.json|tsconfig\.json|\.github\/workflows\/)/i.test(path);
}

function effectivePaths(task: DevelopmentTask): string[] {
  const set = new Set<string>();
  for (const file of task.intendedScope.files) {
    const clean = normalizeRepoPath(file);
    if (clean) set.add(clean);
  }
  for (const file of task.observedScope?.files ?? []) {
    const clean = normalizeRepoPath(file);
    if (clean) set.add(clean);
  }
  return [...set];
}

function effectiveDirectories(task: DevelopmentTask): string[] {
  const set = new Set<string>();
  for (const dir of task.intendedScope.directories) {
    const clean = normalizeRepoPath(dir);
    if (clean) set.add(clean);
  }
  return [...set];
}

/** Detects exact file, directory prefix, shared contract, and hotspot overlaps across active tasks. */
export function detectScopeOverlaps(
  tasks: DevelopmentTask[],
  hotspots: CoordinationHotspot[] = RUNIUM_HOTSPOTS,
): ScopeOverlap[] {
  const active = tasks.filter(task => ACTIVE_TASK_STATUSES.has(task.status));
  const overlaps: ScopeOverlap[] = [];
  const seenKeys = new Set<string>();
  const hotspotMap = new Map(hotspots.map(h => [normalizeRepoPath(h.path), h]));

  const push = (overlap: Omit<ScopeOverlap, "id">) => {
    const key = `${overlap.kind}:${overlap.path}:${[...overlap.taskIds].sort().join(",")}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    overlaps.push({ id: key, ...overlap });
  };

  for (let i = 0; i < active.length; i++) {
    const a = active[i]!;
    const aFiles = effectivePaths(a);
    const aDirs = effectiveDirectories(a);

    for (const file of aFiles) {
      const hotspot = hotspotMap.get(file);
      if (hotspot) {
        push({
          kind: "hotspot",
          path: file,
          taskIds: [a.id],
          taskTitles: [a.title],
          severity: "low",
          explanation: `Frequent merge hotspot (${hotspot.commitsInWindow} recent commits): ${hotspot.reason}`,
        });
      }
    }

    for (let j = i + 1; j < active.length; j++) {
      const b = active[j]!;
      const bFiles = effectivePaths(b);
      const bDirs = effectiveDirectories(b);
      const bFileSet = new Set(bFiles);

      for (const file of aFiles) {
        if (bFileSet.has(file)) {
          const contract = isContractFile(file);
          push({
            kind: contract ? "shared_contract" : "exact_file",
            path: file,
            taskIds: [a.id, b.id],
            taskTitles: [a.title, b.title],
            severity: contract ? "high" : "medium",
            explanation: contract
              ? `Shared contract/config file declared or modified by both tasks. Coordinate before editing.`
              : `Same file is in both active tasks' scope. Overlap is a coordination warning, not automatically a merge conflict.`,
          });
        }
      }

      for (const dirA of aDirs) {
        for (const fileB of bFiles) {
          if (fileB === dirA || fileB.startsWith(dirA + "/")) {
            push({
              kind: "directory_prefix",
              path: dirA,
              taskIds: [a.id, b.id],
              taskTitles: [a.title, b.title],
              severity: "low",
              explanation: `"${a.title}" declares directory "${dirA}/" while "${b.title}" touches "${fileB}".`,
            });
          }
        }
      }

      for (const dirB of bDirs) {
        for (const fileA of aFiles) {
          if (fileA === dirB || fileA.startsWith(dirB + "/")) {
            push({
              kind: "directory_prefix",
              path: dirB,
              taskIds: [a.id, b.id],
              taskTitles: [a.title, b.title],
              severity: "low",
              explanation: `"${b.title}" declares directory "${dirB}/" while "${a.title}" touches "${fileA}".`,
            });
          }
        }
      }
    }
  }

  const severityOrder = { high: 0, medium: 1, low: 2 };
  return overlaps.sort((x, y) => severityOrder[x.severity] - severityOrder[y.severity] || x.path.localeCompare(y.path));
}

export interface ScopeComparison {
  unexpectedFiles: string[];
  deletedTestFiles: string[];
  matchesDeclared: boolean;
}

/** Compares an observed diff/PR file list against a task's declared scope. */
export function compareDeclaredVsObservedScope(
  declared: ScopeDeclaration,
  observed?: ObservedScope,
): ScopeComparison {
  if (!observed) return { unexpectedFiles: [], deletedTestFiles: [], matchesDeclared: true };
  const declaredFiles = new Set(declared.files.map(normalizeRepoPath));
  const declaredDirs = declared.directories.map(normalizeRepoPath).filter(Boolean);
  const unexpectedFiles = observed.files
    .map(normalizeRepoPath)
    .filter(file => {
      if (!file) return false;
      if (declaredFiles.has(file)) return false;
      return !declaredDirs.some(dir => file === dir || file.startsWith(dir + "/"));
    });
  const deletedTestFiles = (observed.testFilesDeleted ?? []).map(normalizeRepoPath).filter(Boolean);
  return {
    unexpectedFiles,
    deletedTestFiles,
    matchesDeclared: unexpectedFiles.length === 0 && deletedTestFiles.length === 0,
  };
}

/** Objectively evaluates merge readiness from PR, CI, freshness, and blocker signals. */
export function evaluateMergeReadiness(candidate: MergeCandidate): MergeReadinessResult {
  const checks: MergeReadinessCheck[] = [];

  checks.push({
    label: candidate.draft ? "Pull request is still a draft" : "Pull request opened",
    status: candidate.draft ? "warn" : "pass",
  });

  if (candidate.mergeable === true) {
    checks.push({ label: "Mergeable with " + candidate.baseBranch, status: "pass" });
  } else if (candidate.mergeable === false) {
    checks.push({ label: "Merge conflicts with " + candidate.baseBranch, status: "fail", detail: candidate.mergeableState });
  } else {
    checks.push({ label: "Mergeability status unknown", status: "unknown", detail: "Refresh to query GitHub." });
  }

  if (candidate.checks === "success") {
    checks.push({ label: "CI checks passed", status: "pass" });
  } else if (candidate.checks === "failure" || candidate.checks === "cancelled") {
    checks.push({ label: "CI checks failed", status: "fail" });
  } else if (candidate.checks === "pending") {
    checks.push({ label: "CI checks running", status: "pending" });
  } else {
    checks.push({ label: "CI check status unknown", status: "unknown" });
  }

  if (typeof candidate.behindBy === "number") {
    checks.push({
      label: candidate.behindBy === 0
        ? "Branch is up to date with " + candidate.baseBranch
        : `Branch is ${candidate.behindBy} commit${candidate.behindBy === 1 ? "" : "s"} behind ${candidate.baseBranch}`,
      status: candidate.behindBy === 0 ? "pass" : "warn",
    });
  }

  const activeBlockers = candidate.blockers.filter(b => !b.resolved);
  for (const blocker of activeBlockers) {
    checks.push({ label: blocker.summary, status: "fail" });
  }

  const hasFailure = checks.some(c => c.status === "fail");
  const hasPending = checks.some(c => c.status === "pending");
  const hasUnknown = checks.some(c => c.status === "unknown");
  const hasWarn = checks.some(c => c.status === "warn");

  if (hasFailure) {
    return { state: "blocked", checks, summary: "Blocked — resolve failing checks, conflicts, or blockers before merging." };
  }
  if (hasPending) {
    return { state: "pending", checks, summary: "Pending — waiting on active checks." };
  }
  if (candidate.draft) {
    return { state: "blocked", checks, summary: "Draft PR — mark ready for review before merging." };
  }
  if (hasUnknown) {
    return { state: "unknown", checks, summary: "Status incomplete — refresh GitHub status to verify readiness." };
  }
  if (hasWarn) {
    return { state: "requires_authorization", checks, summary: "Synchronization recommended before merging." };
  }
  return { state: "ready", checks, summary: "Ready to merge — all observed checks passed." };
}
