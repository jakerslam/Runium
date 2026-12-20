import ts from "typescript";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export interface NpmSearchResult {
  name: string;
  version: string;
  description: string;
  homepage?: string;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const searchCache = new Map<string, { expiresAt: number; results: NpmSearchResult[] }>();

export async function searchNpmPackages(query: string, signal?: AbortSignal): Promise<NpmSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const key = trimmed.toLowerCase();
  const cached = searchCache.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached.results;

  const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(trimmed)}&size=8`;
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (response.status === 429) {
    throw new Error("npm registry rate limit reached. Try again shortly.");
  }
  if (!response.ok) {
    throw new Error(`npm search failed (${response.status}).`);
  }
  const data = (await response.json()) as {
    objects?: Array<{
      package?: { name?: string; version?: string; description?: string; links?: { homepage?: string } };
    }>;
  };
  const results: NpmSearchResult[] = (data.objects ?? [])
    .map(item => item.package)
    .filter((pkg): pkg is NonNullable<typeof pkg> => Boolean(pkg?.name && pkg?.version))
    .map(pkg => ({
      name: pkg.name!,
      version: pkg.version!,
      description: pkg.description ?? "",
      homepage: pkg.links?.homepage,
    }));

  searchCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, results });
  while (searchCache.size > 32) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined) searchCache.delete(oldest);
  }
  return results;
}

const NODE_BUILTINS = new Set([
  "assert", "buffer", "child_process", "crypto", "events", "fs", "http", "https",
  "os", "path", "process", "stream", "url", "util", "zlib",
]);

function normalizePackageName(specifier: string): string | null {
  if (!specifier || specifier.startsWith(".") || specifier.startsWith("/") || /^(?:[a-z]+:|\/\/)/i.test(specifier)) {
    return null;
  }
  const clean = specifier.startsWith("@")
    ? specifier.split("/").slice(0, 2).join("/")
    : specifier.split("/")[0]!;
  if (clean.startsWith("node:") || NODE_BUILTINS.has(clean)) return null;
  return /^[a-z0-9@._/-]+$/i.test(clean) ? clean : null;
}

function extractScriptContent(filename: string, content: string): string {
  if (!/\.(?:vue|svelte)$/i.test(filename)) return content;
  return [...content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map(m => m[1]!).join("\n");
}

function extractModuleSpecifiers(filename: string, content: string): string[] {
  const specs: string[] = [];
  const scriptSource = extractScriptContent(filename, content);
  const kind = filename.endsWith(".tsx")
    ? ts.ScriptKind.TSX
    : filename.endsWith(".jsx")
      ? ts.ScriptKind.JSX
      : filename.endsWith(".ts") || filename.endsWith(".mts") || filename.endsWith(".cts")
        ? ts.ScriptKind.TS
        : ts.ScriptKind.JS;
  const sourceFile = ts.createSourceFile(filename, scriptSource, ts.ScriptTarget.Latest, false, kind);
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      specs.push(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0]!)
    ) {
      specs.push(node.arguments[0]!.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return specs;
}

export function findUndeclaredImports(project: SandboxProject): string[] {
  const declared = new Set(
    project.packages.map(pkg => (pkg.startsWith("@") ? pkg.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : pkg.split("@")[0]!)),
  );
  const missing = new Set<string>();
  for (const file of project.files) {
    if (file.content.startsWith("data:") || !/\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(file.name)) continue;
    for (const spec of extractModuleSpecifiers(file.name, file.content)) {
      const pkg = normalizePackageName(spec);
      if (pkg && !declared.has(pkg)) missing.add(pkg);
    }
  }
  return [...missing];
}

export function findUnsupportedNodeImports(project: SandboxProject): { file: string; module: string }[] {
  const findings: { file: string; module: string }[] = [];
  for (const file of project.files) {
    if (file.content.startsWith("data:") || !/\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(file.name)) continue;
    for (const spec of extractModuleSpecifiers(file.name, file.content)) {
      const bare = spec.startsWith("node:") ? spec.slice(5) : spec;
      if (spec.startsWith("node:") || NODE_BUILTINS.has(bare)) {
        findings.push({ file: file.name, module: spec });
      }
    }
  }
  return findings;
}
