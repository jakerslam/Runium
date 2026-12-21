import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { scanStudioImports } from "./codeStudioImportScanner";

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

export async function findUndeclaredImports(project: SandboxProject): Promise<string[]> {
  const ts = await import("typescript");
  return scanStudioImports(ts, project.files, project.packages).undeclared;
}

export async function findUnsupportedNodeImports(project: SandboxProject): Promise<{ file: string; module: string }[]> {
  const ts = await import("typescript");
  return scanStudioImports(ts, project.files, project.packages).unsupportedNode;
}
