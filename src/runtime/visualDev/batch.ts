import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, type VisualRef } from "./html";
import { applyVisualEdits, planVisualEdit, type SourceEdit, type VisualOperation, type VisualRequest } from "./operations";

/** Plan every target against the same revision. Reject overlaps before any persistence. */
export async function planVisualBatch(project: SandboxProject, refs: VisualRef[], request: VisualRequest): Promise<VisualOperation> {
  if (!refs.length || refs.length > 50 || refs.some(r => r.projectId !== project.id)) throw new Error("Select 1 to 50 authored elements.");
  const unique = [...new Map(refs.map(ref => [ref.fileId + ":" + ref.start, ref])).values()];
  const plans = await Promise.all(unique.map(ref => planVisualEdit(project, ref, request)));
  const edits = plans.flatMap(plan => plan.edits);
  applyVisualEdits(project, edits);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: await studioProjectRevisionId(project),
    origin: "visual-dev", description: "Visual selection edit", edits,
    impact: "Changes " + unique.length + " source definitions. Shared JSX definitions may affect multiple rendered instances." };
}

/** Group only contiguous authored HTML siblings, preserving their order and whitespace. */
export async function planVisualGroup(project: SandboxProject, refs: VisualRef[], ungroup = false): Promise<VisualOperation> {
  if (!refs.length || refs.length > 50 || refs.some(r => r.syntax || r.fileId !== refs[0]!.fileId)) throw new Error("Choose HTML siblings in one file.");
  const revision = await studioProjectRevisionId(project);
  if (refs.some(r => r.projectId !== project.id || r.revision !== revision)) throw new Error("Selection is stale.");
  const file = project.files.find(f => f.id === refs[0]!.fileId && !f.unloaded);
  if (!file) throw new Error("Source unavailable.");
  const map = mapVisualHtml(file.content, refs[0]!);
  const targets = refs.map(r => map.refs.get(r.key)).filter((r): r is VisualRef => !!r).sort((a,b) => a.start-b.start);
  if (targets.length !== refs.length) throw new Error("Selection is ambiguous.");
  let start: number, end: number, replacement: string;
  if (ungroup) {
    const target = targets[0]!;
    if (targets.length !== 1 || target.tag !== "div" || Object.keys(target.attributes).length || target.endTagStart === undefined)
      throw new Error("Ungroup requires an unstyled div without attributes.");
    start = target.start; end = target.end;
    replacement = file.content.slice(target.startTagEnd, target.endTagStart);
  } else {
    if (targets.length < 2 || targets.some(t => !t.parent || t.parent !== targets[0]!.parent || t.endTagStart === undefined))
      throw new Error("Choose at least two explicit siblings.");
    const parent = map.refs.get(targets[0]!.parent!);
    if (!parent || !["div", "main", "section", "article", "aside", "header", "footer", "nav"].includes(parent.tag))
      throw new Error("This parent cannot safely contain a div.");
    for (let i=1;i<targets.length;i++) if (!/^\s*$/.test(file.content.slice(targets[i-1]!.end, targets[i]!.start)))
      throw new Error("Selected siblings must be contiguous.");
    start = targets[0]!.start; end = targets.at(-1)!.end;
    const fragment = file.content.slice(start,end);
    if (fragment.length > 20000 || /<(?:script|style|iframe|template)\b/i.test(fragment)) throw new Error("Unsupported group content.");
    replacement = "<div>" + fragment + "</div>";
  }
  const edit: SourceEdit = { fileId: file.id, start, end, expected: file.content.slice(start,end), replacement };
  const candidate = applyVisualEdits(project, [edit]);
  mapVisualHtml(candidate.files.find(f => f.id === file.id)!.content, refs[0]!);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: ungroup ? "Ungroup HTML elements" : "Group HTML elements", edits: [edit],
    impact: "Adds or removes a div. Layout, selectors and semantics may change." };
}

/** Align positioned siblings using the independent CSS translate property. */
export async function planVisualAlignment(project: SandboxProject, targets: { ref: VisualRef; x: number; y: number; width: number; height: number; position: string; translate: string }[],
  action: "left" | "top" | "center-x" | "center-y" | "distribute-x" | "distribute-y"): Promise<VisualOperation> {
  if (targets.length < (action.startsWith("distribute") ? 3 : 2) || targets.length > 50 ||
    targets.some(t => !["absolute", "relative", "fixed"].includes(t.position) || !["", "none"].includes(t.translate) ||
      t.ref.fileId !== targets[0]!.ref.fileId || t.ref.parent !== targets[0]!.ref.parent || t.ref.syntax === "jsx"))
    throw new Error("Alignment requires positioned siblings with no existing translate.");
  const horizontal = ["left", "center-x", "distribute-x"].includes(action);
  const coord = (t: typeof targets[number]) => horizontal ? t.x : t.y;
  const size = (t: typeof targets[number]) => horizontal ? t.width : t.height;
  const start = Math.min(...targets.map(coord)), end = Math.max(...targets.map(t => coord(t) + size(t)));
  const sorted = [...targets].sort((a,b) => coord(a) - coord(b));
  const gap = (end - start - sorted.reduce((n,t) => n + size(t), 0)) / Math.max(1, sorted.length - 1);
  let cursor = start;
  const plans: VisualOperation[] = [];
  for (const t of sorted) {
    const dest = action.startsWith("distribute") ? cursor : action.startsWith("center") ? (start + end - size(t)) / 2 : start;
    const delta = Math.round((dest - coord(t)) * 100) / 100;
    cursor += size(t) + gap;
    if (!delta) continue;
    const value = horizontal ? delta + "px 0px" : "0px " + delta + "px";
    plans.push(await planVisualEdit(project, t.ref, { kind: "inline", property: "translate", value }));
  }
  if (!plans.length) throw new Error("Selection is already aligned.");
  const edits = plans.flatMap(p => p.edits);
  applyVisualEdits(project, edits);
  return { ...plans[0]!, id: crypto.randomUUID(), description: "Align positioned selection", edits,
    impact: "Changes CSS translate on positioned siblings. Existing transforms are preserved." };
}

/** Paste an authored sibling from the internal clipboard after a validated target. */
export async function planVisualPaste(project: SandboxProject, source: VisualRef, target: VisualRef): Promise<VisualOperation> {
  const revision = await studioProjectRevisionId(project);
  if ([source, target].some(r => r.projectId !== project.id || r.revision !== revision || r.syntax === "jsx"))
    throw new Error("Copy and paste requires current HTML or SVG source.");
  if ((source.syntax === "svg") !== (target.syntax === "svg")) throw new Error("Choose a target in the same namespace.");
  const resolve = (ref: VisualRef) => {
    const file = project.files.find(f => f.id === ref.fileId && f.name === ref.path && !f.unloaded);
    if (!file) throw new Error("Source unavailable.");
    const mapped = mapVisualHtml(file.content, ref).refs.get(ref.key);
    if (!mapped || mapped.start !== ref.start || mapped.end !== ref.end) throw new Error("Source mapping changed.");
    return { file, ref: mapped };
  };
  const from = resolve(source), to = resolve(target);
  const fragment = from.file.content.slice(from.ref.start, from.ref.end);
  if (fragment.length > 20000 || /<(?:script|style|iframe|template)\b/i.test(fragment)) throw new Error("Unsupported copied content.");
  const edit: SourceEdit = { fileId: to.file.id, start: to.ref.end, end: to.ref.end, expected: "", replacement: fragment };
  const candidate = applyVisualEdits(project, [edit]);
  mapVisualHtml(candidate.files.find(f => f.id === to.file.id)!.content, target);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Paste authored element", edits: [edit], impact: "Adds a sibling with its original attributes. IDs and event behavior may be duplicated." };
}

/** Plan two dimensions as one source transaction, remapping after the first edit. */
export async function planVisualDimensions(project: SandboxProject, ref: VisualRef, width: string, height: string): Promise<VisualOperation> {
  const first = await planVisualEdit(project, ref, { kind: "inline", property: "width", value: width });
  const intermediate = applyVisualEdits(project, first.edits);
  const file = intermediate.files.find(f => f.id === ref.fileId)!;
  const revision = await studioProjectRevisionId(intermediate);
  let nextRef: VisualRef | undefined;
  if (ref.syntax === "jsx") {
    const { mapVisualJsx } = await import("./jsx");
    nextRef = [...mapVisualJsx(file.content, ref.path, ref.fileId, { ...ref, revision }, Number(ref.key)).entries.values()]
      .find(e => e.ref.start === ref.start)?.ref;
  } else nextRef = [...mapVisualHtml(file.content, { ...ref, revision }).refs.values()].find(r => r.start === ref.start);
  if (!nextRef) throw new Error("Selection could not be remapped.");
  const second = await planVisualEdit(intermediate, nextRef, { kind: "inline", property: "height", value: height });
  const final = applyVisualEdits(intermediate, second.edits).files.find(f => f.id === ref.fileId)!.content;
  const before = project.files.find(f => f.id === ref.fileId)!.content;
  let start = 0, end = before.length, tail = final.length;
  while (start < end && start < tail && before[start] === final[start]) start++;
  while (end > start && tail > start && before[end - 1] === final[tail - 1]) { end--; tail--; }
  return { ...first, id: crypto.randomUUID(), description: "Visual dimensions edit",
    impact: "Sets inline dimensions. This may override responsive styles from the cascade.",
    edits: [{ fileId: ref.fileId, start, end, expected: before.slice(start,end), replacement: final.slice(start,tail) }] };
}
