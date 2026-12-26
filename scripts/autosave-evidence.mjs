import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.RUNIUM_URL ?? "http://127.0.0.1:5342";
const phase = process.env.EVIDENCE_PHASE ?? "after";
const directory = "docs/quality/evidence/autosave";
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
const samples = [];
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto(base + "/workspace");
    if (width > 600) await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
    await page.locator(".rn-project-header").screenshot({ path: `${directory}/${phase}-${width}.png` });
    if (phase === "after" && width === 1440) {
      const editor = page.getByRole("textbox", { name: "Code editor index.html" }).first();
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        await editor.fill(`<h1>Autosave sample ${i}</h1>`);
        await page.getByText("Saving…", { exact: true }).waitFor();
        await page.getByText("Saved locally", { exact: true }).waitFor();
        samples.push(Math.round(performance.now() - start));
      }
    }
    await context.close();
  }
  if (samples.length) await writeFile(`${directory}/timing.json`, JSON.stringify({
    description: "Wall-clock milliseconds from editor fill to Saved locally, including browser automation overhead.",
    debounceMs: 250, maxWaitMs: 1500, samples
  }, null, 2) + "\n");
} finally { await browser.close(); }
