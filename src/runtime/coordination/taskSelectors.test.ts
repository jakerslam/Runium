import { describe, expect, it } from "vitest";
import { DEFAULT_TASK_FILTERS, filterTasks, readinessForTask } from "./taskSelectors";
import type { DevelopmentTask, MergeCandidate } from "./model";

function task(overrides: Partial<DevelopmentTask> = {}): DevelopmentTask {
  return {
    id: "t1",
    projectId: "p",
    title: "feat: hello",
    description: "",
    status: "in_progress",
    priority: "medium",
    intendedScope: { files: [], directories: [], domains: [], excluded: [] },
    dependencies: [],
    acceptanceCriteria: [],
    blockers: [],
    source: "github",
    revision: 1,
    createdAt: "",
    updatedAt: "",
    pullRequestNumber: 5,
    ...overrides,
  };
}

const candidate: MergeCandidate = {
  id: "mc1",
  pullRequestNumber: 5,
  title: "feat: hello",
  url: "https://example.com",
  headBranch: "feature",
  headSha: "abc",
  baseBranch: "main",
  mergeable: true,
  checks: "success",
  draft: false,
  updatedAt: "",
  blockers: [],
};

describe("filterTasks", () => {
  it("filters by search and column", () => {
    const tasks = [
      task({ id: "a", title: "Alpha polish", status: "blocked" }),
      task({ id: "b", title: "Beta polish", status: "in_progress" }),
    ];
    const filtered = filterTasks(tasks, { ...DEFAULT_TASK_FILTERS, search: "alpha", column: "blocked" }, { mergeCandidates: [] });
    expect(filtered.map(t => t.id)).toEqual(["a"]);
  });

  it("filters by merge readiness", () => {
    const tasks = [task(), task({ id: "t2", pullRequestNumber: 9 })];
    const filtered = filterTasks(tasks, { ...DEFAULT_TASK_FILTERS, mergeReadiness: "ready" }, { mergeCandidates: [candidate] });
    expect(filtered).toHaveLength(1);
    expect(readinessForTask(filtered[0]!, [candidate])?.state).toBe("ready");
  });
});