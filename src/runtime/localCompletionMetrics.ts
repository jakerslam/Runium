// Session-only, opt-in counts. No source text or network requests are retained.
type Counts = { enabled: boolean; shown: number; accepted: number; dismissed: number; acceptedCharacters: number; immediateReversions: number; totalLatencyMs: number };
const empty = (): Counts => ({ enabled: false, shown: 0, accepted: 0, dismissed: 0, acceptedCharacters: 0, immediateReversions: 0, totalLatencyMs: 0 });
let counts = empty();
const listeners = new Set<() => void>();
function update(next: Counts) { counts = next; listeners.forEach(listener => listener()); }
export const localCompletionMetrics = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot: () => counts,
  enable(enabled: boolean) { update({ ...empty(), enabled }); },
  record(event: "shown" | "accepted" | "dismissed" | "reverted", value = 0) {
    if (!counts.enabled) return;
    if (event === "shown") update({ ...counts, shown: counts.shown + 1, totalLatencyMs: counts.totalLatencyMs + Math.max(0, value) });
    if (event === "accepted") update({ ...counts, accepted: counts.accepted + 1, acceptedCharacters: counts.acceptedCharacters + Math.max(0, value) });
    if (event === "dismissed") update({ ...counts, dismissed: counts.dismissed + 1 });
    if (event === "reverted") update({ ...counts, immediateReversions: counts.immediateReversions + 1 });
  },
};
