import type { MergeCandidate } from "./model";
import { githubRepositoryKey } from "./githubHandoff";

export type SearchPull = { id: string; title: string; projectId: string; updatedAt: string; number: number };
// Only metadata from a repository the user explicitly loaded in this tab.
// Never retain tokens, PR bodies, or source files.
let pulls: SearchPull[] = [];
function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("runium:search-pulls-changed"));
}
export function readSearchPulls(): SearchPull[] { return pulls.slice(); }
export function publishSearchPulls(repository: string, candidates: readonly MergeCandidate[]) {
  const key = githubRepositoryKey(repository);
  pulls = key ? candidates.filter(item => Number.isSafeInteger(item.pullRequestNumber) && item.pullRequestNumber > 0)
    .map(item => ({ id: String(item.pullRequestNumber), number: item.pullRequestNumber, title: item.title, projectId: key, updatedAt: item.updatedAt })) : [];
  notify();
}
export function clearSearchPulls() { pulls = []; notify(); }
