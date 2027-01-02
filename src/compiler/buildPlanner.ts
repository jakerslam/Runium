import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { detectFileProcessors } from "./processorDetection";

export const MAX_DEPENDENCY_DEPTH = 32;

export interface BuildPlanNode {
  fileId: string;
  filename: string;
  outputPath: string;
  processorIds: string[];
  dependencies: string[];
  stage: number;
}

export interface BuildPlanDiagnostic {
  level: "error" | "warning";
  file: string;
  message: string;
}

export interface BuildPlan {
  nodes: BuildPlanNode[];
  diagnostics: BuildPlanDiagnostic[];
}

export function cleanPath(path: string): string {
  const parts: string[] = [];
  for (const part of path.replaceAll("\\", "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function resolveRelative(fromFile: string, specifier: string): string {
  const dir = cleanPath(fromFile).split("/").slice(0, -1).join("/");
  return cleanPath(dir ? `${dir}/${specifier}` : specifier);
}

function extractLocalDependencies(
  file: SandboxProject["files"][number],
  knownPaths: Set<string>,
): { resolved: string[]; missing: string[] } {
  if (file.content.startsWith("data:")) return { resolved: [], missing: [] };
  const refs: string[] = [];
  if (file.lang === "js" || /\.(?:vue|svelte)$/i.test(file.name)) {
    for (const m of file.content.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["'](\.[^"']+)["']/g)) {
      refs.push(m[1]!);
    }
  } else if (file.lang === "css") {
    for (const m of file.content.matchAll(/@(?:import|use|forward)\s+["']([^"']+)["']/g)) {
      const ref = m[1]!;
      if (!/^(?:sass:|https?:|\/\/)/i.test(ref)) refs.push(ref);
    }
  } else if (file.lang === "html") {
    for (const m of file.content.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["']/gi)) {
      const ref = m[1]!;
      if (!/^(?:[a-z]+:|\/\/|#)/i.test(ref)) refs.push(ref);
    }
  }

  const resolved: string[] = [];
  const missing: string[] = [];
  for (const ref of refs) {
    const base = resolveRelative(file.name, ref);
    const candidates = [base];
    if (!/\.[a-z0-9]+$/i.test(base)) {
      candidates.push(`${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, `${base}.scss`, `${base}.css`);
    }
    if (/\.(scss|sass)$/i.test(file.name)) {
      const parts = base.split("/");
      const last = parts.pop()!;
      const partial = [...parts, `_${last}`].join("/");
      candidates.push(partial, `${partial}.scss`, `${partial}.sass`);
    }
    const found = candidates.find(c => knownPaths.has(c));
    if (found) resolved.push(found);
    else missing.push(ref);
  }
  return { resolved: [...new Set(resolved)], missing };
}

function plannedOutputPath(filename: string): string {
  return filename
    .replace(/\.(md|markdown|pug|njk|nunjucks|mjml)$/i, ".html")
    .replace(/\.(scss|sass|less|styl)$/i, ".css")
    .replace(/\.(ts|tsx|jsx|coffee)$/i, ".js");
}

export function createBuildPlan(project: SandboxProject): BuildPlan {
  const diagnostics: BuildPlanDiagnostic[] = [];
  const textFiles = project.files.filter(f => !f.content.startsWith("data:"));
  const knownPaths = new Set(textFiles.map(f => cleanPath(f.name)));
  const nodesByPath = new Map<string, BuildPlanNode>();
  const outputs = new Map<string, string>();

  for (const file of textFiles) {
    const path = cleanPath(file.name);
    const detected = detectFileProcessors(file, project);
    const processorIds = project.tailwind && project.tailwindMode === "build"
      ? [...detected.processorIds, "proc/tailwindcss"]
      : detected.processorIds;
    const { resolved, missing } = extractLocalDependencies(file, knownPaths);
    for (const ref of missing) {
      diagnostics.push({ level: "warning", file: file.name, message: `Unresolved local reference "${ref}".` });
    }
    const outputPath = plannedOutputPath(path);
    const existingOwner = outputs.get(outputPath);
    if (existingOwner && existingOwner !== path && !/^_/.test(path.split("/").at(-1) ?? "")) {
      diagnostics.push({
        level: "warning",
        file: file.name,
        message: `Output path "${outputPath}" conflicts with "${existingOwner}".`,
      });
    } else {
      outputs.set(outputPath, path);
    }
    nodesByPath.set(path, {
      fileId: file.id,
      filename: file.name,
      outputPath,
      processorIds,
      dependencies: resolved,
      stage: 0,
    });
  }

  // Topological sort & cycle / depth detection
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const ordered: BuildPlanNode[] = [];

  const visit = (path: string, depth: number): number => {
    if (depth > MAX_DEPENDENCY_DEPTH) {
      diagnostics.push({ level: "error", file: path, message: `Dependency depth exceeds ${MAX_DEPENDENCY_DEPTH}.` });
      return 0;
    }
    if (visiting.has(path)) {
      diagnostics.push({ level: "error", file: path, message: `Circular dependency detected at "${path}".` });
      return 0;
    }
    const node = nodesByPath.get(path);
    if (!node) return 0;
    if (visited.has(path)) return node.stage;

    visiting.add(path);
    let maxDepStage = -1;
    for (const dep of node.dependencies) {
      maxDepStage = Math.max(maxDepStage, visit(dep, depth + 1));
    }
    visiting.delete(path);
    visited.add(path);
    node.stage = maxDepStage + 1;
    ordered.push(node);
    return node.stage;
  };

  for (const path of nodesByPath.keys()) {
    visit(path, 0);
  }

  return { nodes: ordered, diagnostics };
}
