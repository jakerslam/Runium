import postcss from "postcss";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { type SourceEdit, type VisualOperation } from "./operations";

export type VisualToken = { name: string; value: string; fileId: string; path: string; aliases: string[] };
const tokenName = /^--[a-zA-Z_][a-zA-Z0-9_-]*$/;
const aliasPattern = /var\(\s*(--[a-zA-Z_][a-zA-Z0-9_-]*)\s*(?=[,)])/gi;
const aliases = (value: string) => [...value.matchAll(aliasPattern)].map(match => match[1]!);
const cssFiles = (project: SandboxProject) => project.files.filter(file => /\.css$/i.test(file.name) && !file.unloaded && file.content.length <= 500_000);

/** Inventory of unambiguous global CSS custom properties. Scoped definitions are excluded. */
export function visualTokens(project: SandboxProject): VisualToken[] {
  const definitions = new Map<string, { token: VisualToken; global: boolean }[]>();
  for (const file of cssFiles(project)) {
    try {
      postcss.parse(file.content).walkDecls(decl => {
        if (!tokenName.test(decl.prop)) return;
        const list = definitions.get(decl.prop) ?? [];
        const global = decl.parent?.type === "rule" && decl.parent.selector === ":root" &&
          decl.parent.parent?.type === "root" && !decl.important;
        list.push({ token: { name: decl.prop, value: decl.value, fileId: file.id, path: file.name, aliases: aliases(decl.value) }, global });
        definitions.set(decl.prop, list);
      });
    } catch { /* Invalid stylesheets are not editable. */ }
  }
  return [...definitions.values()].flatMap(list => list.length === 1 && list[0]!.global ? [list[0]!.token] : []);
}

function validateValue(value: string) {
  if (!value || value.length > 150 || /[;{}<>"'\\]|\/\*|!important|url\s*\(/i.test(value)) throw new Error("Unsupported token value.");
  const root = postcss.parse(":root { --value: " + value + "; }");
  if (root.nodes.length !== 1 || root.nodes[0]?.type !== "rule" || root.nodes[0].nodes.length !== 1 ||
      root.nodes[0].nodes[0]?.type !== "decl") throw new Error("Unsupported token value.");
}

function validateGraph(tokens: VisualToken[], name: string, value: string) {
  const values = new Map(tokens.map(t => [t.name, t.name === name ? value : t.value]));
  const graph = new Map(tokens.map(t => [t.name, t.name === name ? aliases(value) : t.aliases]));
  const visiting = new Set<string>(), visited = new Set<string>();
  const visit = (key: string) => {
    if (visiting.has(key)) throw new Error("Token aliases would form a circular reference.");
    if (visited.has(key)) return;
    if (!graph.has(key)) throw new Error("Alias references an unavailable or scoped token: " + key);
    const current = values.get(key)!;
    validateValue(current);
    if ((current.match(/var\(/gi) ?? []).length !== graph.get(key)!.length)
      throw new Error("Complex token aliases are unsupported.");
    visiting.add(key);
    for (const next of graph.get(key)!) visit(next);
    visiting.delete(key); visited.add(key);
  };
  visit(name);
}

/** Plan an explicitly acknowledged shared token value change. No source is persisted here. */
export async function planVisualTokenValue(project: SandboxProject, revision: string, name: string, value: string, acknowledgeShared: boolean): Promise<VisualOperation> {
  if (await studioProjectRevisionId(project) !== revision) throw new Error("Project changed; reload the token inventory.");
  if (!acknowledgeShared) throw new Error("Acknowledge the shared token impact.");
  validateValue(value);
  const tokens = visualTokens(project), token = tokens.find(t => t.name === name);
  if (!token) throw new Error("Token is missing or ambiguous.");
  validateGraph(tokens, name, value);
  const file = project.files.find(f => f.id === token.fileId)!;
  let edit: SourceEdit | undefined;
  postcss.parse(file.content).walkDecls(name, decl => {
    const start = decl.source?.start?.offset, end = decl.source?.end?.offset;
    if (start === undefined || end === undefined || decl.important) throw new Error("Token source unavailable.");
    const raw = file.content.slice(start, end);
    const match = /^([\w-]+\s*:\s*)([^;]*?)(\s*;?\s*)$/.exec(raw);
    if (!match || match[2] !== decl.value) throw new Error("Token source cannot be safely isolated.");
    edit = { fileId: file.id, start: start + match[1]!.length, end: start + match[1]!.length + match[2]!.length,
      expected: match[2]!, replacement: value };
  });
  if (!edit) throw new Error("Token source unavailable.");
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Update design token " + name, edits: [edit], impact: "Changes all uses of " + name };
}

/** Rename only when every textual reference can be isolated in ordinary CSS declarations.
 * References in other source files, comments, strings, escapes and scoped definitions block the operation.
 */
export async function planVisualTokenRename(project: SandboxProject, revision: string, name: string, next: string, acknowledgeShared: boolean): Promise<VisualOperation> {
  if (await studioProjectRevisionId(project) !== revision) throw new Error("Project changed; reload the token inventory.");
  if (!acknowledgeShared) throw new Error("Acknowledge the shared token impact.");
  if (!tokenName.test(name) || !tokenName.test(next) || name === next || next.length > 100) throw new Error("Invalid token name.");
  const token = visualTokens(project).find(t => t.name === name);
  if (!token) throw new Error("Token is missing or ambiguous.");
  const edits: SourceEdit[] = [];
  const occurrences = (source: string, needle: string) => {
    const result: number[] = [];
    for (let i = source.indexOf(needle); i !== -1; i = source.indexOf(needle, i + needle.length)) {
      if (!/[a-zA-Z0-9_-]/.test(source[i + needle.length] ?? "")) result.push(i);
    }
    return result;
  };
  for (const file of project.files) {
    if (file.unloaded) throw new Error("Load all source files before renaming a shared token.");
    if (file.content.startsWith("data:")) continue;
    if (occurrences(file.content, next).length) throw new Error("The new token name already exists.");
    const positions = occurrences(file.content, name);
    if (!positions.length) continue;
    if (!/\.css$/i.test(file.name) || file.content.length > 500_000) throw new Error("Token is referenced outside supported CSS.");
    const allowed = new Set<number>();
    const root = postcss.parse(file.content);
    root.walkDecls(decl => {
      const start = decl.source?.start?.offset, end = decl.source?.end?.offset;
      if (start === undefined || end === undefined) return;
      const raw = file.content.slice(start, end);
      if (/[\\'"]|\/\*/.test(raw)) return;
      if (decl.prop === name && file.id === token.fileId && decl.parent?.type === "rule" &&
          decl.parent.selector === ":root" && decl.parent.parent?.type === "root") allowed.add(start);
      const colon = raw.indexOf(":");
      if (colon < 0) return;
      for (const match of raw.slice(colon + 1).matchAll(aliasPattern)) {
        if (match[1] === name) allowed.add(start + colon + 1 + match.index! + match[0].indexOf(name));
      }
    });
    if (positions.some(pos => !allowed.has(pos))) throw new Error("Token has an unsupported or ambiguous reference.");
    for (const start of positions) edits.push({ fileId: file.id, start, end: start + name.length, expected: name, replacement: next });
  }
  if (!edits.length || edits.length > 100) throw new Error("Unsupported number of token references.");
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Rename design token " + name, edits, impact: "Renames the shared token and its supported CSS references" };
}

/** Bind an authored HTML element to a token in a linked stylesheet. */
export async function planVisualTokenBinding(
  project: SandboxProject, ref: import("./html").VisualRef, property: string, name: string
): Promise<VisualOperation> {
  const { isLinkedVisualStylesheet, mapVisualHtml, resolveVisualRef } = await import("./html");
  const { visualProperties } = await import("./properties");
  const { applyVisualEdits } = await import("./operations");
  const revision = await studioProjectRevisionId(project);
  if (ref.projectId !== project.id || ref.revision !== revision) throw new Error("Project changed; select the element again.");
  if (ref.syntax || !/\.html?$/i.test(ref.path)) throw new Error("Token binding is currently supported for authored HTML only.");
  if (!(visualProperties as readonly string[]).includes(property)) throw new Error("Unsupported token property.");
  const tokens = visualTokens(project), token = tokens.find(t => t.name === name);
  const html = project.files.find(f => f.id === ref.fileId && f.name === ref.path && !f.unloaded);
  if (!token || !html || !isLinkedVisualStylesheet(html.content, html.name, token.path))
    throw new Error("Select a token from a linked stylesheet.");
  validateGraph(tokens, name, token.value);
  const target = resolveVisualRef(mapVisualHtml(html.content, ref), ref.key, ref.buildId, revision);
  const source = html.content, style = target.attributes.style, value = "var(" + name + ")";
  let edit: SourceEdit;
  if (!style) {
    const pos = target.startTagEnd - (source.slice(target.startTagEnd - 2, target.startTagEnd) === "/>" ? 2 : 1);
    edit = { fileId: html.id, start: pos, end: pos, expected: "", replacement: ' style="' + property + ": " + value + ';"' };
  } else {
    const raw = source.slice(style.start, style.end);
    const match = /^(style\s*=\s*)(["'])([\s\S]*)\2$/i.exec(raw);
    if (!match || /[&<>]/.test(match[3]!)) throw new Error("Encoded or unquoted inline styles are unsupported.");
    const body = match[3]!, start = style.start + match[1]!.length + 1;
    const root = postcss.parse(body);
    const declarations = root.nodes.filter(n => n.type === "decl" && n.prop.toLowerCase() === property);
    if (declarations.length > 1) throw new Error("Inline declaration is ambiguous.");
    const decl = declarations[0];
    if (decl?.type === "decl") {
      const offset = decl.source?.start?.offset, end = decl.source?.end?.offset;
      if (decl.important || offset === undefined || end === undefined) throw new Error("Complex inline declaration is unsupported.");
      const parts = /^([\w-]+\s*:\s*)([^;]*?)(\s*;?\s*)$/.exec(body.slice(offset, end));
      if (!parts || parts[2] !== decl.value) throw new Error("Inline declaration cannot be isolated.");
      const from = start + offset + parts[1]!.length;
      edit = { fileId: html.id, start: from, end: from + decl.value.length, expected: decl.value, replacement: value };
    } else {
      const pos = start + body.length;
      edit = { fileId: html.id, start: pos, end: pos, expected: "", replacement: (body.trim() && !body.trimEnd().endsWith(";") ? ";" : "") + " " + property + ": " + value + ";" };
    }
  }
  mapVisualHtml(applyVisualEdits(project, [edit]).files.find(f => f.id === html.id)!.content, ref);
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Bind " + property + " to " + name, edits: [edit], impact: "Selected element uses shared token " + name };
}

export type VisualTokenUsage = { fileId: string; path: string; selector: string; property: string; value: string };
/** Authored CSS references only. Runtime, inline and script references are not inferred. */
export function visualTokenUsages(project: SandboxProject, name: string): VisualTokenUsage[] {
  if (!tokenName.test(name)) return [];
  const usages: VisualTokenUsage[] = [];
  for (const file of cssFiles(project)) {
    try {
      postcss.parse(file.content).walkDecls(decl => {
        if (!aliases(decl.value).includes(name) || decl.parent?.type !== "rule") return;
        usages.push({ fileId: file.id, path: file.name, selector: decl.parent.selector, property: decl.prop, value: decl.value });
      });
    } catch { /* Invalid stylesheets are not inventoried. */ }
  }
  return usages;
}
