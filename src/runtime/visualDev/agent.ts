import { parse, parseFragment, type DefaultTreeAdapterTypes as H } from "parse5";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioSha256Hex } from "../codeStudioRevision";
import { mapVisualHtml, type VisualRef } from "./html";
import { visualProperties } from "./properties";

type File = SandboxProject["files"][number];
export type AgentVisualPage = { path: string; route: string; title: string; links: string[] };
export const visualFileRevision = (source: string) => studioSha256Hex(new TextEncoder().encode(source));

/** Only explicit HTML documents linked from the entry document are application pages. */
export function discoverVisualPages(files: File[], entry?: string): AgentVisualPage[] {
  const documents = new Map<string, { page: AgentVisualPage; targets: string[] }>();
  for (const file of files) {
    if (file.unloaded || !/\.html?$/i.test(file.name) || file.content.length > 500000 ||
        !/<(?:!doctype\s+html|html\b|body\b)/i.test(file.content)) continue;
    const root = parse(file.content);
    let title = "";
    const targets: string[] = [];
    const visit = (node: H.Node) => {
      if ("tagName" in node) {
        if (node.tagName === "title") title = node.childNodes.map(n => "value" in n ? n.value : "").join("").trim().slice(0, 120);
        if (node.tagName === "a") {
          const href = node.attrs.find(a => a.name === "href")?.value;
          if (href && !href.startsWith("#")) try {
            const url = new URL(href, "https://project.invalid/" + file.name);
            if (url.origin === "https://project.invalid" && !url.search) {
              const path = decodeURIComponent(url.pathname.slice(1));
              targets.push(path.endsWith("/") || !path ? path + "index.html" : path);
            }
          } catch { /* Invalid links cannot establish a page. */ }
        }
        if (["script", "style", "template"].includes(node.tagName)) return;
      }
      if ("childNodes" in node) node.childNodes.forEach(visit);
    };
    visit(root);
    documents.set(file.name, { page: { path: file.name, route: file.name === "index.html" ? "/" : "/" + file.name, title, links: [] }, targets });
  }
  const start = entry && documents.has(entry) ? entry : documents.has("index.html") ? "index.html" : undefined;
  if (!start) return [];
  const queue = [start], seen = new Set<string>(), pages: AgentVisualPage[] = [];
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i]!;
    if (seen.has(path)) continue;
    seen.add(path);
    const doc = documents.get(path);
    if (!doc) continue;
    const links = [...new Set(doc.targets.filter(target => documents.has(target)))];
    pages.push({ ...doc.page, links });
    queue.push(...links.filter(target => !seen.has(target)));
  }
  return pages;
}

const roles: Record<string, string> = { button: "button", a: "link", article: "article", main: "main", nav: "navigation", header: "banner", footer: "contentinfo", img: "img", p: "paragraph", section: "region", h1: "heading", h2: "heading", h3: "heading", h4: "heading", h5: "heading", h6: "heading" };
function label(ref: VisualRef, source: string) {
  const raw = ref.text ? source.slice(ref.text.start, ref.text.end) : "";
  // Parsing text as HTML decodes authored entities without executing markup.
  const decoded = parseFragment(raw).childNodes.map(node => "value" in node ? node.value : "").join("");
  return (ref.attributeValues["aria-label"] || ref.attributeValues.alt || decoded.replace(/\s+/g, " ").trim() || ref.attributeValues.id || "").slice(0, 120);
}
export async function inspectVisualSource(projectId: string, file: File) {
  const revision = await visualFileRevision(file.content);
  const map = mapVisualHtml(file.content, { projectId, fileId: file.id, path: file.name, revision, buildId: revision });
  return { revision, map };
}
export function visualSourceSummary(ref: VisualRef, source: string) {
  return { elementId: ref.key, tag: ref.tag, role: ref.attributeValues.role || roles[ref.tag] || "", label: label(ref, source),
    parent: ref.parent ?? null, editable: true, ownership: "html source" };
}
export function visualSourceProperties(ref: VisualRef, source: string) {
  const style: Record<string, string> = {};
  for (const declaration of (ref.attributeValues.style ?? "").split(";")) {
    const colon = declaration.indexOf(":");
    const property = declaration.slice(0, colon).trim().toLowerCase();
    if (colon > 0 && (visualProperties as readonly string[]).includes(property)) style[property] = declaration.slice(colon + 1).trim().slice(0, 150);
  }
  return { ...visualSourceSummary(ref, source), children: ref.children.slice(0, 50), text: ref.text ? source.slice(ref.text.start, ref.text.end).slice(0, 1000) : null,
    inlineStyles: style, ownership: { type: "html source", editable: true, path: ref.path }, rendered: false };
}
