export interface ProjectLanguageFile { id: string; name: string; content: string }
export interface ProjectLanguageDiagnostic { fileId: string; fileName: string; line: number; message: string }

function normalizePath(value: string) {
  const result: string[] = [];
  for (const part of value.split("/")) { if (!part || part === ".") continue; if (part === "..") result.pop(); else result.push(part); }
  return result.join("/");
}

function* projectImportAnalysis(files: ProjectLanguageFile[]): Generator<void, ProjectLanguageDiagnostic[]> {
  const projectFiles = files.filter((file) => !file.content.startsWith("data:"));
  const sourceFiles = projectFiles.filter((file) => /\.[cm]?[jt]sx?$/.test(file.name));
  const sourceNames = new Set(sourceFiles.map((file) => file.name));
  const byName = new Map(projectFiles.map((file) => [file.name, file]));
  const diagnostics: ProjectLanguageDiagnostic[] = [];
  for (const source of sourceFiles) {
    const imports = /\bimport\s+(?:type\s+)?(?:(\{[^}]*\}|[\w$]+(?:\s*,\s*\{[^}]*\})?|\*\s+as\s+[\w$]+)\s+from\s+)?["']([^"']+)["']|\bexport\s+[^;]*?\s+from\s+["']([^"']+)["']/g;
    for (const match of source.content.matchAll(imports)) {
      const specifier = match[2] ?? match[3];
      if (!specifier?.startsWith(".")) continue;
      const pathSpecifier = specifier.split(/[?#]/, 1)[0];
      const base = normalizePath(`${source.name.slice(0, source.name.lastIndexOf("/") + 1)}${pathSpecifier}`);
      const target = [base, ...[".tsx", ".ts", ".jsx", ".js", ".mts", ".mjs", ".json"].map((suffix) => `${base}${suffix}`), ...["index.tsx", "index.ts", "index.jsx", "index.js"].map((leaf) => `${base}/${leaf}`)].map((path) => byName.get(path)).find(Boolean);
      const offset = match.index ?? 0;
      const line = source.content.slice(0, offset).split("\n").length;
      if (!target) {
        diagnostics.push({ fileId: source.id, fileName: source.name, line, message: `Cannot resolve project import “${specifier}”.` });
        continue;
      }
      const namedImports = match[1]?.match(/\{([^}]+)\}/)?.[1];
      if (!namedImports || !sourceNames.has(target.name) || target.name.endsWith(".json")) continue;
      const exports = new Set<string>();
      for (const exported of target.content.matchAll(/\bexport\s+(?:declare\s+)?(?:async\s+)?(?:default\s+)?(?:const|let|var|function|class|type|interface|enum)\s+([\w$]+)/g)) exports.add(exported[1]);
      for (const list of target.content.matchAll(/\bexport\s*\{([^}]+)\}/g)) for (const item of list[1].split(",")) exports.add(item.trim().split(/\s+as\s+/).at(-1) ?? "");
      for (const binding of namedImports.split(",")) {
        const imported = binding.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0];
        if (imported && !exports.has(imported)) diagnostics.push({ fileId: source.id, fileName: source.name, line, message: `“${imported}” is not exported by ${specifier}.` });
      }
    }
    yield;
  }
  return diagnostics;
}

export function analyzeProjectImports(files: ProjectLanguageFile[]): ProjectLanguageDiagnostic[] {
  const analysis = projectImportAnalysis(files);
  let step = analysis.next();
  while (!step.done) step = analysis.next();
  return step.value;
}

export async function analyzeProjectImportsAsync(files: ProjectLanguageFile[], signal: AbortSignal): Promise<ProjectLanguageDiagnostic[]> {
  const analysis = projectImportAnalysis(files);
  let deadline = performance.now() + 8;
  while (true) {
    signal.throwIfAborted();
    const step = analysis.next();
    if (step.done) return step.value;
    if (performance.now() >= deadline) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      deadline = performance.now() + 8;
    }
  }
}
