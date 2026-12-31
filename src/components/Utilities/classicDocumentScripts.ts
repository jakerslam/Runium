import type { SandboxProject } from "./codePlaygroundHelpers";

/** Read an HTML attribute without confusing data-src with src. */
export function scriptAttribute(attributes: string, name: "src" | "type"): string | undefined {
  for (const match of attributes.matchAll(/(?:^|\s)([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    if (match[1]?.toLowerCase() === name) return match[2] ?? match[3] ?? match[4];
  }
  return undefined;
}

/** Resolve local classic scripts in place, retaining native parser/defer/async semantics. */
export function inlineClassicDocumentScripts(html: string, page: string, files: SandboxProject["files"]): string {
  return html.replace(/<script\b([^>]*)>[\s\S]*?<\/script\s*>/gi, (tag, attributes: string) => {
    const src = scriptAttribute(attributes, "src");
    if (!src || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(src)) return tag;
    let path: string;
    try { path = decodeURIComponent(new URL(src, "https://project.invalid/" + page).pathname.slice(1)); } catch { return tag; }
    const file = files.find(f => f.name === path && !f.content.startsWith("data:"));
    if (!file) return tag;
    const url = "data:text/javascript;charset=utf-8," + encodeURIComponent(file.content + "\n//# sourceURL=runium-local/" + path);
    const rest = attributes.replace(/(\s+)([^\s=/>]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g,
      (attribute, _space: string, name: string) => /^(?:src|integrity)$/i.test(name) ? "" : attribute);
    const cors = /\bcrossorigin\b/i.test(rest) ? "" : ' crossorigin="anonymous"';
    return `<script ${rest.trim()}${cors} src="${url}"></script>`;
  });
}

export function canInlineClassicDocument(html: string, page: string, files: SandboxProject["files"]): boolean {
  const tags = [...html.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script\s*>/gi)];
  let local = 0;
  for (const tag of tags) {
    const attrs = tag[1]!;
    if (/\btype\s*=\s*["']?(?:module|importmap)/i.test(attrs)) return false;
    const type = scriptAttribute(attrs, "type");
    if (type && !/^(?:text|application)\/(?:java|ecma)script$/i.test(type)) continue;
    const src = scriptAttribute(attrs, "src");
    if (!src || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(src)) continue;
    try {
      const path = decodeURIComponent(new URL(src, "https://project.invalid/" + page).pathname.slice(1));
      const file = files.find(f => f.name === path);
      if (!file || !/\.js$/i.test(path) || /^\s*(?:import|export)\b/m.test(file.content)) return false;
      local++;
    } catch { return false; }
  }
  return local > 0;
}
