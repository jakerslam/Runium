import type { MergeCandidate } from "./model";

export type MergeQueueEntry =
  | { kind: "stack"; members: MergeCandidate[] }
  | { kind: "single"; candidate: MergeCandidate };

/**
 * Groups open PRs when one PR's base branch equals another PR's head branch (stacked integration).
 */
export function buildMergeQueueEntries(candidates: MergeCandidate[]): MergeQueueEntry[] {
  if (!candidates.length) return [];
  const byHead = new Map(candidates.map(c => [c.headBranch, c]));
  const assigned = new Set<string>();
  const entries: MergeQueueEntry[] = [];

  const roots = candidates.filter(c => {
    const parent = byHead.get(c.baseBranch);
    return !parent;
  });

  for (const root of roots) {
    if (assigned.has(root.id)) continue;
    const members: MergeCandidate[] = [root];
    assigned.add(root.id);
    let tip = root;
    for (;;) {
      const child = candidates.find(c => !assigned.has(c.id) && c.baseBranch === tip.headBranch);
      if (!child) break;
      members.push(child);
      assigned.add(child.id);
      tip = child;
    }
    entries.push(members.length > 1 ? { kind: "stack", members } : { kind: "single", candidate: root });
  }

  for (const c of candidates) {
    if (!assigned.has(c.id)) {
      entries.push({ kind: "single", candidate: c });
      assigned.add(c.id);
    }
  }

  return entries;
}