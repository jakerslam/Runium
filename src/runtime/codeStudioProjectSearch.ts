import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type StudioSearchOptions = { query: string; caseSensitive: boolean; regex: boolean; wholeWord?: boolean; filename?: boolean; include?: string; exclude?: string };
export type StudioSearchResult = { file: SandboxProject["files"][number]; line: number; snippet: string; from: number; to: number };

function matcher(options: StudioSearchOptions) {
  const query = options.query.trim();
  if (!query || query.length > 256) return null;
  const pattern = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try { return new RegExp(options.wholeWord ? `(?<![\\w$])(?:${pattern})(?![\\w$])` : pattern, options.caseSensitive ? "g" : "gi"); } catch { return null; }
}

/** Comma separated path globs support * and ** without interpreting input as a regular expression. */
function pathMatches(path: string, patterns?: string): boolean {
  return (patterns ?? "").split(",").map(p => p.trim()).filter(Boolean).some(glob => {
    const escaped = glob.replace(/[.+^$(){}|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*").replace(/\?/g, "[^/]");
    try { return new RegExp(`^(?:.*/)?${escaped}$`, "i").test(path.replaceAll("\\", "/")); } catch { return false; }
  });
}
function eligible(file: SandboxProject["files"][number], options: StudioSearchOptions) {
  return !file.content.startsWith("data:") && (!options.include?.trim() || pathMatches(file.name, options.include))
    && (!options.exclude?.trim() || !pathMatches(file.name, options.exclude));
}

/** Search and replacement share line boundaries and exclude binary assets. */
export function searchStudioProject(project: SandboxProject, options: StudioSearchOptions, limit = 2000): StudioSearchResult[] {
  const pattern = matcher(options);
  if (!pattern) return [];
  const results: StudioSearchResult[] = [];
  for (const file of project.files) {
    if (!eligible(file, options)) continue;
    if (options.filename) {
      pattern.lastIndex = 0;
      if (pattern.test(file.name)) results.push({ file, line: 1, snippet: file.name, from: 0, to: 0 });
      if (results.length >= limit) return results;
      continue;
    }
    let offset = 0, line = 0;
    for (const text of file.content.split("\n")) {
      line++;
      pattern.lastIndex = 0;
      for (const match of text.matchAll(pattern)) {
        if (results.length >= limit) return results;
        const from = offset + (match.index ?? 0);
        results.push({ file, line, snippet: text.trim().slice(0, 300) || "(blank line)", from, to: from + match[0].length });
      }
      offset += text.length + 1;
    }
  }
  return results;
}

export function replaceStudioMatches(project: SandboxProject, options: StudioSearchOptions, replacement: string, fileIds?: ReadonlySet<string>): SandboxProject {
  if (options.filename) throw new Error("Filename search cannot replace file contents.");
  const pattern = matcher(options);
  if (!pattern) throw new Error("Invalid search expression.");
  return { ...project, files: project.files.map(file => !eligible(file, options) || (fileIds && !fileIds.has(file.id)) ? file : {
    ...file, content: file.content.split("\n").map(line => {
      pattern.lastIndex = 0;
      // Literal search also treats dollar signs in the replacement literally.
      return options.regex ? line.replace(pattern, replacement) : line.replace(pattern, () => replacement);
    }).join("\n"),
  }) };
}
