import { execFileSync } from "node:child_process";
import { lstat } from "node:fs/promises";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { IMPORT_LIMITS, scanImportEntries } from "../src/runtime/codeStudioImportPolicy.ts";

// Supply local checkouts as name=directory arguments. Only tracked file metadata is read.
const results = [];
for (const argument of process.argv.slice(2)) {
  const separator = argument.indexOf("=");
  if (separator < 1) throw new Error("Expected name=directory");
  const name = argument.slice(0, separator);
  const directory = resolve(argument.slice(separator + 1));
  const start = performance.now();
  try {
    const paths = execFileSync("git", ["-C", directory, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).split("\0").filter(Boolean);
    const entries = [];
    let unavailable = 0;
    for (const path of paths) {
      try {
        const info = await lstat(resolve(directory, path));
        if (info.isFile()) entries.push({ path, size: info.size });
        else unavailable++;
      } catch { unavailable++; }
    }
    const scan = scanImportEntries(entries);
    results.push({ name, tracked: paths.length, unavailable, bytes: scan.discoveredBytes,
      selectedFiles: scan.selected.length, selectedBytes: scan.selectedBytes,
      excludedFiles: scan.excluded.length, sensitiveFiles: scan.sensitive.length,
      folderWithinLimits: scan.selected.length <= IMPORT_LIMITS.folder.maxFiles && scan.selectedBytes <= IMPORT_LIMITS.folder.maxBytes,
      archiveSourceWithinUncompressedLimits: scan.selected.length <= IMPORT_LIMITS.archiveSource.maxSelectedFiles && scan.selectedBytes <= IMPORT_LIMITS.archiveSource.maxExpandedBytes,
      elapsedMs: +(performance.now() - start).toFixed(2) });
  } catch {
    results.push({ name, unavailable: true });
  }
}
console.log(JSON.stringify({ scope: "Tracked working-tree metadata only; no file contents, archive creation, browser import, or execution", node: process.version, results }, null, 2));
