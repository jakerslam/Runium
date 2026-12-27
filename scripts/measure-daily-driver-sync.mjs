import { performance } from "node:perf_hooks";
import { languageFileDelta } from "../src/components/Utilities/codeStudioLanguageSync.ts";
import { searchStudioProject } from "../src/runtime/codeStudioProjectSearch.ts";

const measure = (fn) => {
  const start = performance.now();
  const value = fn();
  return { value, ms: Math.round((performance.now() - start) * 100) / 100 };
};
const rows = [];
for (const count of [100, 500, 2000, 5000, 10000]) {
  const files = Array.from({ length: count }, (_, i) => ({
    id: String(i), name: `src/file-${i}.ts`, lang: "js",
    content: `export const value${i} = "needle ${i}";\n` + "// padding for source file\n".repeat(38),
  }));
  const project = { id: "benchmark", name: "Benchmark", packages: [], files };
  const initial = measure(() => languageFileDelta(files, null));
  const edited = [...files];
  edited[0] = { ...files[0], content: files[0].content + "// edit\n" };
  const delta = measure(() => languageFileDelta(edited, initial.value.next));
  const options = { query: "needle-not-present", caseSensitive: true, regex: false };
  const search = measure(() => searchStudioProject(project, options));
  const repeated = measure(() => searchStudioProject({ ...project, files: edited }, options));
  rows.push({
    files: count,
    initialSyncMs: initial.ms,
    changedFileSyncMs: delta.ms,
    initialMessageBytes: Buffer.byteLength(JSON.stringify(initial.value.delta)),
    changedMessageBytes: Buffer.byteLength(JSON.stringify(delta.value.delta)),
    firstSearchMs: search.ms,
    searchAfterOneEditMs: repeated.ms,
    matches: repeated.value.length,
    heapUsedBytes: process.memoryUsage().heapUsed,
  });
}
process.stdout.write(JSON.stringify({
  scope: "Synthetic in-process delta construction and literal search. Excludes browser, worker transport, storage and rendering.",
  node: process.version, platform: process.platform, rows,
}, null, 2) + "\n");
