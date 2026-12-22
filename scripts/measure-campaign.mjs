import { chromium } from "@playwright/test";
import { performance } from "node:perf_hooks";

const url = process.env.RUNIUM_URL ?? "http://127.0.0.1:5190/";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.grantPermissions(["clipboard-read", "clipboard-write"]);
await context.addInitScript(() => {
  window.campaignLongTasks = [];
  try {
    new PerformanceObserver(list => window.campaignLongTasks.push(...list.getEntries().map(e => e.duration)))
      .observe({ type: "longtask", buffered: true });
  } catch { /* Long-task timing is browser dependent. */ }
});
const page = await context.newPage();
const elapsed = async action => {
  const start = performance.now();
  await action();
  return Math.round((performance.now() - start) * 10) / 10;
};
const ready = () => page.getByRole("button", { name: "Advanced Dev" }).waitFor();
const metrics = () => page.evaluate(() => ({
  resources: performance.getEntriesByType("resource").length,
  transferBytes: performance.getEntriesByType("resource").reduce((n, e) => n + (e.transferSize ?? 0), 0),
  decodedBytes: performance.getEntriesByType("resource").reduce((n, e) => n + (e.decodedBodySize ?? 0), 0),
  longTaskMs: window.campaignLongTasks.reduce((a, b) => a + b, 0),
  heapBytes: performance.memory?.usedJSHeapSize ?? null,
}));
try {
  const coldReadyMs = await elapsed(async () => { await page.goto(url); await ready(); });
  const cold = await metrics();
  const warmReadyMs = await elapsed(async () => { await page.reload(); await ready(); });
  const warm = await metrics();
  const switches = [];
  for (let i = 0; i < 5; i++) for (const name of ["Advanced Dev", "Simple Dev", "Vibe Code"]) {
    switches.push(await elapsed(async () => {
      await page.getByRole("button", { name, exact: true }).click();
      await page.getByRole("button", { name, exact: true, pressed: true }).waitFor();
    }));
  }
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const terminalMs = await elapsed(async () => {
    await page.getByRole("button", { name: "Terminal", exact: true }).click();
    await page.locator('[data-workbench-panel-type="terminal"]').waitFor();
  });
  const openMs = await elapsed(async () => {
    await page.getByRole("button", { name: "Open file", exact: true }).click();
    await page.getByRole("searchbox", { name: "Filter project files" }).fill("index.html");
    await page.keyboard.press("Enter");
  });
  const editor = page.locator(".cm-content").filter({ hasText: "Counter" }).first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.evaluate(async () => navigator.clipboard.writeText("<h1>Campaign paste</h1>\n" + "<!-- benchmark line -->\n".repeat(2000)));
  const pasteToPreviewMs = await elapsed(async () => {
    await page.keyboard.press("ControlOrMeta+V");
    await page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Campaign paste" }).waitFor({ timeout: 30000 });
  });
  const sorted = [...switches].sort((a, b) => a - b);
  console.log(JSON.stringify({ url, browser: browser.version(), coldReadyMs, cold, warmReadyMs, warm,
    switchMs: { samples: switches.length, p50: sorted[Math.floor(sorted.length / 2)], p95: sorted.at(-1) },
    terminalMs, openMs, pasteToPreviewMs, final: await metrics(),
    limitations: "UI-ready and click timings include Playwright overhead. Resource timing excludes unavailable cross-origin sizes. Heap excludes WASM and worker memory. Long tasks are page-main-thread only." }, null, 2));
} finally {
  await browser.close();
}
