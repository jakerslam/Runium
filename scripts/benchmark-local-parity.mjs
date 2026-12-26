import { execFileSync } from "node:child_process";
import { stat } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { scanImportEntries } from "../src/runtime/codeStudioImportPolicy.ts";

const workloads = [[100, 2], [500, 10], [2000, 50], [5000, 100], [10000, 250]];
const results = [];
for (const [files, mib] of workloads) {
  const entries = Array.from({ length: files }, (_, i) => ({ path: `src/group-${i % 100}/file-${i}.ts`, size: Math.floor(mib * 1024 * 1024 / files) }));
  const before = process.memoryUsage().heapUsed;
  const start = performance.now();
  const scan = scanImportEntries(entries);
  results.push({ workload: `${files} files / ${mib} MiB target`, scanned: scan.discoveredCount, bytes: scan.selectedBytes,
    ms: +(performance.now() - start).toFixed(2), heapDeltaBytes: process.memoryUsage().heapUsed - before });
}
const paths = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
const entries = [];
for (const path of paths) {
  try { const info = await stat(path); if (info.isFile()) entries.push({ path, size: info.size }); } catch { /* deleted tracked file */ }
}
const start = performance.now();
const scan = scanImportEntries(entries);
console.log(JSON.stringify({ scope: "metadata scan only; no file contents, IndexedDB, or UI rendering", node: process.version,
  synthetic: results, repository: { files: scan.discoveredCount, bytes: scan.discoveredBytes, selected: scan.selected.length,
    excluded: scan.excluded.length, sensitive: scan.sensitive.length, scanMs: +(performance.now() - start).toFixed(2) } }, null, 2));
