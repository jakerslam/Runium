import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { isProtectedVibePath } from "../components/Utilities/codeStudioVibePresentation";

export type VibeWorkingChange = { path: string; kind: "added" | "modified" | "deleted" | "renamed"; previousPath?: string };

export function classifyVibeChanges(head: Map<string, string>, current: Map<string, string>): VibeWorkingChange[] {
  const removed = [...head].filter(([path]) => !current.has(path));
  const added = [...current].filter(([path]) => !head.has(path));
  const result: VibeWorkingChange[] = [];
  const matched = new Set<string>();
  const removedByHash = new Map<string, string[]>();
  const addedCount = new Map<string, number>();
  for (const [path, hash] of removed) removedByHash.set(hash, [...(removedByHash.get(hash) ?? []), path]);
  for (const [, hash] of added) addedCount.set(hash, (addedCount.get(hash) ?? 0) + 1);
  for (const [path, oid] of added) {
    const candidates = removedByHash.get(oid) ?? [];
    // Identical content is only a rename when the source is unambiguous.
    if (candidates.length === 1 && addedCount.get(oid) === 1) {
      matched.add(candidates[0]!);
      result.push({ path, kind: "renamed", previousPath: candidates[0] });
    } else result.push({ path, kind: "added" });
  }
  for (const [path] of removed) if (!matched.has(path)) result.push({ path, kind: "deleted" });
  for (const [path, oid] of current) if (head.has(path) && head.get(path) !== oid) result.push({ path, kind: "modified" });
  return result.sort((a, b) => a.path.localeCompare(b.path));
}

/** Compare editor buffers with committed Git objects without syncing or staging the worktree. */
export async function readVibeWorkingChanges(project: SandboxProject): Promise<VibeWorkingChange[] | null> {
  const repo = await (await import("./codeStudioGit")).openStudioGit(project);
  if (!await repo.isRepository()) return null;
  let entries: { path: string; oid: string }[];
  try { entries = await repo.headEntries(); } catch { return null; }
  const head = new Map(entries.filter(item => !isProtectedVibePath(item.path)).map(item => [item.path, item.oid]));
  const current = new Map<string, string>();
  const { studioDataUrlToBytes } = await import("./codeStudioFileContent");
  const encoder = new TextEncoder();
  for (const file of project.files) {
    if (isProtectedVibePath(file.name)) continue;
    const bytes = file.content.startsWith("data:") ? studioDataUrlToBytes(file.content) : encoder.encode(file.content);
    current.set(file.name, await repo.hashContent(bytes));
  }
  return classifyVibeChanges(head, current);
}
