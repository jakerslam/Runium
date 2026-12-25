import { describe, expect, it } from "vitest";
import { formatAssigneeLabel, formatTaskPresentation, primaryUnresolvedBlocker } from "./taskPresentation";
import type { DevelopmentTask } from "./model";

function baseTask(overrides: Partial<DevelopmentTask> = {}): DevelopmentTask {
  return {
    id: "t1",
    projectId: "p",
    title: "feat(home): align Development heading",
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
    ...overrides,
  };
}

describe("formatTaskPresentation", () => {
  it("splits conventional commit prefix from title", () => {
    const p = formatTaskPresentation(baseTask());
    expect(p.commitPrefix).toBe("feat(home)");
    expect(p.title).toBe("align Development heading");
    expect(p.identifier).toBeNull();
  });

  it("extracts issue identifier when title is prefixed", () => {
    const p = formatTaskPresentation(baseTask({ title: "#113 Migrate UI design tokens" }));
    expect(p.identifier).toBe("#113");
    expect(p.title).toBe("Migrate UI design tokens");
  });

  it("uses PR number when present without issue prefix", () => {
    const p = formatTaskPresentation(
      baseTask({ title: "fix(coord): board polish", pullRequestNumber: 120 }),
    );
    expect(p.identifier).toBe("PR #120");
    expect(p.commitPrefix).toBe("fix(coord)");
  });
});

describe("formatAssigneeLabel", () => {
  it("prefixes self-reported agent kinds", () => {
    const label = formatAssigneeLabel({
      id: "c1",
      displayName: "cursoragent",
      kind: "codex",
      verification: "self_reported",
    });
    expect(label).toBe("Codex · cursoragent");
  });
});

describe("primaryUnresolvedBlocker", () => {
  it("prefers merge conflicts over scope overlap", () => {
    const task = baseTask({
      blockers: [
        { id: "1", kind: "scope_overlap", summary: "Overlaps with #112" },
        { id: "2", kind: "conflict", summary: "Merge conflict with main" },
      ],
    });
    expect(primaryUnresolvedBlocker(task)?.kind).toBe("conflict");
  });
});