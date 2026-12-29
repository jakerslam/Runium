import { describe, expect, it } from "vitest";
import { loadRepositoryInsights, summarizeMergedPulls } from "./insights";

const now = new Date("2026-12-28T12:00:00Z");
const row = (number: number, merged_at: string | null, created_at = "2026-12-27T00:00:00Z") =>
  ({ number, title: "Change " + number, created_at, merged_at, updated_at: "2026-12-28T10:00:00Z" });

describe("repository insights", () => {
  it("counts merged PRs once in UTC and computes creation to merge median", () => {
    const result = summarizeMergedPulls("owner/repo", 7, now, [
      row(1, "2026-12-28T00:00:00Z"), row(1, "2026-12-28T00:00:00Z"),
      row(2, "2026-12-28T12:00:00Z"), row(3, null), row(4, "2026-12-21T23:59:59Z"),
    ], true);
    expect(result.merged).toHaveLength(2);
    expect(result.medianMergeHours).toBe(30);
    expect(result.days.at(-1)).toEqual({ date: "2026-12-28", count: 2 });
  });
  it("marks bounded history partial and propagates fetch failures", async () => {
    const result = await loadRepositoryInsights("owner/repo", 7, async page =>
      Array.from({ length: 100 }, (_, index) => row(page * 100 + index, null)), now);
    expect(result.complete).toBe(false);
    await expect(loadRepositoryInsights("owner/repo", 7, async () => { throw new Error("offline"); }, now)).rejects.toThrow("offline");
  });
});
