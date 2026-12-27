import { useEffect, useState, type RefObject } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { projectRevision } from "./projectFileStorage";
import { searchLazyProject } from "./lazyProjectSearch";
import { runStudioRegex } from "../../runtime/codeStudioSearchClient";
import { runStudioTextSearch } from "../../runtime/codeStudioTextSearchClient";
import type { StudioSearchOptions, StudioSearchResult } from "../../runtime/codeStudioProjectSearch";

export function useProjectSearch(activeProject: SandboxProject, knownProjectsRef: RefObject<Map<string, SandboxProject | null>>, searchOptions: StudioSearchOptions) {
  const searchQuery = searchOptions.query;
  const searchRegex = searchOptions.regex;
  const [regexResults, setRegexResults] = useState<StudioSearchResult[]>([]);
  const [searchError, setSearchError] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  useEffect(() => {
    setRegexResults([]);
    setSearchError("");
    if (!searchQuery.trim()) { setSearchLoading(false); return; }
    setSearchLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const baseline = knownProjectsRef.current.get(activeProject.id);
      const revision = baseline ? projectRevision(baseline) : undefined;
      void (activeProject.files.some(file => file.unloaded) && revision !== undefined
        ? searchLazyProject(activeProject, revision, searchOptions, controller.signal)
        : Promise.resolve(activeProject).then(project => {
        if (controller.signal.aborted) return [];
        return searchRegex ? runStudioRegex(project, searchOptions, controller.signal) : runStudioTextSearch(project, searchOptions, controller.signal);
      }))
        .then(result => { if (!controller.signal.aborted && Array.isArray(result)) setRegexResults(result); })
        .catch((error: unknown) => { if (!controller.signal.aborted) setSearchError(error instanceof Error ? error.message : "Search failed."); })
        .finally(() => { if (!controller.signal.aborted) setSearchLoading(false); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [activeProject, knownProjectsRef, searchOptions, searchQuery, searchRegex]);
  const searchResults = regexResults;

  return { searchResults, searchError, searchLoading };
}
