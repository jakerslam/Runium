import type { SandboxProject } from "./codePlaygroundHelpers";
import { loadProjectFileContents } from "./codePlaygroundStorage";

/** Materialize language inputs separately from the editor's content cache. */
export async function loadLanguageProject(project: SandboxProject, revision: number): Promise<SandboxProject> {
  const files = project.files.filter(file => /\.(?:[cm]?[jt]sx?|json)$/i.test(file.name));
  const loaded: SandboxProject["files"] = [];
  for (let offset = 0; offset < files.length; offset += 128) {
    const batch = files.slice(offset, offset + 128);
    const missing = batch.filter(file => file.unloaded).map(file => file.id);
    const bodies = missing.length ? await loadProjectFileContents(project.id, missing, revision) : new Map<string, string>();
    for (const file of batch) {
      if (!file.unloaded) loaded.push(file);
      else {
        const { unloaded: _unloaded, ...metadata } = file;
        loaded.push({ ...metadata, content: bodies.get(file.id)! });
      }
    }
  }
  return { ...project, files: loaded };
}
