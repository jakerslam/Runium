import { parse, parseFragment, type DefaultTreeAdapterTypes as H } from "parse5";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, resolveVisualRef, type VisualRef } from "./html";
import type { VisualOperation, SourceEdit } from "./operations";

export const visualElements = [
  ["container", "Container", "Layout"], ["section", "Section", "Layout"], ["header", "Header", "Layout"],
  ["stack", "Stack", "Layout"], ["grid", "Grid", "Layout"], ["divider", "Divider", "Layout"],
  ["heading", "Heading", "Content"], ["paragraph", "Paragraph", "Content"],
  ["image", "Image", "Content"], ["link", "Link", "Content"],
  ["button", "Button", "Interface"], ["input", "Input", "Interface"], ["label", "Label", "Interface"],
  ["card", "Card", "Interface"], ["rectangle", "Rectangle", "Graphics"],
  ["ellipse", "Ellipse", "Graphics"], ["line", "Line", "Graphics"],
  ["hero", "Hero section", "Patterns"], ["navigation", "Navigation", "Patterns"],
  ["feature-grid", "Feature grid", "Patterns"], ["footer", "Footer", "Patterns"],
] as const;
export type VisualElement = typeof visualElements[number][0];
export type Placement = "inside" | "before" | "after" | "root";
export type CreationSize = { width: number; height: number };
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function elementSource(type: VisualElement, text = "", url = ""): string {
  if (text.length > 1000 || url.length > 2000) throw new Error("Content is too long.");
  const label = (fallback: string) => escape(text || fallback);
  const safeUrl = (fallback: string) => {
    if (!url) return fallback;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !/^https?:\/\//i.test(url) ||
      !/^(?:https?:\/\/|(?:\.\.?\/)?[\w-]|#)[\w\s./?&#=%+~:@-]*$/i.test(url) || /^\s*\/\//.test(url))
      throw new Error("Use an HTTP URL or a project relative path.");
    return escape(url);
  };
  switch (type) {
    case "container": return "<div></div>";
    case "section": return '<section style="min-height: 120px; padding: 24px;"></section>';
    case "header": return '<header style="padding: 16px 24px;"></header>';
    case "stack": return '<div style="display: flex; flex-direction: column; gap: 16px;"></div>';
    case "grid": return '<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px;"></div>';
    case "divider": return "<hr>";
    case "heading": return "<h2>" + label("Heading") + "</h2>";
    case "paragraph": return "<p>" + label("Paragraph") + "</p>";
    case "image":
      if (!url.trim()) throw new Error("Choose an image URL or project path.");
      return '<img src="' + safeUrl("") + '" alt="' + label("Image") + '">';
    case "link": return '<a href="' + safeUrl("#") + '">' + label("Link") + "</a>";
    case "button": return '<button type="button">' + label("Button") + "</button>";
    case "input": return '<input type="text" aria-label="' + label("Text input") + '">';
    case "label": return "<label>" + label("Label") + "</label>";
    case "card": return '<article style="padding: 16px; border: 1px solid currentColor; border-radius: 8px;"><h2>' + label("Card") + "</h2><p>Card description</p></article>";
    case "rectangle": case "ellipse": case "line": return '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80">' +
      (type === "rectangle" ? '<rect x="4" y="4" width="112" height="72" fill="#c99140"/>' :
        type === "ellipse" ? '<ellipse cx="60" cy="40" rx="56" ry="36" fill="#c99140"/>' : '<line x1="4" y1="40" x2="116" y2="40" stroke="currentColor" stroke-width="2"/>') + "</svg>";
    case "hero": return '<section style="display: flex; flex-direction: column; align-items: flex-start; gap: 16px; padding: clamp(24px, 6vw, 80px);"><h1 style="font-size: clamp(32px, 5vw, 72px); line-height: 1.05; margin: 0;">' + label("Welcome") + '</h1><p style="font-size: 18px; line-height: 1.5; margin: 0; max-width: 60ch;">Introduce your product here.</p><button type="button" style="padding: 10px 18px; border: 1px solid currentColor; border-radius: 8px;">Get started</button></section>';
    case "navigation": return '<nav aria-label="Main navigation" style="display: flex; align-items: center; gap: 16px;"><a href="#">' + label("Home") + "</a></nav>";
    case "feature-grid": return '<section style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); gap: 16px;"><article><h2>Feature one</h2><p>Describe this feature.</p></article><article><h2>Feature two</h2><p>Describe this feature.</p></article></section>';
    case "footer": return '<footer style="padding: 16px 24px;"><p style="margin: 0;">' + label("Footer") + "</p></footer>";
    default: throw new Error("Unsupported element.");
  }
}
const containers = new Set(["div", "main", "section", "article", "aside", "header", "footer", "nav", "body"]);
// Convert only our own generated primitives, never arbitrary authored HTML.
function primitiveJsx(html: string): string {
  const render = (node: H.ChildNode): string => {
    if (node.nodeName === "#text" && "value" in node)
      return escape(node.value).replace(/\{/g, "&#123;").replace(/\}/g, "&#125;");
    if (!("tagName" in node)) return "";
    const attrs = node.attrs.map(attr => {
      const name = attr.name === "class" ? "className" : attr.name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      if (attr.name === "style") {
        const style = Object.fromEntries(attr.value.split(";").filter(s => s.includes(":")).map(s => {
          const colon = s.indexOf(":");
          return [s.slice(0, colon).trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), s.slice(colon + 1).trim()];
        }));
        return " style={" + JSON.stringify(style) + "}";
      }
      return " " + name + "={" + JSON.stringify(attr.value) + "}";
    }).join("");
    return ["img", "input", "hr", "br"].includes(node.tagName) ? "<" + node.tagName + attrs + " />" :
      "<" + node.tagName + attrs + ">" + node.childNodes.map(render).join("") + "</" + node.tagName + ">";
  };
  return parseFragment(html).childNodes.map(render).join("");
}
function bodyRange(source: string): number | null {
  const root = parse(source, { sourceCodeLocationInfo: true });
  const visit = (node: H.Node): number | null => {
    if ("tagName" in node && node.tagName === "body") return node.sourceCodeLocation?.endTag?.startOffset ?? null;
    if ("childNodes" in node) for (const child of node.childNodes) { const at = visit(child); if (at !== null) return at; }
    return null;
  };
  return visit(root);
}
export async function planVisualCreation(project: SandboxProject, fileId: string, ref: VisualRef | null,
  placement: Placement, type: VisualElement, text = "", url = "", size?: CreationSize): Promise<VisualOperation> {
  const revision = await studioProjectRevisionId(project);
  const file = project.files.find(f => f.id === fileId && !f.unloaded &&
    (ref?.syntax === "jsx" && placement !== "root" ? /\.[jt]sx$/i.test(f.name) : /\.html?$/i.test(f.name)));
  if (!file || /(^|\/)(?:\.git|\.env(?:\.|$))/.test(file.name)) throw new Error("Choose an available HTML document.");
  const source = file.content;
  let html = elementSource(type, text, url);
  if (size) {
    if (!["container", "section", "stack", "grid", "rectangle", "ellipse", "line", "card"].includes(type) ||
      ![size.width, size.height].every(n => Number.isFinite(n) && n >= 8 && n <= 3840))
      throw new Error("This element does not support the requested size.");
    const dimensions = "width: " + Math.round(size.width) + "px; height: " + Math.round(size.height) + "px;";
    const opening = /^<[^>]+>/.exec(html)?.[0];
    if (!opening) throw new Error("Invalid element.");
    const next = opening.includes('style="') ? opening.replace(/style="([^"]*)"/, (_, style: string) => 'style="' + style + " " + dimensions + '"')
      : opening.replace(/>$/, ' style="' + dimensions + '">');
    html = next + html.slice(opening.length);
  }
  const fragment = ref?.syntax === "jsx" && placement !== "root" ? primitiveJsx(html) : html;
  let at: number;
  if (placement === "root") {
    const end = bodyRange(source);
    if (end !== null) at = end;
    else if (!source.trim() || !/<!doctype\b|<\/?(?:html|head|body)\b/i.test(source)) at = source.length;
    else throw new Error("Add an explicit body to this document or select a container.");
  } else {
    if (!ref || ref.projectId !== project.id || ref.fileId !== file.id || ref.revision !== revision || ref.syntax === "svg")
      throw new Error("Select an authored HTML or JSX element.");
    let target: VisualRef;
    if (ref.syntax === "jsx") {
      const { mapVisualJsx } = await import("./jsx");
      const mapped = mapVisualJsx(source, file.name, file.id, ref, Number(ref.key));
      const found = [...mapped.entries.values()].find(entry => entry.ref.start === ref.start && entry.ref.tag === ref.tag);
      if (!found) throw new Error("JSX source mapping changed.");
      target = found.ref;
    } else {
      const map = mapVisualHtml(source, ref);
      target = resolveVisualRef(map, ref.key, ref.buildId, revision);
    }
    if (placement === "inside") {
      if (!containers.has(target.tag) || target.endTagStart === undefined) throw new Error("Select a container with a closing tag.");
      at = target.endTagStart;
    } else {
      if (target.end <= target.start || target.endTagStart === undefined && !["img", "input", "hr", "br"].includes(target.tag))
        throw new Error("This element has no safe insertion boundary.");
      at = placement === "before" ? target.start : target.end;
    }
  }
  const edit: SourceEdit = { fileId, start: at, end: at, expected: "", replacement: "\n" + fragment + "\n" };
  if (ref?.syntax === "jsx" && placement !== "root") {
    const { mapVisualJsx } = await import("./jsx");
    mapVisualJsx(source.slice(0, at) + edit.replacement + source.slice(at), file.name, file.id, ref, Number(ref.key));
  }
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Visual creation", impact: "Insert " + type + " " + placement + " in " + file.name +
      (ref?.syntax === "jsx" && placement !== "root" ? ". This changes the JSX definition and every rendered instance" : ""), edits: [edit] };
}
export async function planVisualDocument(project: SandboxProject): Promise<VisualOperation> {
  if (project.files.some(f => /\.html?$/i.test(f.name))) throw new Error("An HTML document already exists.");
  const name = ["visual.html", ...Array.from({ length: 100 }, (_, i) => "visual-" + (i + 1) + ".html")]
    .find(n => !project.files.some(f => f.name.toLowerCase() === n));
  if (!name) throw new Error("No available document name.");
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: await studioProjectRevisionId(project),
    origin: "visual-dev", description: "Create visual document", impact: "Create " + name + " and select it as the preview document",
    edits: [], createDocument: { id: crypto.randomUUID(), name,
      content: '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>My Project</title>\n</head>\n<body>\n</body>\n</html>\n' } };
}
