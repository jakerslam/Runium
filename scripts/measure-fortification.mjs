import { chromium } from "@playwright/test";
import os from "node:os";

const url = process.argv[2] ?? "http://127.0.0.1:5194";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const samples = [];
const time = () => performance.now();
async function resourceSummary() {
  return page.evaluate(() => {
    const entries = performance.getEntriesByType("resource");
    return { requests: entries.length, encodedBodyBytes: entries.reduce((n, e) => n + e.encodedBodySize, 0),
      transferBytes: entries.reduce((n, e) => n + e.transferSize, 0),
      heapBytes: performance.memory?.usedJSHeapSize ?? null };
  });
}
for (const phase of ["cold", "warm"]) {
  const start = time();
  if (phase === "cold") await page.goto(url); else await page.reload();
  await page.locator(".cm-content").first().waitFor();
  const editorReadyMs = Math.round(time() - start);
  await page.waitForLoadState("networkidle");
  samples.push({ phase, editorReadyMs, ...await resourceSummary() });
}
for (const mode of ["Vibe Code", "Advanced Dev", "Simple Dev"]) {
  const before = await resourceSummary();
  const start = time();
  await page.getByRole("button", { name: mode, exact: true }).click();
  await page.getByRole("button", { name: mode, exact: true }).waitFor();
  if (mode === "Vibe Code") await page.getByLabel("Message Runium").waitFor();
  else await page.locator(".cm-content").first().waitFor();
  const readyMs = Math.round(time() - start);
  await page.waitForLoadState("networkidle");
  const after = await resourceSummary();
  samples.push({ phase: mode, readyMs, additionalEncodedBytes: after.encodedBodyBytes - before.encodedBodyBytes });
}
const start = time();
for (let i = 0; i < 10; i++) {
  for (const mode of ["Vibe Code", "Advanced Dev", "Simple Dev"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    if (mode === "Vibe Code") await page.getByLabel("Message Runium").waitFor();
    else await page.locator(".cm-content").first().waitFor();
  }
}
samples.push({ phase: "30 mode switches", elapsedMs: Math.round(time() - start), ...await resourceSummary() });
console.log(JSON.stringify({ url, hardware: { platform: os.platform(), arch: os.arch(), cpu: os.cpus()[0]?.model, memoryBytes: os.totalmem() },
  browser: browser.version(), viewport: "1440x900", method: "Local production preview, fresh Chromium context, one run. Resource sizes use browser Performance entries; encodedBodyBytes excludes headers. Heap is an approximate Chromium snapshot.", samples }, null, 2));
await browser.close();
