import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, resolveVisualRef, type VisualRef } from "./html";
import { applyVisualEdits, type VisualOperation } from "./operations";

/** Edit only the explicitly opened source fragment, against its original revision. */
export async function planVisualSource(project: SandboxProject, ref: VisualRef, value: string): Promise<VisualOperation> {
  const revision = await studioProjectRevisionId(project);
  if (ref.projectId !== project.id || ref.revision !== revision) throw new Error("Project changed. Reopen the source fragment before saving.");
  const file = project.files.find(f => f.id === ref.fileId && f.name === ref.path && !f.unloaded);
  if (!file || value.length > 20000 || ref.end <= ref.start || ref.end - ref.start > 20000)
    throw new Error("This source fragment is unavailable or too large. Open it in Pro Dev.");
  if (ref.syntax === "jsx") {
    const { mapVisualJsx } = await import("./jsx");
    const map = mapVisualJsx(file.content, file.name, file.id, ref, Number(ref.key));
    if (![...map.entries.values()].some(e => e.ref.start === ref.start && e.ref.end === ref.end && e.ref.tag === ref.tag))
      throw new Error("JSX source mapping changed.");
  } else {
    const mapped = resolveVisualRef(mapVisualHtml(file.content, ref), ref.key, ref.buildId, revision);
    if (mapped.start !== ref.start || mapped.end !== ref.end || mapped.tag !== ref.tag)
      throw new Error("HTML source mapping changed.");
  }
  const edit = { fileId: file.id, start: ref.start, end: ref.end,
    expected: file.content.slice(ref.start, ref.end), replacement: value };
  const candidate = applyVisualEdits(project, [edit]);
  const updated = candidate.files.find(f => f.id === file.id)!.content;
  if (ref.syntax === "jsx") {
    const { mapVisualJsx } = await import("./jsx");
    mapVisualJsx(updated, file.name, file.id, ref, Number(ref.key));
  } else mapVisualHtml(updated, ref);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Visual source fragment", edits: [edit],
    impact: ref.syntax === "jsx" ? "Changes the JSX definition and all rendered instances" : "Changes the selected source fragment" };
}
