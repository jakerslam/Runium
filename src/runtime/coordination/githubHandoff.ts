import type { MergeCandidate } from "./model";

type Handoff = { projectId: string; draft: string; createdAt: number };
let pending: Handoff | null = null;

export function githubRepositoryKey(repository: string): string | null {
  const value = repository.trim().replace(/^https:\/\/github\.com\//i, "").replace(/\.git\/?$/i, "").replace(/\/$/, "");
  return /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(value) && !value.split("/").some(part => part === "." || part === "..") ? value.toLowerCase() : null;
}

export function buildGitHubHandoff(repository: string, candidate: Pick<MergeCandidate, "pullRequestNumber" | "headSha" | "title">): string | null {
  const key = githubRepositoryKey(repository);
  if (!key || !Number.isSafeInteger(candidate.pullRequestNumber) || candidate.pullRequestNumber < 1 || !/^[a-f0-9]{40}$/i.test(candidate.headSha)) return null;
  return `Review pull request #${candidate.pullRequestNumber} for ${key}.\n${"https://github.com/" + key + "/pull/" + candidate.pullRequestNumber}\nObserved PR head: ${candidate.headSha}\nThe local project may be on a different revision. Verify the checkout against this head before reviewing changes; no branch was checked out automatically.`;
}

// A handoff is an explicit, transient draft. It never sends a message or stores credentials.
export function queueGitHubHandoff(projectId: string, draft: string) {
  pending = { projectId, draft, createdAt: Date.now() };
}
export function hasGitHubHandoff(projectId: string) {
  return !!pending && pending.projectId === projectId && Date.now() - pending.createdAt < 60_000;
}
export function consumeGitHubHandoff(projectId: string): string | null {
  if (!hasGitHubHandoff(projectId)) return null;
  const draft = pending!.draft;
  pending = null;
  return draft;
}
