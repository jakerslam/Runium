import { describe, expect, it } from "vitest";
import { localCompletionMetrics as metrics } from "./localCompletionMetrics";

describe("local completion counts", () => {
  it("only counts after explicit activation and resets on disable", () => {
    metrics.enable(false);
    metrics.record("shown", 200);
    expect(metrics.getSnapshot().shown).toBe(0);
    metrics.enable(true);
    metrics.record("shown", 200);
    metrics.record("accepted", 4);
    metrics.record("dismissed");
    metrics.record("reverted");
    expect(metrics.getSnapshot()).toMatchObject({ shown: 1, accepted: 1, acceptedCharacters: 4, dismissed: 1, immediateReversions: 1, totalLatencyMs: 200 });
    metrics.enable(false);
    expect(metrics.getSnapshot()).toMatchObject({ shown: 0, accepted: 0, enabled: false });
  });
});
