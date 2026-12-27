// Measure actual Explorer rendering, file opening, editing and import cancellation in Chromium.
import { chromium } from "@playwright/test";
const origin = process.env.RUNIUM_BENCH_URL ?? "http://127.0.0.1:5491";
const browser = await chromium.launch({ args: ["--enable-precise-memory-info"] });
const results = [];
try {
  for (const [count, mib] of [[100,2],[500,10],[2000,50],[5000,100],[10000,250]]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const sample = { maxFrameGapMs: 0, peakHeapBytes: 0 };
      window.__runiumBenchmarkFrames = sample;
      let previous;
      const frame = now => {
        if (previous !== undefined) sample.maxFrameGapMs = Math.max(sample.maxFrameGapMs, now - previous);
        previous = now;
        sample.peakHeapBytes = Math.max(sample.peakHeapBytes, performance.memory?.usedJSHeapSize ?? 0);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    page.setDefaultTimeout(90000);
    try {
      await page.route(origin + "/interaction-harness", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Interaction benchmark</title>" }));
      await page.goto(origin + "/interaction-harness");
      const seed = await page.evaluate(async ({ count, mib }) => {
        const { saveSandboxProjects } = await import("/src/components/Utilities/codePlaygroundStorage.ts");
        const body = "// benchmark source\n".repeat(Math.ceil(mib * 1024 * 1024 / count / 20)).slice(0, Math.floor(mib * 1024 * 1024 / count));
        const files = Array.from({ length: count }, (_, i) => ({ id: "file-" + i, name: "file-" + String(i).padStart(5, "0") + ".ts", lang: "js", content: body }));
        const start = performance.now();
        await saveSandboxProjects([{ id: "interaction-benchmark", name: "Interaction benchmark", packages: [], files }]);
        localStorage.setItem("lycium.code-studio.active-project.v1", "interaction-benchmark");
        return { seedMs: Math.round(performance.now() - start) };
      }, { count, mib });
      let start = Date.now();
      await page.goto(origin + "/workspace");
      await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
      const tree = page.getByRole("tree", { name: "Project files" });
      await tree.waitFor();
      const explorerMs = Date.now() - start;
      start = Date.now();
      const name = "file-" + String(count - 1).padStart(5, "0") + ".ts";
      const file = tree.getByRole("button", { name, exact: true });
      if (!await file.count()) {
        const search = page.getByRole("button", { name: "Open file", exact: true });
        await search.click();
        const dialog = page.getByRole("dialog", { name: "Open file" });
        await dialog.getByRole("searchbox", { name: "Filter project files" }).fill(name);
        await dialog.getByText(name, { exact: true }).click();
      } else await file.click();
      const editor = page.getByRole("textbox", { name: "Code editor " + name });
      await editor.waitFor();
      const openMs = Date.now() - start;
      start = Date.now();
      await editor.click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.insertText("\n// edited");
      // Wait for the edited body, including the debounce and durable write.
      await page.waitForFunction(async id => {
        const db = await new Promise((resolve, reject) => {
          const request = indexedDB.open("lycium-code-studio");
          request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
        });
        try {
          return await new Promise((resolve, reject) => {
            const request = db.transaction("project-file-content").objectStore("project-file-content").get(["interaction-benchmark", "file-" + id]);
            request.onsuccess = () => resolve(request.result?.content.endsWith("// edited")); request.onerror = () => reject(request.error);
          });
        } finally { db.close(); }
      }, count - 1, { timeout: 90000 });
      const editSaveMs = Date.now() - start;
      const frameSample = await page.evaluate(() => ({
        maxFrameGapMs: Math.round(window.__runiumBenchmarkFrames.maxFrameGapMs),
        peakHeapBytes: window.__runiumBenchmarkFrames.peakHeapBytes,
      }));
      const cancellation = await page.evaluate(async () => {
        const { readStudioUploads } = await import("/src/components/Utilities/codeStudioProjectImports.ts");
        const files = Array.from({ length: 10000 }, (_, i) => new File(["hello"], "file-" + i + ".ts"));
        const controller = new AbortController();
        const start = performance.now();
        setTimeout(() => controller.abort(), 0);
        try { await readStudioUploads(files, controller.signal); return { cancelled: false }; }
        catch { return { cancelled: controller.signal.aborted, elapsedMs: Math.round(performance.now() - start) }; }
      });
      results.push({ count, mib, ...seed, explorerMs, openMs, editSaveMs, ...frameSample, cancellation });
    } catch (error) { results.push({ count, mib, error: String(error) }); }
    finally { await context.close(); }
    console.error("Measured interaction", count);
  }
  console.log(JSON.stringify({ scope: "Chromium UI wall time including Playwright overhead. Root-level files; editing includes autosave debounce. Cancellation measures folder batch reads.", results }, null, 2));
} finally { await browser.close(); }
