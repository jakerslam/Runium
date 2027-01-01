import { performance } from "node:perf_hooks";
import { createServer } from "vite";

const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: "custom" });
try {
  const { inspectVisualSource, visualSourceSummary } = await server.ssrLoadModule("/src/runtime/visualDev/agent.ts");
  const results = [];
  for (const count of [10, 100, 1000]) {
    const content = "<!doctype html><html><body>" + Array.from({ length: count }, (_, i) =>
      '<button id="item-' + i + '">Item ' + i + "</button>").join("") + "</body></html>";
    const file = { id: "fixture", name: "index.html", lang: "html", content };
    const times = [];
    let response;
    for (let i = 0; i < 6; i++) {
      const start = performance.now();
      const { revision, map } = await inspectVisualSource("fixture", file);
      response = { page: file.name, fileRevision: revision, elements: [...map.refs.values()]
        .map(ref => visualSourceSummary(ref, content)).filter(item => item.role === "button").slice(0, 10) };
      if (i) times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    results.push({ buttons: count, medianMs: Math.round(times[2] * 100) / 100,
      sourceBytes: Buffer.byteLength(content), responseBytes: Buffer.byteLength(JSON.stringify(response)) });
  }
  process.stdout.write(JSON.stringify(results, null, 2) + "\n");
} finally {
  await server.close();
}
