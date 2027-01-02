// Compare the previous search loop with the current implementation on tracked source.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { searchSourceLines } from "../src/runtime/mcpSourceSearch.ts";

const paths = execFileSync("git", ["ls-files", "src"], { encoding: "utf8" })
  .trim().split("\n").filter(path => /\.(tsx?|css)$/.test(path));
const files = paths.map(name => ({ name, content: readFileSync(name, "utf8") }));
function previousSearch(files, query) {
  return files.flatMap(file => file.content.split("\n").flatMap((line, i) =>
    line.includes(query) ? [{ path: file.name, line: i + 1 }] : [])).slice(0, 500);
}
for (const query of ["return", "__absent_search_probe__"]) {
  assert.deepEqual(searchSourceLines(files, query), previousSearch(files, query));
  const timings = [[], []];
  for (let i = 0; i < 12; i++) {
    for (const n of i % 2 ? [1, 0] : [0, 1]) {
      const start = performance.now();
      (n ? searchSourceLines : previousSearch)(files, query);
      timings[n].push(performance.now() - start);
    }
  }
  const median = values => Math.round([...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] * 100) / 100;
  console.log(JSON.stringify({ query, files: files.length, previousMs: median(timings[0]),
    currentMs: median(timings[1]), matches: searchSourceLines(files, query).length }));
}
