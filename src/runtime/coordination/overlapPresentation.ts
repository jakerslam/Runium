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

export type OverlapRiskCategory =
  | "expected_stacked"
  | "independent_collision"
  | "shared_contract"
  | "architectural_hotspot"
  | "directory_overlap"
  | "exact_file";

export function classifyOverlapRisk(
  overlap: ScopeOverlap,
  tasksById: Map<string, DevelopmentTask>,
): OverlapRiskCategory {
  if (overlap.kind === "hotspot") return "architectural_hotspot";
  if (isExpectedOverlap(overlap, tasksById)) return "expected_stacked";
  if (overlap.kind === "shared_contract") return "shared_contract";
  if (overlap.kind === "directory_prefix") return "directory_overlap";
  if (overlap.kind === "exact_file") {
    return isExpectedOverlap(overlap, tasksById) ? "expected_stacked" : "independent_collision";
  }
  return "exact_file";
}

export function overlapRiskLabel(category: OverlapRiskCategory): string {
  switch (category) {
    case "expected_stacked":
      return "Expected (stacked / dependency)";
    case "independent_collision":
      return "Independent tasks — review integration";
    case "shared_contract":
      return "Shared contract surface";
    case "architectural_hotspot":
      return "Known merge hotspot";
    case "directory_overlap":
      return "Directory overlap";
    case "exact_file":
      return "Same file touched";
    default:
      return category;
  }
}

export function overlapAttentionLabel(overlap: ScopeOverlap, tasksById: Map<string, DevelopmentTask>): string {
  return overlapRiskLabel(classifyOverlapRisk(overlap, tasksById));
}