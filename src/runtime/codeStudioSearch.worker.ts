import { applyLanguageFileDelta, type LanguageFileDelta } from "../components/Utilities/codeStudioLanguageSync";
import type { TypeScriptProjectFile } from "../components/Utilities/codeStudioTypeScriptService";
import { replaceStudioMatches, searchStudioProject, type StudioSearchOptions } from "./codeStudioProjectSearch";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

let files: TypeScriptProjectFile[] = [];
const searchFiles = new WeakMap<TypeScriptProjectFile, SandboxProject["files"][number]>();
self.onmessage = (event: MessageEvent<{ id?: number; sync?: LanguageFileDelta; project?: SandboxProject; options: StudioSearchOptions; replacement?: string; fileId?: string }>) => {
  const { project, options, replacement, fileId } = event.data;
  try {
    if (options.query.length > 256) throw new Error("Search expressions are limited to 256 characters.");
    if (options.regex) new RegExp(options.query, options.caseSensitive ? "g" : "gi");
    if (event.data.sync) {
      files = applyLanguageFileDelta(files, event.data.sync);
      const searchable: SandboxProject = { id: "search", name: "Search", packages: [], files: files.map(file => {
        let searchable = searchFiles.get(file);
        if (!searchable) { searchable = { ...file, lang: "js" }; searchFiles.set(file, searchable); }
        return searchable;
      }) };
      const matches = searchStudioProject(searchable, options).map(({ file, ...match }) => ({ ...match, fileId: file.id }));
      self.postMessage({ id: event.data.id, matches });
      return;
    }
    if (!project) throw new Error("Search requires a project.");
    const value = replacement === undefined ? searchStudioProject(project, options) :
      replaceStudioMatches(project, options, replacement, fileId ? new Set([fileId]) : undefined);
    self.postMessage({ ok: true, value });
  } catch (error) {
    self.postMessage({ id: event.data.id, ok: false, error: error instanceof Error ? error.message : "Search failed." });
  }
};
