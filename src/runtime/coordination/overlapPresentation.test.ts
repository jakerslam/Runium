import { describe, expect, it } from "vitest";
import { isExpectedOverlap } from "./overlapPresentation";
import type { DevelopmentTask, ScopeOverlap } from "./model";

describe("isExpectedOverlap", () => {
  it("returns true when tasks declare dependencies on each other", () => {
    const a = { id: "a", dependencies: ["b"] } as Pick<DevelopmentTask, "id" | "dependencies">;
    const b = { id: "b", dependencies: [] } as Pick<DevelopmentTask, "id" | "dependencies">;
    const tasks = new Map<string, DevelopmentTask>([
      ["a", a as DevelopmentTask],
      ["b", b as DevelopmentTask],
    ]);
    const overlap: ScopeOverlap = {
      id: "o1",
      kind: "exact_file",
      path: "src/x.ts",
      taskIds: ["a", "b"],
      taskTitles: [],
      severity: "medium",
      explanation: "",
    };
    expect(isExpectedOverlap(overlap, tasks)).toBe(true);
  });
});