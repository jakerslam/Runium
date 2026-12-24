import { describe, expect, it, beforeEach, vi } from "vitest";
import type { DevelopmentTask, MergeCandidate } from "./model";
import { compareDeclaredVsObservedScope, detectScopeOverlaps, evaluateMergeReadiness } from "./overlap";
import { LocalCoordinationProvider } from "./providers";
import { invokeCoordinationTool } from "./mcpTools";

function makeTask(overrides: Partial<DevelopmentTask> = {}): DevelopmentTask {
  return {
    id: overrides.id ?? "t1",
    projectId: "jakerslam/Runium",
    title: overrides.title ?? "Task",
    description: "",
    status: overrides.status ?? "in_progress",
    priority: "medium",
    intendedScope: overrides.intendedScope ?? { files: [], directories: [], domains: [], excluded: [] },
    observedScope: overrides.observedScope,
    dependencies: [],
    acceptanceCriteria: [],
    blockers: overrides.blockers ?? [],
    source: "local",
    revision: 1,
    createdAt: "2026-12-24T00:00:00Z",
    updatedAt: "2026-12-24T00:00:00Z",
  };
}

function makeCandidate(overrides: Partial<MergeCandidate> = {}): MergeCandidate {
  return {
    id: "mc-1",
    pullRequestNumber: 100,
    title: "Test PR",
    url: "https://github.com/jakerslam/Runium/pull/100",
    headBranch: "feat/test",
    headSha: "abcdef1234567",
    baseBranch: "main",
    mergeable: true,
    checks: "success",
    draft: false,
    behindBy: 0,
    updatedAt: "2026-12-24T00:00:00Z",
    blockers: [],
    ...overrides,
  };
}

describe("detectScopeOverlaps", () => {
  it("detects exact file overlap and ranks shared contracts as high severity", () => {
    const a = makeTask({ id: "a", title: "A", intendedScope: { files: ["src/App.tsx", "package.json"], directories: [], domains: [], excluded: [] } });
    const b = makeTask({ id: "b", title: "B", intendedScope: { files: ["src/App.tsx", "package.json"], directories: [], domains: [], excluded: [] } });
    const overlaps = detectScopeOverlaps([a, b], []);
    expect(overlaps.some(o => o.kind === "shared_contract" && o.path === "package.json" && o.severity === "high")).toBe(true);
    expect(overlaps.some(o => o.kind === "exact_file" && o.path === "src/App.tsx" && o.severity === "medium")).toBe(true);
  });

  it("detects directory prefix overlap between active tasks", () => {
    const a = makeTask({ id: "a", title: "A", intendedScope: { files: [], directories: ["src/runtime/coordination"], domains: [], excluded: [] } });
    const b = makeTask({ id: "b", title: "B", intendedScope: { files: ["src/runtime/coordination/model.ts"], directories: [], domains: [], excluded: [] } });
    const overlaps = detectScopeOverlaps([a, b], []);
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0]?.kind).toBe("directory_prefix");
  });

  it("ignores merged or cancelled tasks when checking overlap", () => {
    const a = makeTask({ id: "a", status: "in_progress", intendedScope: { files: ["src/App.tsx"], directories: [], domains: [], excluded: [] } });
    const b = makeTask({ id: "b", status: "merged", intendedScope: { files: ["src/App.tsx"], directories: [], domains: [], excluded: [] } });
    expect(detectScopeOverlaps([a, b], [])).toHaveLength(0);
  });
});

describe("compareDeclaredVsObservedScope", () => {
  it("reports unexpected files and deleted test files", () => {
    const result = compareDeclaredVsObservedScope(
      { files: ["api/vibe.ts"], directories: ["src/runtime/coordination"], domains: [], excluded: [] },
      {
        files: ["api/vibe.ts", "src/runtime/coordination/model.ts", "src/shell.css"],
        source: "pull_request",
        observedAt: "2026-12-24T00:00:00Z",
        testFilesDeleted: ["src/runtime/vibeApi.test.ts"],
      },
    );
    expect(result.matchesDeclared).toBe(false);
    expect(result.unexpectedFiles).toEqual(["src/shell.css"]);
    expect(result.deletedTestFiles).toEqual(["src/runtime/vibeApi.test.ts"]);
  });
});

describe("evaluateMergeReadiness", () => {
  it("returns ready when PR is open, mergeable, checks pass, and up to date", () => {
    const result = evaluateMergeReadiness(makeCandidate());
    expect(result.state).toBe("ready");
  });

  it("returns blocked when merge conflicts or CI failures exist", () => {
    expect(evaluateMergeReadiness(makeCandidate({ mergeable: false })).state).toBe("blocked");
    expect(evaluateMergeReadiness(makeCandidate({ checks: "failure" })).state).toBe("blocked");
  });

  it("returns pending when checks are running", () => {
    expect(evaluateMergeReadiness(makeCandidate({ checks: "pending" })).state).toBe("pending");
  });

  it("returns requires_authorization when branch is behind main with passing checks", () => {
    expect(evaluateMergeReadiness(makeCandidate({ behindBy: 4 })).state).toBe("requires_authorization");
  });
});

describe("LocalCoordinationProvider", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      clear: () => { store.clear(); },
    });
  });

  it("creates, updates, and enforces optimistic revision checks", async () => {
    const provider = new LocalCoordinationProvider("p1");
    const created = await provider.createTask({
      projectId: "p1",
      title: "Fix coordination overlap",
      intendedScope: { files: ["src/App.tsx"] },
    });
    expect(created.revision).toBe(1);

    const updated = await provider.updateTask(created.id, { expectedRevision: 1, status: "in_progress" });
    expect(updated.revision).toBe(2);
    expect(updated.status).toBe("in_progress");

    await expect(
      provider.updateTask(created.id, { expectedRevision: 1, status: "review" }),
    ).rejects.toThrow(/another tab/i);

    const snapshot = await provider.loadSnapshot();
    expect(snapshot.mode).toBe("local");
    expect(snapshot.authoritative).toBe(false);
    expect(snapshot.tasks).toHaveLength(1);
  });
});

describe("invokeCoordinationTool", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      clear: () => { store.clear(); },
    });
  });

  it("denies access without read permission", async () => {
    const provider = new LocalCoordinationProvider("p1");
    await expect(
      invokeCoordinationTool("list_tasks", {}, { provider, permissions: new Set() }),
    ).rejects.toThrow(/Permission denied/i);
  });

  it("lists tasks and detects overlap for a proposed scope", async () => {
    const provider = new LocalCoordinationProvider("p1");
    await provider.createTask({
      projectId: "p1",
      title: "Edit workspace header",
      status: "in_progress",
      intendedScope: { files: ["src/components/Utilities/CodeStudioWorkspace.tsx"] },
    });

    const list = await invokeCoordinationTool("list_tasks", {}, { provider, permissions: new Set(["read"]) }) as {
      tasks: unknown[];
      claimingGuarantee: string;
    };
    expect(list.tasks).toHaveLength(1);
    expect(list.claimingGuarantee).toBe("serialized_local");

    const overlap = await invokeCoordinationTool(
      "check_scope_overlap",
      { files: ["src/components/Utilities/CodeStudioWorkspace.tsx"] },
      { provider, permissions: new Set(["read"]) },
    ) as { overlapCount: number };
    expect(overlap.overlapCount).toBeGreaterThanOrEqual(1);
  });

  it("enforces claim and scope permissions and updates task revisions safely", async () => {
    const provider = new LocalCoordinationProvider("p1");
    const task = await provider.createTask({ projectId: "p1", title: "Scope task", status: "ready" });

    await expect(
      invokeCoordinationTool(
        "claim_task",
        {
          id: task.id,
          expectedRevision: 1,
          actor: { id: "codex-1", displayName: "Codex Session 1", kind: "codex" },
        },
        { provider, permissions: new Set(["read"]) },
      ),
    ).rejects.toThrow(/claim access/i);

    const claimed = await invokeCoordinationTool(
      "claim_task",
      {
        id: task.id,
        expectedRevision: 1,
        actor: { id: "codex-1", displayName: "Codex Session 1", kind: "codex" },
        workingBranch: "feat/scope-task",
      },
      { provider, permissions: new Set(["read", "claim"]) },
    ) as { task: DevelopmentTask; advisory: boolean };
    expect(claimed.task.status).toBe("claimed");
    expect(claimed.task.revision).toBe(2);
    expect(claimed.advisory).toBe(true);

    const scoped = await invokeCoordinationTool(
      "update_scope",
      { id: task.id, expectedRevision: 2, files: ["src/components/ProjectLibrary.tsx"] },
      { provider, permissions: new Set(["read", "scope"]) },
    ) as { task: DevelopmentTask; overlapCount: number };
    expect(scoped.task.revision).toBe(3);
    expect(scoped.overlapCount).toBeGreaterThanOrEqual(1);

    const released = await invokeCoordinationTool(
      "release_task",
      { id: task.id, expectedRevision: 3 },
      { provider, permissions: new Set(["read", "claim"]) },
    ) as { task: DevelopmentTask };
    expect(released.task.status).toBe("ready");
    expect(released.task.assignee).toBeUndefined();
  });
});
