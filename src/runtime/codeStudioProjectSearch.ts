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

// File objects are replaced on edit. Keep a small per-file cache so subsequent
// searches after an edit only rescan changed files. Weak keys release closed projects.
type SearchFile = SandboxProject["files"][number];
type FileMatch = Omit<StudioSearchResult, "file">;
const fileMatches = new WeakMap<SearchFile, Map<string, { content: string; name: string; matches: FileMatch[] }>>();

function searchFile(file: SearchFile, options: StudioSearchOptions, pattern: RegExp): FileMatch[] {
  const key = JSON.stringify([options.query, options.caseSensitive, options.regex, options.wholeWord, options.filename, options.include, options.exclude]);
  let cache = fileMatches.get(file);
  if (!cache) { cache = new Map(); fileMatches.set(file, cache); }
  const cached = cache.get(key);
  if (cached && cached.content === file.content && cached.name === file.name) return cached.matches;
  const matches: FileMatch[] = [];
  if (eligible(file, options)) {
    if (options.filename) {
      pattern.lastIndex = 0;
      if (pattern.test(file.name)) matches.push({ line: 1, snippet: file.name, from: 0, to: 0 });
    } else {
      let offset = 0, line = 0;
      for (const text of file.content.split("\n")) {
        line++;
        pattern.lastIndex = 0;
        for (const match of text.matchAll(pattern)) {
          if (matches.length >= 2000) break;
          const from = offset + (match.index ?? 0);
          matches.push({ line, snippet: text.trim().slice(0, 300) || "(blank line)", from, to: from + match[0].length });
        }
        if (matches.length >= 2000) break;
        offset += text.length + 1;
      }
    }
  }
  if (cache.size >= 2) cache.delete(cache.keys().next().value!);
  cache.set(key, { content: file.content, name: file.name, matches });
  return matches;
}

/** Search and replacement share line boundaries and exclude binary assets. */
export function searchStudioProject(project: SandboxProject, options: StudioSearchOptions, limit = 2000): StudioSearchResult[] {
  const pattern = matcher(options);
  if (!pattern || limit <= 0) return [];
  const results: StudioSearchResult[] = [];
  for (const file of project.files) {
    for (const match of searchFile(file, options, pattern)) {
      results.push({ file, ...match });
      if (results.length >= limit) return results;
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
