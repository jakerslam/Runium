import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, type VisualRef } from "./html";
import { applyVisualEdits, planVisualEdit, type SourceEdit, type VisualOperation } from "./operations";

export type VisualLayoutChange = { property: string; value: string };
const layoutProperties = new Set(["display", "flex-direction", "width", "height", "grid-template-columns", "grid-template-rows"]);

/** Plan related declarations against one revision and commit them as one undoable edit. */
export async function planVisualLayout(project: SandboxProject, refs: VisualRef[], changes: VisualLayoutChange[]): Promise<VisualOperation> {
  if (!refs.length || refs.length > 50 || !changes.length || changes.length > 6 ||
    changes.some(c => !layoutProperties.has(c.property)) || new Set(changes.map(c => c.property)).size !== changes.length)
    throw new Error("Unsupported layout change.");
  const revision = await studioProjectRevisionId(project);
  const unique = [...new Map(refs.map(ref => [ref.fileId + ":" + ref.start, ref])).values()];
  const edits: SourceEdit[] = [];
  for (const ref of unique) {
    if (ref.projectId !== project.id || ref.revision !== revision) throw new Error("Selection is stale.");
    let current = project, target = ref;
    for (const change of changes) {
      const plan = await planVisualEdit(current, target, { kind: "inline", ...change });
      current = applyVisualEdits(current, plan.edits);
      const file = current.files.find(f => f.id === ref.fileId)!;
      const nextRevision = await studioProjectRevisionId(current);
      if (ref.syntax === "jsx") {
        const { mapVisualJsx } = await import("./jsx");
        target = [...mapVisualJsx(file.content, ref.path, ref.fileId, { ...ref, revision: nextRevision }, Number(ref.key)).entries.values()]
          .find(e => e.ref.start === ref.start)?.ref ?? (() => { throw new Error("Selection could not be remapped."); })();
      } else {
        target = [...mapVisualHtml(file.content, { ...ref, revision: nextRevision }).refs.values()]
          .find(r => r.start === ref.start) ?? (() => { throw new Error("Selection could not be remapped."); })();
      }
    }
    const before = project.files.find(f => f.id === ref.fileId)!.content;
    const after = current.files.find(f => f.id === ref.fileId)!.content;
    let start = 0, end = before.length, tail = after.length;
    while (start < end && start < tail && before[start] === after[start]) start++;
    while (end > start && tail > start && before[end - 1] === after[tail - 1]) { end--; tail--; }
    if (start !== end || start !== tail) edits.push({ fileId: ref.fileId, start, end, expected: before.slice(start, end), replacement: after.slice(start, tail) });
  }
  if (!edits.length) throw new Error("Layout is already set.");
  applyVisualEdits(project, edits);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Visual layout edit", edits, impact: "Sets inline layout styles on the selected source definitions. Responsive and shared styles may be overridden." };
}

export const visualLayoutModes = {
  block: [{ property: "display", value: "block" }],
  row: [{ property: "display", value: "flex" }, { property: "flex-direction", value: "row" }],
  column: [{ property: "display", value: "flex" }, { property: "flex-direction", value: "column" }],
  grid: [{ property: "display", value: "grid" }],
} satisfies Record<string, VisualLayoutChange[]>;
