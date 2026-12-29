import { hasGitHubHandoff } from "./coordination/githubHandoff";

export function hasWorkspaceVibeIntent(projectId: string) {
  if (hasGitHubHandoff(projectId)) return true;
  try {
    const target = JSON.parse(sessionStorage.getItem("runium:workspace-search:session:v1") ?? "null") as { projectId?: string } | null;
    return target?.projectId === projectId;
  } catch { return false; }
}
