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

export function findUndeclaredImports(project: SandboxProject): string[] {
  const declared = new Set(
    project.packages.map(pkg => (pkg.startsWith("@") ? pkg.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : pkg.split("@")[0]!)),
  );
  const missing = new Set<string>();
  for (const file of project.files) {
    if (file.content.startsWith("data:") || !/\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(file.name)) continue;
    for (const match of file.content.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g)) {
      const pkg = normalizePackageName(match[1]!);
      if (pkg && !declared.has(pkg)) missing.add(pkg);
    }
  }
  return [...missing];
}

export function findUnsupportedNodeImports(project: SandboxProject): { file: string; module: string }[] {
  const findings: { file: string; module: string }[] = [];
  for (const file of project.files) {
    if (file.content.startsWith("data:") || !/\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(file.name)) continue;
    for (const match of file.content.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g)) {
      const spec = match[1]!;
      const bare = spec.startsWith("node:") ? spec.slice(5) : spec;
      if (spec.startsWith("node:") || NODE_BUILTINS.has(bare)) {
        findings.push({ file: file.name, module: spec });
      }
    }
  }
  return findings;
}
