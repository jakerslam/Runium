import postcss from "postcss";
import { visualProperties } from "./properties";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { isLinkedVisualStylesheet, mapVisualHtml, resolveVisualRef, type VisualRef } from "./html";

export type SourceEdit = { fileId: string; start: number; end: number; expected: string; replacement: string };
export type VisualOperation = { id: string; projectId: string; baseRevision: string; origin: "visual-dev"; description: string; edits: SourceEdit[]; impact: string; createDocument?: { id: string; name: string; content: string } };
export type VisualRequest =
  | { kind: "text"; value: string }
  | { kind: "attribute"; name: "title" | "aria-label" | "class"; value: string | null }
  | { kind: "inline"; property: string; value: string }
  | { kind: "svg"; name: string; value: string }
  | { kind: "shape"; shape: "rectangle" | "rounded" | "ellipse" | "circle" | "line" | "arrow" | "polygon" | "star" | "text" }
  | { kind: "duplicate" }
  | { kind: "delete" }
  | { kind: "move"; direction: "up" | "down" }
  | { kind: "insert"; tag: "p" | "h2" | "section" | "button" | "rectangle" | "ellipse"; text: string }
  | { kind: "css"; fileId: string; selector: string; property: string; value: string; acknowledgeShared: boolean; media?: string };

const properties = new Set<string>(visualProperties);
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
  if (!file) throw new Error("Source is unavailable.");
  if (ref.syntax === "jsx") {
    const { planJsxEdit } = await import("./jsx");
    const edits = planJsxEdit(file.content, ref, request);
    const candidate = applyVisualEdits(project, edits);
    const { mapVisualJsx } = await import("./jsx");
    mapVisualJsx(candidate.files.find(f => f.id === file.id)!.content, ref.path, ref.fileId, ref, Number(ref.key));
    return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
      description: "Visual JSX " + request.kind + " edit", edits, impact: "Edits the JSX definition and all of its rendered instances" };
  }
  if (!/\.(?:html?|svg)$/i.test(file.name)) throw new Error("HTML or SVG source is unavailable.");
  const map = mapVisualHtml(file.content, ref);
  const target = resolveVisualRef(map, ref.key, ref.buildId, revision);
  const source = file.content;
  let changes: SourceEdit[] = [], impact = "Selected element";
  if (request.kind === "svg") {
    const allowed: Record<string, readonly string[]> = {
      text: ["x", "y", "fill", "stroke", "stroke-width", "opacity", "transform", "font-size"],
      svg: ["width", "height", "viewBox"], g: ["transform"], rect: ["x", "y", "width", "height", "rx", "ry", "fill", "stroke", "stroke-width", "opacity", "transform"],
      circle: ["cx", "cy", "r", "fill", "stroke", "stroke-width", "opacity", "transform"],
      ellipse: ["cx", "cy", "rx", "ry", "fill", "stroke", "stroke-width", "opacity", "transform"],
      line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width", "opacity", "transform"],
      polygon: ["points", "fill", "stroke", "stroke-width", "opacity", "transform"],
      polyline: ["points", "fill", "stroke", "stroke-width", "opacity", "transform"],
      path: ["d", "fill", "stroke", "stroke-width", "opacity", "transform"],
    };
    if (target.syntax !== "svg" || !allowed[target.tag]?.includes(request.name) || request.value.length > 1000 ||
      !(["fill", "stroke"].includes(request.name) ? /^(?:none|#[0-9a-f]{3,8}|[a-z]+)$/i :
        request.name === "transform" ? /^\s*(?:(?:translate|rotate|scale|matrix)\([\d., +\-]+\)\s*)+$/ :
        request.name === "d" ? /^[MmLlHhVvCcSsQqTtAaZz0-9., +\-]+$/ : /^[\d., +\-]+$/).test(request.value))
      throw new Error("Unsupported SVG attribute or value.");
    const attr = target.attributes[request.name];
    if (attr) changes = [edit(file.id, source, attr.start, attr.end, request.name + '="' + request.value + '"')];
    else {
      const pos = target.startTagEnd - (source.slice(target.startTagEnd - 2, target.startTagEnd) === "/>" ? 2 : 1);
      changes = [edit(file.id, source, pos, pos, " " + request.name + '="' + request.value + '"')];
    }
  } else if (request.kind === "shape") {
    const svgContainer = target.syntax === "svg" && ["svg", "g"].includes(target.tag);
    if ((!svgContainer && (target.syntax === "svg" || !["div", "main", "section", "article", "aside", "header", "footer", "nav"].includes(target.tag))) || target.endTagStart === undefined)
      throw new Error("Select an authored HTML container or SVG group to insert a shape.");
    const shapes = {
      rectangle: '<rect x="4" y="4" width="112" height="72" fill="#c99140"/>',
      rounded: '<rect x="4" y="4" width="112" height="72" rx="12" fill="#c99140"/>',
      ellipse: '<ellipse cx="60" cy="40" rx="56" ry="36" fill="#c99140"/>',
      circle: '<circle cx="60" cy="40" r="36" fill="#c99140"/>',
      line: '<line x1="4" y1="40" x2="116" y2="40" stroke="#c99140" stroke-width="3"/>',
      arrow: '<path d="M4 40 H108 M96 28 L108 40 L96 52" fill="none" stroke="#c99140" stroke-width="3"/>',
      polygon: '<polygon points="60,4 116,76 4,76" fill="#c99140"/>',
      star: '<polygon points="60,4 72,28 100,32 80,50 85,76 60,62 35,76 40,50 20,32 48,28" fill="#c99140"/>',
      text: '<text x="8" y="48" fill="#c99140" font-size="24">Text</text>',
    };
    if (!(request.shape in shapes)) throw new Error("Unsupported shape.");
    const shape = svgContainer ? shapes[request.shape] : '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80">' + shapes[request.shape] + "</svg>";
    changes = [edit(file.id, source, target.endTagStart, target.endTagStart, shape)];
    impact = "Inserts an SVG shape into the selected container";
  } else if (request.kind === "text") {
    if (!target.text || request.value.length > 10000) throw new Error("Only simple static text can be edited.");
    changes = [edit(file.id, source, target.text.start, target.text.end, escapeText(request.value))];
  } else if (request.kind === "duplicate") {
    if (target.syntax === "svg" && target.tag !== "svg") {
      const fragment = source.slice(target.start, target.end);
      if (/\bid\s*=/i.test(fragment) || fragment.length > 10000) throw new Error("Cannot duplicate this SVG element.");
      changes = [edit(file.id, source, target.end, target.end, fragment)];
      impact = "Duplicates an SVG element";
    } else {
    if (target.children.length || !target.text || target.end <= target.start) throw new Error("Only simple text elements can be duplicated.");
    const fragment = source.slice(target.start, target.end);
    if (/\bid\s*=/i.test(fragment)) throw new Error("Cannot duplicate an element with an ID.");
    changes = [edit(file.id, source, target.end, target.end, fragment)];
    impact = "Adds a sibling; event and selector behavior may change";
    }
  } else if (request.kind === "delete" || request.kind === "move" || request.kind === "insert") {
    const fragment = source.slice(target.start, target.end);
    if (fragment.length > 10000) throw new Error("This element exceeds the structural edit limit.");
    if (target.syntax === "svg" && request.kind === "delete" && /\/>$/.test(fragment)) {
      changes = [edit(file.id, source, target.start, target.end, "")];
      impact = "Removes an SVG element";
    } else {
    if (target.endTagStart === undefined || !/^[a-z][a-z0-9-]*$/.test(target.tag) || !new RegExp("</" + target.tag + "\\s*>$", "i").test(fragment) || /<(?:script|style|iframe|template)\b/i.test(fragment))
      throw new Error("This element has no safe explicit closing tag or contains executable content.");
    if (request.kind === "delete") {
      changes = [edit(file.id, source, target.start, target.end, "")];
      impact = "Removes the selected element and its contents";
    } else if (request.kind === "insert") {
      if (!["p", "h2", "section", "button", "rectangle", "ellipse"].includes(request.tag) || request.text.length > 1000 ||
        !["div", "main", "section", "article", "aside", "header", "footer", "nav"].includes(target.tag))
        throw new Error("Choose a supported container for insertion.");
      const pos = target.endTagStart;
      const fragment = request.tag === "rectangle" || request.tag === "ellipse"
        ? '<div style="width: 120px; height: 120px; background-color: #d49b45;' + (request.tag === "ellipse" ? ' border-radius: 50%;' : '') + '"></div>'
        : "<" + request.tag + ">" + escapeText(request.text) + "</" + request.tag + ">";
      changes = [edit(file.id, source, pos, pos, fragment)];
      impact = "Adds an element inside the selected container";
    } else {
      const siblings = target.parent ? map.refs.get(target.parent)?.children ?? [] : [];
      const index = siblings.indexOf(target.key);
      const other = map.refs.get(siblings[index + (request.direction === "up" ? -1 : 1)] ?? "");
      if (!other || other.endTagStart === undefined || !/^[a-z][a-z0-9-]*$/.test(other.tag) || !new RegExp("</" + other.tag + "\\s*>$", "i").test(source.slice(other.start, other.end)))
        throw new Error("No supported adjacent sibling.");
      const first = other.start < target.start ? other : target;
      const last = first === target ? other : target;
      const gap = source.slice(first.end, last.start);
      if (last.end - first.start > 20000 || !/^\s*$/.test(gap) || /<(?:script|style|iframe|template)\b/i.test(source.slice(first.start, last.end)))
        throw new Error("Sibling source contains intervening content.");
      changes = [edit(file.id, source, first.start, last.end, source.slice(last.start, last.end) + gap + source.slice(first.start, first.end))];
      impact = "Reorders adjacent authored siblings";
    }
    }
  } else if (request.kind === "inline") {
    if (!properties.has(request.property) || !request.value || request.value.length > 150 ||
      /[;{}<>"'&]|\/\*/.test(request.value) || /var\s*\(/i.test(request.value) ||
      typeof CSS !== "undefined" && !CSS.supports(request.property, request.value)) throw new Error("Unsupported CSS value.");
    const range = target.attributes.style;
    if (!range) {
      const pos = target.startTagEnd - (source.slice(target.startTagEnd - 2, target.startTagEnd) === "/>" ? 2 : 1);
      changes = [edit(file.id, source, pos, pos, ` style="${request.property}: ${request.value};"`)];
    } else {
      const raw = source.slice(range.start, range.end);
      const match = /^(style\s*=\s*)(["'])([\s\S]*)\2$/i.exec(raw);
      if (!match || /&/.test(match[3]!)) throw new Error("Encoded or unquoted inline styles are unsupported.");
      const body = match[3]!;
      const root = postcss.parse(body);
      const declarations = root.nodes.filter(n => n.type === "decl" && n.prop.toLowerCase() === request.property);
      if (declarations.length > 1) throw new Error("Inline declaration is ambiguous.");
      const start = range.start + match[1]!.length + 1;
      const decl = declarations[0];
      if (decl?.type === "decl") {
        if (decl.important || /var\s*\(/i.test(decl.value) || !decl.source?.start || !decl.source.end) throw new Error("Complex inline declaration is unsupported.");
        const offset = decl.source.start.offset!;
        const rawDecl = body.slice(offset, decl.source.end.offset!);
        const parts = /^([\w-]+\s*:\s*)([^;]*?)(\s*;?\s*)$/.exec(rawDecl);
        if (!parts || parts[2] !== decl.value) throw new Error("Inline declaration cannot be isolated.");
        changes = [edit(file.id, source, start + offset + parts[1]!.length, start + offset + parts[1]!.length + parts[2]!.length, request.value)];
      } else {
        changes = [edit(file.id, source, start + body.length, start + body.length, (body.trim() && !body.trimEnd().endsWith(";") ? ";" : "") + ` ${request.property}: ${request.value};`)];
      }
    }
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
    if (!css || !isLinkedVisualStylesheet(source, file.name, css.name) || css.content.length > 500000 || !properties.has(request.property) || !request.acknowledgeShared) throw new Error("Select an authored CSS rule and acknowledge its shared impact.");
    if (!request.value || request.value.length > 150 || /[;{}<>]|\/\*/.test(request.value) || /var\s*\(/i.test(request.value)) throw new Error("Unsupported CSS value.");
    if (typeof CSS !== "undefined" && !CSS.supports(request.property, request.value)) throw new Error("Invalid CSS value.");
    if (!/^(?:#[\w-]+|\.[\w-]+|[a-z][\w-]*)$/.test(request.selector)) throw new Error("Only simple selectors are supported.");
    // Match the authored start tag, never a computed value or a runtime-supplied selector alone.
    const matches = request.selector[0] === "#" ? target.attributeValues.id === request.selector.slice(1)
      : request.selector[0] === "." ? (target.attributeValues.class ?? "").split(/\s+/).includes(request.selector.slice(1)) : target.tag === request.selector;
    if (!matches) throw new Error("Selected source does not match the requested selector.");
    const root = postcss.parse(css.content);
    const rules: import("postcss").Rule[] = [];
    root.walkRules(rule => {
      const media = rule.parent?.type === "atrule" && rule.parent.name === "media" && rule.parent.parent?.type === "root" ? rule.parent.params : undefined;
      if (rule.selector === request.selector && (request.media ? media === request.media : rule.parent?.type === "root")) rules.push(rule);
    });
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

export type VisualStyleRule = { fileId: string; path: string; selector: string; property: string; value: string; media?: string };

/** Lists explicit rules matching the authored element. Computed values may differ. */
export function visualStyleRules(project: SandboxProject, ref: VisualRef): VisualStyleRule[] {
  const html = project.files.find(f => f.id === ref.fileId && f.name === ref.path && !f.unloaded);
  if (!html) return [];
  const result: VisualStyleRule[] = [];
  for (const file of project.files) {
    if (file.unloaded || !/\.css$/i.test(file.name) || file.content.length > 500000 || !isLinkedVisualStylesheet(html.content, html.name, file.name)) continue;
    try {
      const root = postcss.parse(file.content);
      const counts = new Map<string, number>();
      const scope = (rule: import("postcss").Rule) => rule.parent?.type === "root" ? "" :
        rule.parent?.type === "atrule" && rule.parent.name === "media" && rule.parent.parent?.type === "root" ? rule.parent.params : null;
      root.walkRules(rule => { const media = scope(rule); if (media !== null) { const key = media + "|" + rule.selector; counts.set(key, (counts.get(key) ?? 0) + 1); } });
      root.walkRules(rule => {
        const selector = rule.selector;
        const media = scope(rule);
        if (media === null || counts.get(media + "|" + selector) !== 1 || !/^(?:#[\w-]+|\.[\w-]+|[a-z][\w-]*)$/.test(selector)) return;
        const matches = selector[0] === "#" ? ref.attributeValues.id === selector.slice(1)
          : selector[0] === "." ? (ref.attributeValues.class ?? "").split(/\s+/).includes(selector.slice(1)) : ref.tag === selector;
        if (!matches) return;
        const declarations = rule.nodes.filter(n => n.type === "decl");
        for (const decl of declarations) {
          if (decl.type !== "decl" || decl.important || !properties.has(decl.prop) || declarations.filter(d => d.type === "decl" && d.prop === decl.prop).length !== 1) continue;
          result.push({ fileId: file.id, path: file.name, selector, property: decl.prop, value: decl.value, ...(media ? { media } : {}) });
        }
      });
    } catch { /* Invalid stylesheets remain available in source view. */ }
  }
  return result;
}
