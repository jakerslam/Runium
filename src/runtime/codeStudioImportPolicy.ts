export const DEFAULT_IMPORT_EXCLUDED_DIRS = new Set([
  "node_modules",
  ".venv",
  "venv",
  "__pycache__",
  ".pytest_cache",
  ".mypy_cache",
  ".ruff_cache",
  ".cache",
  ".next",
  ".nuxt",
  ".vite",
  "dist",
  "build",
  "coverage",
  "target",
  ".gradle",
  ".git",
]);

export const IMPORT_LIMITS = {
  folder: { maxFiles: 512, maxBytes: 10 * 1024 * 1024 },
  archiveFull: { maxEntries: 512, maxCompressedBytes: 10 * 1024 * 1024, maxExpandedBytes: 10 * 1024 * 1024 },
  archiveSource: { maxEntries: 5000, maxSelectedFiles: 2000, maxCompressedBytes: 32 * 1024 * 1024, maxExpandedBytes: 16 * 1024 * 1024, maxMetadataBytes: 128 * 1024 * 1024 },
} as const;

export interface ImportMetadataEntry {
  path: string;
  size: number;
}

export interface ImportScanSummary<T extends ImportMetadataEntry = ImportMetadataEntry> {
  discoveredCount: number;
  discoveredBytes: number;
  selected: T[];
  selectedBytes: number;
  excluded: T[];
  excludedBytes: number;
  sensitive: T[];
}

export function isExcludedByDefaultDir(path: string, excludedDirs: ReadonlySet<string> = DEFAULT_IMPORT_EXCLUDED_DIRS): boolean {
  const parts = path.replace(/\\/g, "/").split("/").filter(Boolean);
  // Check parent directory segments only (do not exclude a file merely named "build").
  return parts.slice(0, -1).some(segment => excludedDirs.has(segment));
}

export function isSensitiveConfigPath(path: string): boolean {
  const leaf = (path.replace(/\\/g, "/").split("/").at(-1) ?? path).toLowerCase();
  if (leaf === ".env.example" || leaf === ".env.sample" || leaf === ".env.template") return false;
  return leaf === ".env"
    || /^\.env\.(?:local|development|staging|production|test)(?:\.local)?$/.test(leaf)
    || /\.(?:pem|key|p12|pfx)$/.test(leaf)
    || /^(?:id_rsa|id_ed25519|credentials\.json)$/.test(leaf);
}

export function scanImportEntries<T extends ImportMetadataEntry>(
  entries: readonly T[],
  options: { excludeDefaultDirs?: boolean; excludedDirs?: ReadonlySet<string> } = {},
): ImportScanSummary<T> {
  const exclude = options.excludeDefaultDirs !== false;
  const dirs = options.excludedDirs ?? DEFAULT_IMPORT_EXCLUDED_DIRS;
  const selected: T[] = [];
  const excluded: T[] = [];
  const sensitive: T[] = [];
  let discoveredBytes = 0;
  let selectedBytes = 0;
  let excludedBytes = 0;
  for (const entry of entries) {
    discoveredBytes += entry.size;
    if (exclude && isExcludedByDefaultDir(entry.path, dirs)) {
      excluded.push(entry);
      excludedBytes += entry.size;
      continue;
    }
    selected.push(entry);
    selectedBytes += entry.size;
    if (isSensitiveConfigPath(entry.path)) sensitive.push(entry);
  }
  return {
    discoveredCount: entries.length,
    discoveredBytes,
    selected,
    selectedBytes,
    excluded,
    excludedBytes,
    sensitive,
  };
}
