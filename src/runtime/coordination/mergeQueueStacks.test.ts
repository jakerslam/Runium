import { describe, expect, it } from "vitest";
import { buildMergeQueueEntries } from "./mergeQueueStacks";
import type { MergeCandidate } from "./model";

function pr(n: number, head: string, base: string): MergeCandidate {
  return {
    id: String(n),
    pullRequestNumber: n,
    title: `PR ${n}`,
    url: "https://example.com",
    headBranch: head,
    headSha: "abc",
    baseBranch: base,
    mergeable: true,
    checks: "success",
    draft: false,
    updatedAt: "",
    blockers: [],
  };
}

describe("buildMergeQueueEntries", () => {
  it("groups stacked PRs in dependency order", () => {
    const entries = buildMergeQueueEntries([
      pr(2, "feat-b", "feat-a"),
      pr(1, "feat-a", "main"),
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.kind).toBe("stack");
    if (entries[0]?.kind === "stack") {
      expect(entries[0].members.map(m => m.pullRequestNumber)).toEqual([1, 2]);
    }
  });

  it("keeps independent PRs as singles", () => {
    const entries = buildMergeQueueEntries([pr(1, "a", "main"), pr(2, "b", "main")]);
    expect(entries).toHaveLength(2);
    expect(entries.every(e => e.kind === "single")).toBe(true);
  });
});