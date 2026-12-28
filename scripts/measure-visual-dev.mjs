import { createServer } from "vite";
import { performance } from "node:perf_hooks";

const server = await createServer({ logLevel: "silent", optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, preTransformRequests: false }, appType: "custom" });
try {
  const { mapVisualHtml, resolveVisualRef } = await server.ssrLoadModule("/src/runtime/visualDev/html.ts");
  const { planVisualEdit, applyVisualEdits } = await server.ssrLoadModule("/src/runtime/visualDev/operations.ts");
  const { studioProjectRevisionId } = await server.ssrLoadModule("/src/runtime/codeStudioRevision.ts");
  const source = "<!doctype html><body>" + Array.from({ length: 500 }, (_, i) => `<p class="item">Item ${i}</p>`).join("\n") + "</body>";
  const project = { id: "bench", name: "Bench", packages: [], files: [{ id: "html", name: "index.html", lang: "html", content: source },
    { id: "css", name: "style.css", lang: "css", content: ".item { color: red; }" }] };
  const revision = await studioProjectRevisionId(project);
  const context = { projectId: project.id, fileId: "html", path: "index.html", revision, buildId: "bench" };
  const samples = {};
  async function measure(name, count, fn) {
    const start = performance.now();
    for (let i = 0; i < count; i++) await fn();
    samples[name] = { count, meanMs: +( (performance.now() - start) / count ).toFixed(3) };
  }
  let map = mapVisualHtml(source, context);
  const ref = [...map.refs.values()][0];
  await measure("map", 30, () => mapVisualHtml(source, context));
  await measure("resolve", 10000, () => resolveVisualRef(map, ref.key, "bench", revision));
  await measure("planText", 30, () => planVisualEdit(project, ref, { kind: "text", value: "Edited" }));
  const op = await planVisualEdit(project, ref, { kind: "text", value: "Edited" });
  await measure("apply", 1000, () => applyVisualEdits(project, op.edits));
  await measure("planCss", 30, () => planVisualEdit(project, ref, { kind: "css", fileId: "css", selector: ".item", property: "color", value: "blue", acknowledgeShared: true }));
  console.log(JSON.stringify({ node: process.version, platform: process.platform, arch: process.arch, sourceUnits: source.length, elements: 500, samples, heapUsedBytes: process.memoryUsage().heapUsed }, null, 2));
} finally { await server.close(); }
