import postcss from "postcss";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, resolveVisualRef, type VisualRef } from "./html";
import { applyVisualEdits, planVisualEdit, visualStyleRules, type VisualOperation } from "./operations";

export const responsiveProperties = ["display", "flex-direction", "flex-wrap", "grid-template-columns", "gap", "width", "height",
  "min-width", "max-width", "padding", "margin", "font-size", "line-height", "text-align"] as const;
export type ResponsiveChange = {
  fileId: string; selector: string; boundary: "min-width" | "max-width"; pixels: number;
  property: string; value: string; acknowledgeShared: boolean;
};

/** Edit only a linked, explicitly matched HTML stylesheet rule. Never rewrite other media queries. */
export async function planVisualResponsive(project: SandboxProject, ref: VisualRef, change: ResponsiveChange): Promise<VisualOperation> {
  const revision = await studioProjectRevisionId(project);
  if (ref.syntax || ref.projectId !== project.id || ref.revision !== revision) throw new Error("Select a current authored HTML element.");
  if (!change.acknowledgeShared || !["min-width", "max-width"].includes(change.boundary) ||
    !Number.isSafeInteger(change.pixels) || change.pixels < 240 || change.pixels > 3840 ||
    !(responsiveProperties as readonly string[]).includes(change.property) || !change.value ||
    change.value.length > 150 || /[;{}<>"'&]|\/\*|var\s*\(/i.test(change.value) ||
    typeof CSS !== "undefined" && !CSS.supports(change.property, change.value)) throw new Error("Unsupported responsive override.");
  const html = project.files.find(f => f.id === ref.fileId && f.name === ref.path && !f.unloaded);
  if (!html) throw new Error("Source is unavailable.");
  const target = resolveVisualRef(mapVisualHtml(html.content, ref), ref.key, ref.buildId, revision);
  if (target.start !== ref.start || target.tag !== ref.tag) throw new Error("Selection mapping changed.");
  const eligible = visualStyleRules(project, target).some(r => r.fileId === change.fileId && r.selector === change.selector);
  const file = project.files.find(f => f.id === change.fileId && !f.unloaded);
  if (!eligible || !file) throw new Error("Choose a matching linked stylesheet rule.");
  const media = "(" + change.boundary + ": " + change.pixels + "px)";
  const root = postcss.parse(file.content);
  const normalize = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  const blocks = root.nodes.filter(n => n.type === "atrule" && n.name.toLowerCase() === "media" && normalize(n.params) === normalize(media));
  if (blocks.length > 1) throw new Error("This breakpoint has multiple blocks. Edit it in source.");
  const block = blocks[0];
  const rules = block?.type === "atrule" ? block.nodes?.filter(n => n.type === "rule" && n.selector === change.selector) ?? [] : [];
  if (rules.length > 1) throw new Error("This breakpoint has ambiguous matching rules.");
  if (rules[0]?.type === "rule" && rules[0].nodes.some(n => n.type === "decl" && n.prop === change.property)) {
    return planVisualEdit(project, ref, { kind: "css", fileId: file.id, selector: change.selector,
      property: change.property, value: change.value, acknowledgeShared: true, media: block?.type === "atrule" ? block.params : media });
  }
  const ruleText = change.selector + " { " + change.property + ": " + change.value + "; }";
  let at: number, replacement: string;
  if (rules[0]?.type === "rule" && rules[0].source?.end?.offset !== undefined) {
    at = rules[0].source.end.offset - 1;
    replacement = "; " + change.property + ": " + change.value + "; ";
  } else if (block?.type === "atrule" && block.source?.end?.offset !== undefined && block.nodes) {
    at = block.source.end.offset - 1;
    replacement = "\n  " + ruleText + "\n";
  } else if (!block) {
    at = file.content.length;
    replacement = (file.content.endsWith("\n") ? "" : "\n") + "\n@media " + media + " {\n  " + ruleText + "\n}\n";
  } else throw new Error("Unsupported media block.");
  const edit = { fileId: file.id, start: at, end: at, expected: "", replacement };
  const candidate = applyVisualEdits(project, [edit]);
  postcss.parse(candidate.files.find(f => f.id === file.id)!.content);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Visual responsive override", edits: [edit],
    impact: "Updates " + change.selector + " in " + file.name + " at " + media + ". All matching elements may change." };
}
