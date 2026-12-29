// Run against a disposable browser context: RUNIUM_BENCH_URL=http://127.0.0.1:5489 node scripts/visual-dev-benchmark.mjs
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { performance } from "node:perf_hooks";

const result = { environment: "Local Chromium, 1440x900, development server", trials: [], mapping: [] };
const time = async fn => {
  const start = performance.now();
  await fn();
  return Math.round((performance.now() - start) * 10) / 10;
};
const browser = await chromium.launch();
try {
  for (let i = 0; i < 3; i++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const trial = {};
    try {
      await page.goto((process.env.RUNIUM_BENCH_URL || "http://127.0.0.1:5489") + "/workspace");
      const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
      const heading = canvas.getByRole("heading", { name: "Counter" });
      trial.canvasReadyMs = await time(async () => {
        await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
        await heading.waitFor();
      });
      trial.selectionMs = await time(async () => {
        await heading.click(); await page.getByText("Heading", { exact: true }).first().waitFor();
      });
      trial.multiSelectionMs = await time(async () => {
        await canvas.locator("#inc").click({ modifiers: ["Shift"] });
        await page.getByText("2 elements", { exact: true }).waitFor();
      });
      trial.zoomMs = await time(async () => { await page.getByLabel("Canvas zoom").selectOption("0.75"); });
      await heading.click();
      await expect(page.getByRole("textbox", { name: "Element text" })).toHaveValue("Counter");
      trial.propertyPreviewMs = await time(async () => {
        const field = page.getByRole("textbox", { name: "Element text" });
        await field.fill("Counter benchmark"); await field.press("Enter");
        await canvas.getByRole("heading", { name: "Counter benchmark" }).waitFor();
      });
      trial.persistenceMs = await time(async () => {
        await page.getByRole("button", { name: "Apply and save" }).click();
        await page.getByRole("status").filter({ hasText: "Source change saved." }).waitFor();
      });
    } catch (error) { trial.error = String(error); }
    result.trials.push(trial);
    await context.close();
  }
} finally { await browser.close(); }
const server = await createServer({ configFile: false, cacheDir: "/tmp/runium-visual-benchmark-vite", optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null }, appType: "custom" });
try {
  const { mapVisualHtml } = await server.ssrLoadModule("/src/runtime/visualDev/html.ts");
  const { mapVisualJsx } = await server.ssrLoadModule("/src/runtime/visualDev/jsx.ts");
  for (const elements of [100, 1000, 4000]) {
    const body = Array.from({ length: elements }, (_, i) => "<p>Item " + i + "</p>").join("");
    const context = { projectId: "p", fileId: "f", path: "index.html", revision: "r", buildId: "b" };
    const htmlMs = await time(() => mapVisualHtml("<main>" + body + "</main>", context));
    const jsxMs = await time(() => mapVisualJsx("export const List=()=> <main>" + body + "</main>", "List.tsx", "f", context, 10000000));
    result.mapping.push({ elements, htmlMs, jsxMs });
  }
} finally { await server.close(); }
console.log(JSON.stringify(result, null, 2));
