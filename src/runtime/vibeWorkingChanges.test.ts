import { describe, expect, it } from "vitest";
import { classifyVibeChanges } from "./vibeWorkingChanges";

describe("Vibe working changes", () => {
  it("distinguishes existing edits, additions, deletions and unambiguous renames", () => {
    const head = new Map([["old.ts", "1"], ["edit.ts", "2"], ["gone.ts", "3"]]);
    const current = new Map([["new.ts", "1"], ["edit.ts", "4"], ["extra.ts", "5"]]);
    expect(classifyVibeChanges(head, current)).toEqual([
      { path: "edit.ts", kind: "modified" }, { path: "extra.ts", kind: "added" },
      { path: "gone.ts", kind: "deleted" }, { path: "new.ts", kind: "renamed", previousPath: "old.ts" },
    ]);
  });
  it("does not infer renames from ambiguous duplicate content", () => {
    expect(classifyVibeChanges(new Map([["a", "x"], ["b", "x"]]), new Map([["c", "x"]])).map(x => x.kind))
      .toEqual(["deleted", "deleted", "added"]);
  });
});
