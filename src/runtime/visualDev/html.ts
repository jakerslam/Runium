import { parse, type DefaultTreeAdapterTypes as H } from "parse5";

export const VISUAL_ATTRIBUTE = "data-runium-visual-ref";
export const MAX_VISUAL_SOURCE = 500_000;
export type VisualRef = {
  syntax?: "jsx" | "svg";
  projectId: string; fileId: string; path: string; revision: string; buildId: string;
  key: string; tag: string; start: number; end: number;
  startTagEnd: number; endTagStart?: number; attributeValues: Record<string, string>; attributes: Record<string, { start: number; end: number }>;
  parent?: string; children: string[]; text?: { start: number; end: number };
};
export type VisualMap = { source: string; refs: Map<string, VisualRef>; instrumented: string };

export function mapVisualHtml(source: string, context: Pick<VisualRef, "projectId" | "fileId" | "path" | "revision" | "buildId">): VisualMap {
  if (source.length > MAX_VISUAL_SOURCE) throw new Error("HTML exceeds visual mapping limit.");
  const errors: string[] = [];
  const root = parse(source, { sourceCodeLocationInfo: true, onParseError: error => {
    if (error.code === "duplicate-attribute") errors.push(error.code);
  } });
  if (errors.length) throw new Error("Duplicate HTML attributes make mapping ambiguous.");
  const refs = new Map<string, VisualRef>();
  const inserts: { offset: number; value: string }[] = [];
  const visit = (node: H.Node, parent?: VisualRef, depth = 0) => {
    if (depth > 256) throw new Error("HTML exceeds visual nesting limit.");
    if (!("tagName" in node)) {
      if ("childNodes" in node) node.childNodes.forEach(child => visit(child, parent, depth + 1));
      return;
    }
    const loc = node.sourceCodeLocation;
    // Browser-created nodes, foreign content and executable text are never editable.
    const svg = node.namespaceURI === "http://www.w3.org/2000/svg";
    if ((node.namespaceURI !== "http://www.w3.org/1999/xhtml" && !svg) ||
      (svg && !["svg", "g", "rect", "circle", "ellipse", "line", "polygon", "polyline", "path", "text"].includes(node.tagName)) ||
      ["script", "style", "template", "noscript", "iframe"].includes(node.tagName)) return;
    if (node.attrs.some(attr => attr.name === VISUAL_ATTRIBUTE)) throw new Error("Visual instrumentation attribute collision.");
    let current = parent;
    if (loc?.startTag && !["html", "head", "body", "title", "meta", "link"].includes(node.tagName)) {
      if (refs.size >= 5000) throw new Error("HTML exceeds visual element limit.");
      const key = String(loc.startTag.startOffset);
      if (refs.has(key)) throw new Error("Reconstructed HTML elements have ambiguous source locations.");
      const ref: VisualRef = { projectId: context.projectId, fileId: context.fileId, path: context.path,
        revision: context.revision, buildId: context.buildId, ...(svg ? { syntax: "svg" as const } : {}), key, tag: node.tagName, start: loc.startOffset, end: loc.endOffset, startTagEnd: loc.startTag.endOffset, endTagStart: loc.endTag?.startOffset, attributeValues: Object.fromEntries(node.attrs.map(attr => [attr.name, attr.value])),
        attributes: Object.fromEntries(Object.entries(loc.attrs ?? {}).map(([name, range]) => [node.attrs.find(attr => attr.name.toLowerCase() === name.toLowerCase())?.name ?? name, { start: range.startOffset, end: range.endOffset }])),
        parent: parent?.key, children: [] };
      const children = node.childNodes;
      if (loc.endTag && children.length === 1 && "value" in children[0]! && children[0].nodeName === "#text") {
        const textLoc = children[0].sourceCodeLocation;
        if (textLoc) ref.text = { start: textLoc.startOffset, end: textLoc.endOffset };
      }
      refs.set(key, ref);
      parent?.children.push(key);
      const tagStart = loc.startTag.startOffset;
      const name = /^<[a-zA-Z][\w:-]*/.exec(source.slice(tagStart));
      if (!name) throw new Error("Unsupported HTML start tag.");
      inserts.push({ offset: tagStart + name[0].length, value: ` ${VISUAL_ATTRIBUTE}="${key}"` });
      current = ref;
    }
    node.childNodes.forEach(child => visit(child, current, depth + 1));
  };
  visit(root);
  const chunks: string[] = [];
  let cursor = 0;
  for (const item of inserts.sort((a, b) => a.offset - b.offset)) {
    chunks.push(source.slice(cursor, item.offset), item.value);
    cursor = item.offset;
  }
  chunks.push(source.slice(cursor));
  const instrumented = chunks.join("");
  return { source, refs, instrumented };
}

export function resolveVisualRef(map: VisualMap, key: string, buildId: string, revision: string): VisualRef {
  const ref = map.refs.get(key);
  if (!ref || ref.buildId !== buildId || ref.revision !== revision) throw new Error("Visual selection is stale or unmapped.");
  return ref;
}

/** Accept only an authored stylesheet link resolving inside the project. */
export function isLinkedVisualStylesheet(html: string, htmlPath: string, cssPath: string): boolean {
  const root = parse(html);
  const hasBase = (node: H.Node): boolean => ("tagName" in node && node.tagName === "base" && node.attrs.some(attr => attr.name === "href")) ||
    ("childNodes" in node && node.childNodes.some(hasBase));
  if (hasBase(root)) return false;
  const visit = (node: H.Node): boolean => {
    if ("tagName" in node && node.tagName === "link") {
      const attrs = Object.fromEntries(node.attrs.map(attr => [attr.name, attr.value]));
      if (attrs.rel?.toLowerCase().split(/\s+/).includes("stylesheet") && attrs.href && !attrs.media && !("disabled" in attrs)) {
        try {
          const url = new URL(attrs.href, "https://project.invalid/" + htmlPath);
          if (url.origin === "https://project.invalid" && !url.search && decodeURIComponent(url.pathname.slice(1)) === cssPath) return true;
        } catch { /* Invalid links cannot establish ownership. */ }
      }
    }
    return "childNodes" in node && node.childNodes.some(visit);
  };
  return visit(root);
}
