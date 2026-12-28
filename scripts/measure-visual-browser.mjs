import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";
import { mkdir, writeFile } from "node:fs/promises";

const port = 5311;
const url = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore" });
let browser;
try {
  let ready = false;
  for (let i = 0; i < 200; i++) {
    if (server.exitCode !== null) throw new Error("Vite exited before becoming ready.");
    try { if ((await fetch(url)).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  if (!ready) throw new Error("Vite did not start.");
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const times = {};
  async function measure(name, action) {
    const start = performance.now(); await action(); times[name] = +(performance.now() - start).toFixed(2);
  }
  const frame = page.frameLocator('iframe[title="Visual Dev preview"]');
  await page.goto(url + "/__visual-dev");
  await page.getByRole("button", { name: "Create disposable website fixture" }).click();
  await frame.getByRole("heading", { name: "My Website" }).waitFor();
  await page.getByRole("button", { name: "Enable design mode" }).click();
  await measure("selectIncludingAutomationMs", async () => {
    await frame.getByRole("heading").click(); await page.getByText(/h1 · index.html:/).waitFor();
  });
  await page.getByLabel("New value").fill("Visual editing study");
  await measure("planIncludingAutomationMs", async () => {
    await page.getByRole("button", { name: "Plan edit" }).click();
    await page.getByRole("button", { name: "Apply and save" }).waitFor();
  });
  const dir = "docs/quality/evidence/visual-dev-foundations";
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: dir + "/hidden-harness.png", fullPage: true });
  await measure("persistAndReconcileIncludingAutomationMs", async () => {
    await page.getByRole("button", { name: "Apply and save" }).click();
    await page.getByText("Saved to the shared project.").waitFor();
    await frame.getByRole("heading", { name: "Visual editing study" }).waitFor();
  });
  await measure("undoAndReconcileIncludingAutomationMs", async () => {
    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByText("undo saved.").waitFor();
    await frame.getByRole("heading", { name: "My Website" }).waitFor();
  });
  await writeFile(dir + "/browser-performance.json", JSON.stringify({
    browser: browser.version(), node: process.version, platform: process.platform,
    viewport: "1280x900", fixture: "Website starter", samplesPerMeasure: 1, times,
    note: "Wall clock includes Playwright actions and waiting; not a pointer latency benchmark."
  }, null, 2) + "\n");
} finally { await browser?.close(); server.kill(); }
