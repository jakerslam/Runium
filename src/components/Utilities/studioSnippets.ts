export const STUDIO_SNIPPET_FILE = "runium.snippets.json";
export const STUDIO_SNIPPET_STARTER = JSON.stringify({
  "Log value": { prefix: "log", scope: "javascript,typescript", body: ["console.log(\${1:value});", "\${0}"], description: "Log a value" },
  "Python function": { prefix: "defn", scope: "python", body: ["def \${1:name}(\${2:args}):", "\t\${0:pass}"], description: "Define a function" },
}, null, 2) + "\n";

export type StudioSnippet = { name: string; prefix: string; template: string; description?: string; scopes: string[] };

const languageByExtension: Record<string, string[]> = {
  js: ["javascript"], mjs: ["javascript"], cjs: ["javascript"], jsx: ["javascriptreact", "javascript"],
  ts: ["typescript"], mts: ["typescript"], cts: ["typescript"], tsx: ["typescriptreact", "typescript"],
  py: ["python"], html: ["html"], htm: ["html"], css: ["css"], scss: ["scss"], md: ["markdown"], markdown: ["markdown"], json: ["json"],
};

/** Translate the numeric tab stops shared by VS Code and CodeMirror. Unsupported
 * variables and transformations are rejected instead of inserted as source. */
export function studioSnippetTemplate(body: string): string | null {
  if (body.length > 16_384 || /\${(?!\d+(?::[^{}]*)?\})|\$[A-Za-z_]/.test(body)) return null;
  let output = "", cursor = 0;
  const stops = /\$(?:{(\d+)(?::([^{}]*))?\}|(\d+))/g;
  for (const match of body.matchAll(stops)) {
    output += body.slice(cursor, match.index).replace(/[{}]/g, "\\$&");
    const number = match[1] ?? match[3];
    output += match[2] === undefined ? `\${${number}}` : `\${${number}:${match[2]}}`;
    cursor = match.index + match[0].length;
  }
  return output + body.slice(cursor).replace(/[{}]/g, "\\$&");
}

export function readStudioSnippets(files: { name: string; content: string }[], filename: string): StudioSnippet[] {
  const file = files.find(item => item.name === STUDIO_SNIPPET_FILE);
  if (!file || file.content.length > 128_000) return [];
  let data: unknown;
  try { data = JSON.parse(file.content); } catch { return []; }
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const languages = languageByExtension[filename.split(".").at(-1)?.toLowerCase() ?? ""] ?? [];
  if (!languages.length) return [];
  return Object.entries(data).slice(0, 200).flatMap(([name, raw]): StudioSnippet[] => {
    if (!raw || typeof raw !== "object") return [];
    const entry = raw as { prefix?: unknown; body?: unknown; scope?: unknown; description?: unknown };
    if (typeof entry.prefix !== "string" || !/^[\w$-]{1,64}$/.test(entry.prefix)) return [];
    const scopes = typeof entry.scope === "string" ? entry.scope.split(",").map(scope => scope.trim().toLowerCase()).filter(Boolean) : [];
    if (scopes.length && !scopes.some(scope => languages.includes(scope))) return [];
    const body = Array.isArray(entry.body) && entry.body.every(line => typeof line === "string") ? entry.body.join("\n") : typeof entry.body === "string" ? entry.body : null;
    if (body === null) return [];
    const template = studioSnippetTemplate(body);
    return template === null ? [] : [{ name: name.slice(0, 100), prefix: entry.prefix, template, scopes, description: typeof entry.description === "string" ? entry.description.slice(0, 200) : undefined }];
  });
}
