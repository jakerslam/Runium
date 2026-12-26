// Measure real browser archive import and IndexedDB persistence in isolated contexts.
// Start the Vite dev server and set RUNIUM_BENCH_URL to its origin.
import { chromium } from "@playwright/test";
import { zipSync } from "fflate";
import { performance } from "node:perf_hooks";

const origin = process.env.RUNIUM_BENCH_URL ?? "http://127.0.0.1:5491";
const workloads = [[100, 2], [500, 10], [2000, 50], [5000, 100], [10000, 250]];
const browser = await chromium.launch({ args: ["--enable-precise-memory-info"] });
const results = [];
try {
  for (const [files, mib] of workloads) {
    const bytesPerFile = Math.floor(mib * 1024 * 1024 / files);
    const content = Buffer.from("// benchmark source\n".repeat(Math.ceil(bytesPerFile / 20)).slice(0, bytesPerFile));
    const entries = Object.fromEntries(Array.from({ length: files }, (_, i) => ["src/group-" + (i % 100) + "/file-" + i + ".ts", content]));
    const zipStart = performance.now();
    const archive = zipSync(entries, { level: 1 });
    const zipMs = Math.round(performance.now() - zipStart);
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.route(origin + "/benchmark-harness", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Storage benchmark</title>" }));
    await page.goto(origin + "/benchmark-harness");
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    const result = await page.evaluate(async ({ encoded, files, mib }) => {
      const { importPlayground } = await import("/src/components/Utilities/playgroundImport.ts");
      const { saveSandboxProjects, loadSandboxProjects } = await import("/src/components/Utilities/codePlaygroundStorage.ts");
      const heap = () => performance.memory?.usedJSHeapSize ?? null;
      let peakHeap = heap() ?? 0, maxFrameGapMs = 0, lastFrame = performance.now(), sampling = true;
      const sample = () => {
        if (!sampling) return;
        const now = performance.now();
        maxFrameGapMs = Math.max(maxFrameGapMs, now - lastFrame);
        lastFrame = now;
        peakHeap = Math.max(peakHeap, heap() ?? 0);
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      const started = performance.now();
      let project;
      try {
        const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        project = await importPlayground(new File([bytes], "workload.zip", { type: "application/zip" }), "source");
      } catch (error) {
        return { files, mib, status: "rejected", importMs: Math.round(performance.now() - started), error: String(error), heapBytes: heap() };
      }
      const importMs = Math.round(performance.now() - started);
      const heapAfterImport = heap();
      const saveStart = performance.now();
      await saveSandboxProjects([project]);
      const saveMs = Math.round(performance.now() - saveStart);
      const storage = await navigator.storage.estimate();
      await new Promise(resolve => requestAnimationFrame(resolve));
      sampling = false;
      return { files, mib, sampledPeakHeap: peakHeap, maxFrameGapMs: Math.round(maxFrameGapMs), status: "imported", retainedFiles: project.files.length, importMs, saveMs, heapAfterImport, heapAfterSave: heap(), storageBytes: storage.usage ?? null };
    }, { encoded: Buffer.from(archive).toString("base64"), files, mib });
    if (result.status === "imported") {
      await page.reload();
      const reload = await page.evaluate(async () => {
        const { loadSandboxProjects, saveSandboxProjects } = await import("/src/components/Utilities/codePlaygroundStorage.ts");
        const { snapshotProject } = await import("/src/components/Utilities/projectFileStorage.ts");
        const start = performance.now();
        const projects = await loadSandboxProjects();
        const loadMs = Math.round(performance.now() - start);
        const project = projects?.[0];
        const file = project?.files.find(item => item.name.startsWith("src/"));
        if (!project || !file) return { loadMs, recovered: false };
        const openStart = performance.now();
        const original = file.content;
        const lookupMs = Math.round(performance.now() - openStart);
        const baseline = projects.map(snapshotProject);
        file.content += "\n// edited";
        const saveStart = performance.now();
        await saveSandboxProjects(projects, baseline);
        return { loadMs, lookupMs, editSaveMs: Math.round(performance.now() - saveStart), recovered: original.length > 0 };
      });
      Object.assign(result, { reload });
    }
    results.push({ ...result, archiveBytes: archive.byteLength, zipMs });
    await context.close();
    console.error("Measured", files, "files:", result.status);
  }
  console.log(JSON.stringify({ environment: { node: process.version, platform: process.platform, arch: process.arch, browser: browser.version() },
    scope: "Synthetic source archive and actual IndexedDB save/load. Peak heap and frame gaps are sampled at animation frames and can miss synchronous allocations. Lookup excludes editor rendering. Import cancellation and UI latency are not measured.", results }, null, 2));
} finally { await browser.close(); }
