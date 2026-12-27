import type { SandboxProject } from "./codePlaygroundHelpers";
import { loadProjectFileContents } from "./codePlaygroundStorage";
import { runStudioRegex } from "../../runtime/codeStudioSearchClient";
import { runStudioTextSearch } from "../../runtime/codeStudioTextSearchClient";
import type { StudioSearchOptions, StudioSearchResult } from "../../runtime/codeStudioProjectSearch";

/** Search stored bodies in bounded batches without adding them to editor state. */
export async function searchLazyProject(project: SandboxProject, revision: number, options: StudioSearchOptions, signal: AbortSignal): Promise<StudioSearchResult[]> {
  const results: StudioSearchResult[] = [];
  for (let offset = 0; offset < project.files.length && results.length < 2000; offset += 128) {
    signal.throwIfAborted();
    const files = project.files.slice(offset, offset + 128);
    const missing = options.filename ? [] : files.filter(file => file.unloaded).map(file => file.id);
    const bodies = missing.length ? await loadProjectFileContents(project.id, missing, revision) : new Map<string, string>();
    signal.throwIfAborted();
    const searchable = { ...project, files: files.map(file => file.unloaded
      ? { id: file.id, name: file.name, lang: file.lang, content: bodies.get(file.id) ?? "" } : file) };
    const matches = options.regex ? await runStudioRegex(searchable, options, signal) : await runStudioTextSearch(searchable, options, signal);
    if (!Array.isArray(matches)) throw new Error("Invalid search result.");
    const originals = new Map(files.map(file => [file.id, file]));
    for (const match of matches) {
      results.push({ ...match, file: originals.get(match.file.id)! });
      if (results.length >= 2000) break;
    }
  }
  return results;
}
