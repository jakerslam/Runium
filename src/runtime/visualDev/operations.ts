import postcss from "postcss";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, resolveVisualRef, type VisualRef } from "./html";

export type SourceEdit = { fileId: string; start: number; end: number; expected: string; replacement: string };
export type VisualOperation = { id: string; projectId: string; baseRevision: string; origin: "visual-dev"; description: string; edits: SourceEdit[]; impact: string };
export type VisualRequest =
  | { kind: "text"; value: string }
  | { kind: "attribute"; name: "title" | "aria-label" | "class"; value: string | null }
  | { kind: "duplicate" }
  | { kind: "css"; fileId: string; selector: string; property: string; value: string; acknowledgeShared: boolean };

const properties = new Set(["color", "background-color", "font-size", "font-weight", "margin", "padding", "gap", "width", "height", "border-radius", "display", "align-items", "justify-content"]);
function edit(fileId: string, source: string, start: number, end: number, replacement: string): SourceEdit {
  return { fileId, start, end, expected: source.slice(start, end), replacement };
}
function escapeText(value: string) { return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

export function applyVisualEdits(project: SandboxProject, edits: SourceEdit[]): SandboxProject {
  if (!edits.length || edits.length > 100) throw new Error("Invalid edit count.");
  const grouped = new Map<string, SourceEdit[]>();
  for (const item of edits) {
    const file = project.files.find(f => f.id === item.fileId);
    if (!file || file.unloaded || file.content.startsWith("data:") || /(^|\/)(?:\.git|\.env(?:\.|$))/.test(file.name)) throw new Error("File is unavailable or protected.");
    if (!Number.isSafeInteger(item.start) || !Number.isSafeInteger(item.end) || item.start < 0 || item.end < item.start || item.end > file.content.length || file.content.slice(item.start, item.end) !== item.expected || item.replacement.length > 100_000) throw new Error("Source precondition failed.");
    grouped.set(item.fileId, [...grouped.get(item.fileId) ?? [], item]);
  }
  return { ...project, files: project.files.map(file => {
    const changes = grouped.get(file.id);
    if (!changes) return file;
    const sorted = [...changes].sort((a,b) => b.start - a.start || b.end - a.end);
    let previous = file.content.length + 1, content = file.content;
    for (const change of sorted) {
      if (change.end > previous || change.start === previous) throw new Error("Overlapping source edits.");
      content = content.slice(0, change.start) + change.replacement + content.slice(change.end);
      previous = change.start;
    }
    return { ...file, content };
  }) };
}

export async function planVisualEdit(project: SandboxProject, ref: VisualRef, request: VisualRequest): Promise<VisualOperation> {
  const revision = await studioProjectRevisionId(project);
  if (ref.projectId !== project.id || ref.revision !== revision) throw new Error("Project revision changed; select the element again.");
  const file = project.files.find(f => f.id === ref.fileId && f.name === ref.path && !f.unloaded);
  if (!file || !/\.html?$/i.test(file.name)) throw new Error("HTML source is unavailable.");
  const map = mapVisualHtml(file.content, ref);
  const target = resolveVisualRef(map, ref.key, ref.buildId, revision);
  const source = file.content;
  let changes: SourceEdit[] = [], impact = "Selected element";
  if (request.kind === "text") {
    if (!target.text || request.value.length > 10000) throw new Error("Only simple static text can be edited.");
    changes = [edit(file.id, source, target.text.start, target.text.end, escapeText(request.value))];
  } else if (request.kind === "duplicate") {
    if (target.children.length || !target.text || target.end <= target.start) throw new Error("Only simple text elements can be duplicated.");
    const fragment = source.slice(target.start, target.end);
    if (/\bid\s*=/i.test(fragment)) throw new Error("Cannot duplicate an element with an ID.");
    changes = [edit(file.id, source, target.end, target.end, fragment)];
    impact = "Adds a sibling; event and selector behavior may change";
  } else if (request.kind === "attribute") {
    if (!["title", "aria-label", "class"].includes(request.name) || (request.value?.length ?? 0) > 1000) throw new Error("Unsupported attribute.");
    const range = target.attributes[request.name];
    if (range) {
      const raw = source.slice(range.start, range.end);
      const match = /^([\w-]+)(\s*=\s*)(["'])([\s\S]*)\3$/.exec(raw);
      if (request.value === null) {
        let start = range.start;
        while (start > target.start && /[ \t]/.test(source[start - 1]!)) start--;
        changes = [edit(file.id, source, start, range.end, "")];
      } else if (match) {
        const quote = match[3]!;
        const escaped = escapeText(request.value).replace(quote === '"' ? /"/g : /'/g, quote === '"' ? "&quot;" : "&#39;");
        const start = range.start + match[1]!.length + match[2]!.length + 1;
        changes = [edit(file.id, source, start, start + match[4]!.length, escaped)];
      } else {
        changes = [edit(file.id, source, range.start, range.end, `${request.name}="${escapeText(request.value).replace(/"/g, "&quot;")}"`)];
      }
    } else if (request.value !== null) {
      const pos = target.startTagEnd - (source.slice(target.startTagEnd - 2, target.startTagEnd) === "/>" ? 2 : 1);
      changes = [edit(file.id, source, pos, pos, ` ${request.name}="${escapeText(request.value).replace(/"/g, "&quot;")}"`)];
    } else throw new Error("Attribute does not exist.");
  } else {
    const css = project.files.find(f => f.id === request.fileId && /\.css$/i.test(f.name) && !f.unloaded);
    if (!css || css.content.length > 500000 || !properties.has(request.property) || !request.acknowledgeShared) throw new Error("Select an authored CSS rule and acknowledge its shared impact.");
    if (!request.value || request.value.length > 150 || /[;{}<>]|\/\*/.test(request.value) || /var\s*\(/i.test(request.value)) throw new Error("Unsupported CSS value.");
    if (typeof CSS !== "undefined" && !CSS.supports(request.property, request.value)) throw new Error("Invalid CSS value.");
    if (!/^(?:#[\w-]+|\.[\w-]+|[a-z][\w-]*)$/.test(request.selector)) throw new Error("Only simple selectors are supported.");
    // Match the authored start tag, never a computed value or a runtime-supplied selector alone.
    const matches = request.selector[0] === "#" ? target.attributeValues.id === request.selector.slice(1)
      : request.selector[0] === "." ? (target.attributeValues.class ?? "").split(/\s+/).includes(request.selector.slice(1)) : target.tag === request.selector;
    if (!matches) throw new Error("Selected source does not match the requested selector.");
    const root = postcss.parse(css.content);
    const rules: import("postcss").Rule[] = [];
    root.walkRules(rule => { if (rule.selector === request.selector && rule.parent?.type === "root") rules.push(rule); });
    if (rules.length !== 1) throw new Error("Rule is ambiguous or conditional.");
    const declarations = rules[0]!.nodes.filter(n => n.type === "decl" && n.prop === request.property);
    if (declarations.length !== 1 || declarations[0]!.type !== "decl") throw new Error("Declaration is ambiguous or missing.");
    const decl = declarations[0];
    if (decl.important || decl.value.includes("/*") || !decl.source?.start || !decl.source.end) throw new Error("Important or complex declarations are unsupported.");
    const start = decl.source.start.offset!, end = decl.source.end.offset!;
    const raw = css.content.slice(start, end);
    const match = /^([\w-]+\s*:\s*)([^;]*?)(\s*;?\s*)$/.exec(raw);
    if (!match || match[2] !== decl.value) throw new Error("Declaration source cannot be safely isolated.");
    changes = [edit(css.id, css.content, start + match[1]!.length, start + match[1]!.length + match[2]!.length, request.value)];
    impact = `Shared rule ${request.selector}; other matching elements may change`;
  }
  const candidate = applyVisualEdits(project, changes);
  if (request.kind !== "css") {
    const next = candidate.files.find(f => f.id === file.id)!;
    mapVisualHtml(next.content, ref);
  }
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev", description: `Visual ${request.kind} edit`, edits: changes, impact };
}
