import type { DevelopmentTask, ScopeOverlap } from "./model";

export function overlapKindLabel(kind: ScopeOverlap["kind"]): string {
  switch (kind) {
    case "exact_file":
      return "Same file";
    case "directory_prefix":
      return "Directory overlap";
    case "shared_contract":
      return "Shared contract";
    case "hotspot":
      return "Hotspot";
    default:
      return kind;
  }
}

/** True when overlap participants declare a dependency on each other (e.g. stacked work). */
export function isExpectedOverlap(overlap: ScopeOverlap, tasksById: Map<string, DevelopmentTask>): boolean {
  const ids = overlap.taskIds;
  if (ids.length < 2) return false;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = tasksById.get(ids[i]!);
      const b = tasksById.get(ids[j]!);
      if (!a || !b) continue;
      if (a.dependencies.includes(b.id) || b.dependencies.includes(a.id)) return true;
    }
  }
  return false;
}

export function overlapAttentionLabel(overlap: ScopeOverlap, tasksById: Map<string, DevelopmentTask>): string {
  if (overlap.kind === "hotspot") return "Repository hotspot";
  if (isExpectedOverlap(overlap, tasksById)) return "Expected overlap (dependency)";
  if (overlap.severity === "high") return "High integration risk";
  return "Potential conflict";
}