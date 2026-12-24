// Browser portion of the disposable interaction benchmark.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";

const browser = await chromium.launch();
const page = await browser.newPage();
page.setDefaultTimeout(12000);
let clicks = 0, entries = 0;
const click = async locator => { await locator.click(); clicks++; };
const started = performance.now();
try {
  await page.goto("http://localhost:5174");
  await click(page.getByRole("button", { name: "Project Options" }));
  await click(page.getByRole("button", { name: "AI Connections" }));
  const dialog = page.getByRole("dialog", { name: "AI Connections" });
  if (process.env.RUNIUM_REPLAY_MODE === "manual") {
    await dialog.getByText("Runium Companion running").waitFor();
    const input = dialog.getByLabel("Pairing code", { exact: true });
    if (!(await input.isVisible())) await click(dialog.getByText("Manual pairing", { exact: true }));
    const info = JSON.parse(await readFile(join(process.env.RUNIUM_REPLAY_HOME, ".runium-mcp", "session.json"), "utf8"));
    await input.fill(info.code); entries++;
    await click(dialog.getByRole("button", { name: "Authorize workspace" }));
  } else {
    await dialog.getByText("Runium Companion running").waitFor();
    if (process.env.RUNIUM_REPLAY_SCREENSHOT) await dialog.screenshot({ path: "docs/design/evidence/companion-discovered.png" });
    await click(dialog.getByRole("button", { name: "Connect workspace" }));
  }
  await dialog.getByText("Workspace paired", { exact: true }).waitFor();
  console.log(JSON.stringify({ mode: process.env.RUNIUM_REPLAY_MODE, clicks, entries, browserMs: Math.round(performance.now() - started) }));
} finally { await browser.close(); }
