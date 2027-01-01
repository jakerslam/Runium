import { test, expect } from "@playwright/test";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { zipSync } from "fflate";

test("browser runtime reports the full-stack task fixture without host execution", async ({ page }) => {
  const root = "experimental/native-runtime/fixtures/tasks";
  const files: Record<string, Uint8Array> = {};
  async function collect(dir: string, prefix = "") {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const name = prefix + item.name;
      if (item.isDirectory()) await collect(join(dir, item.name), name + "/");
      else files[name] = await readFile(join(dir, item.name));
    }
  }
  await collect(root);
  const started = performance.now();
  const blocked: string[] = [];
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(page.url()).origin || ["127.0.0.1", "localhost"].includes(url.hostname) || ["blob:", "data:"].includes(url.protocol)) await route.continue();
    else { blocked.push(url.origin); await route.abort(); }
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project" }).click();
  await (await chooser).setFiles({ name: "tasks.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(files)) });
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("tasks");
  const importedMs = Math.round(performance.now() - started);
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  const runStart = performance.now();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const frame = page.frameLocator('iframe[title="Runium Preview"]');
  let taskObserved = false;
  try {
    await frame.getByLabel("Task title").fill("Browser tournament task", { timeout: 10000 });
    await frame.getByRole("button", { name: "Add task" }).click();
    await expect(frame.getByText("Browser tournament task")).toBeVisible({ timeout: 4000 });
    taskObserved = true;
  } catch { /* A missing application is an observation, not a passing workflow. */ }
  const result = { provider: "browser", fixture: "native-runtime/tasks", files: Object.keys(files).length,
    importedMs, observationMs: Math.round(performance.now() - runStart), taskObserved,
    blockedOrigins: [...new Set(blocked)], classification: taskObserved ? "task observed" : "full-stack workflow unverified",
    note: "Network blocked; native processes and server routes are unavailable in this provider." };
  if (process.env.RUNIUM_RUNTIME_RESULTS) {
    await mkdir(process.env.RUNIUM_RUNTIME_RESULTS, { recursive: true });
    await writeFile(join(process.env.RUNIUM_RUNTIME_RESULTS, "browser.json"), JSON.stringify(result, null, 2) + "\n");
  }
});
