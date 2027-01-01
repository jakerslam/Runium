import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, type VisualRef } from "./html";
import { applyVisualEdits, type SourceEdit, type VisualOperation } from "./operations";

export type LayerPlacement = "before" | "inside" | "after";
const containers = new Set(["div", "main", "section", "article", "aside", "header", "footer", "nav"]);

export function canPlaceLayer(from: VisualRef, target: VisualRef, placement: LayerPlacement, refs: Map<string, VisualRef>) {
  if (from.syntax || target.syntax || from.fileId !== target.fileId || from.key === target.key ||
    from.endTagStart === undefined || (target.start >= from.start && target.start < from.end)) return false;
  const parent = placement === "inside" ? target : target.parent ? refs.get(target.parent) : undefined;
  return !!parent && !parent.syntax && containers.has(parent.tag) && parent.endTagStart !== undefined &&
    !(parent.start >= from.start && parent.start < from.end);
}

/** Move an explicit HTML element without synthesizing positioning or rewriting its contents. */
export async function planVisualReparent(project: SandboxProject, from: VisualRef, target: VisualRef,
  placement: LayerPlacement): Promise<VisualOperation> {
  const revision = await studioProjectRevisionId(project);
  if ([from, target].some(r => r.projectId !== project.id || r.revision !== revision || r.fileId !== from.fileId))
    throw new Error("Selection is stale or belongs to another file.");
  const file = project.files.find(f => f.id === from.fileId && f.name === from.path && !f.unloaded && /\.html?$/i.test(f.name));
  if (!file || target.path !== file.name) throw new Error("Choose layers in one HTML document.");
  const map = mapVisualHtml(file.content, from);
  const source = map.refs.get(from.key), destination = map.refs.get(target.key);
  if (!source || !destination || source.start !== from.start || destination.start !== target.start ||
    !canPlaceLayer(source, destination, placement, map.refs)) throw new Error("This layer cannot move to that location.");
  const fragment = file.content.slice(source.start, source.end);
  if (fragment.length > 20000 || /<(?:script|style|iframe|template|form|input|button|select|textarea|fieldset|option|output|object|label)\b|\son[a-z]+\s*=/i.test(fragment))
    throw new Error("Layers with executable or form content cannot be moved safely.");
  const offset = placement === "inside" ? destination.endTagStart! : placement === "before" ? destination.start : destination.end;
  if (offset >= source.start && offset <= source.end) throw new Error("Layer is already at this location.");
  const insertion = offset > source.end ? offset - fragment.length : offset;
  const removed = file.content.slice(0, source.start) + file.content.slice(source.end);
  const next = removed.slice(0, insertion) + fragment + removed.slice(insertion);
  const remapOffset = (position: number) => {
    const afterRemoval = position >= source.end ? position - fragment.length : position;
    return afterRemoval >= insertion ? afterRemoval + fragment.length : afterRemoval;
  };
  const parent = placement === "inside" ? destination : map.refs.get(destination.parent!)!;
  const nextMap = mapVisualHtml(next, from);
  const moved = nextMap.refs.get(String(insertion));
  if (!moved || moved.tag !== source.tag || moved.parent !== String(remapOffset(parent.start)))
    throw new Error("The browser would change the intended HTML structure.");
  let start = 0, end = file.content.length, tail = next.length;
  while (start < end && start < tail && file.content[start] === next[start]) start++;
  while (end > start && tail > start && file.content[end - 1] === next[tail - 1]) { end--; tail--; }
  const edit: SourceEdit = { fileId: file.id, start, end,
    expected: file.content.slice(start, end), replacement: next.slice(start, tail) };
  applyVisualEdits(project, [edit]);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Move HTML layer", edits: [edit],
    impact: "Moves the authored element and its contents. Parent layout and CSS selectors may change." };
}
