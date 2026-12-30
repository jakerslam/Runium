import type { SandboxProject } from "./codePlaygroundHelpers";

/** Order documents using the same preference as the shared preview. */
export function visualDocuments(project: SandboxProject) {
  const files = project.files.filter(f => !f.unloaded && !f.content.startsWith("data:"));
  const html = files.filter(f => /\.html?$/i.test(f.name));
  const svg = files.filter(f => /\.svg$/i.test(f.name));
  const explicit = [...html, ...svg].find(f => f.name === project.previewDocument);
  if (html.length) {
    const preferred = explicit ?? html.find(f => [...f.content.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].some(match => {
      try {
        const url = new URL(match[1]!, "https://project.invalid/" + f.name);
        return url.origin === "https://project.invalid" && decodeURIComponent(url.pathname.slice(1)) === project.entryFile;
      } catch { return false; }
    })) ?? html.find(f => f.name === "index.html") ?? html[0]!;
    return [preferred, ...[...html, ...svg].filter(f => f.id !== preferred.id)];
  }
  if (explicit) return [explicit, ...svg.filter(f => f.id !== explicit.id)];
  const candidates = files.filter(f => /\.[cm]?[jt]sx?$/i.test(f.name));
  const entry = candidates.find(f => f.name === project.entryFile) ??
    candidates.find(f => /(?:^|\/)(?:main|index|app)\.[jt]sx?$/i.test(f.name));
  if (!entry || project.files.some(f => f.name === "__runium_visual_preview__.html")) return svg;
  const src = entry.name.split("/").map(encodeURIComponent).join("/");
  return [{ id: "__runium_visual_document__", name: "__runium_visual_preview__.html", lang: "html" as const,
    content: '<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="./' + src + '"></script></body></html>' }, ...svg];
}
