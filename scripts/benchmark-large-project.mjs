import { chromium } from "@playwright/test";
import { zipSync, unzipSync, strToU8 } from "fflate";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";

const base = process.env.RUNIUM_STUDIO_ORIGIN || "http://127.0.0.1:5231";
const counts = (process.env.RUNIUM_FILE_COUNTS || "100,500,1000,2500,5000,10000").split(",").map(Number);
const output = process.env.RUNIUM_SCALE_OUTPUT || "/tmp/runium-scale.json";
const browser = await chromium.launch();
const results = [];
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
try {
  for (const count of counts) {
    if (!Number.isInteger(count) || count < 2 || count > 12000) throw new Error("File count outside import limits");
    const files = { "index.html": strToU8("<h1>Scale fixture</h1>") };
    for (let i = 1; i < count; i++) files[`src/group-${Math.floor(i / 100)}/module-${i}.js`] = strToU8(`export const value = ${i};\n`);
    const archive = zipSync(files, { level: 0 });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const result = { count, timingsMs: {}, errors: [] };
    async function measure(name, action) {
      const start = performance.now();
      try { return await action(); }
      catch (error) { result.errors.push({ stage: name, error: String(error).slice(0, 400) }); throw error; }
      finally { result.timingsMs[name] = Math.round(performance.now() - start); }
    }
    try {
      await page.goto(base + "/workspace");
      await measure("import", async () => {
        await page.getByRole("button", { name: "Project Options" }).click();
        const chooser = page.waitForEvent("filechooser");
        await page.getByRole("button", { name: "Import project" }).click();
        await (await chooser).setFiles({ name: `scale-${count}.zip`, mimeType: "application/zip", buffer: Buffer.from(archive) });
        await page.getByRole("combobox", { name: "Select project" }).filter({ hasText: `scale-${count}` }).waitFor({ timeout: 120000 });
      });
      await measure("openPro", async () => {
        await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
        await page.getByRole("textbox", { name: /Code editor/ }).first().waitFor({ timeout: 120000 });
      });
      const name = `module-${count - 1}.js`;
      await measure("quickOpen", async () => {
        await page.keyboard.press("ControlOrMeta+p");
        const dialog = page.getByRole("dialog", { name: "Open file" });
        await dialog.getByRole("searchbox").fill(name);
        await page.keyboard.press("Enter");
        await page.getByRole("textbox", { name: "Code editor src/group-" + Math.floor((count - 1) / 100) + "/" + name }).waitFor();
      });
      await measure("editSave", async () => {
        const editor = page.getByRole("textbox", { name: /Code editor/ }).first();
        await editor.click();
        await page.keyboard.press("End");
        await page.keyboard.type(" // edited");
        await page.keyboard.press("ControlOrMeta+s");
        await page.locator('[data-save-state="saved"]').waitFor();
      });
      await measure("switchFile", async () => {
        await page.keyboard.press("ControlOrMeta+p");
        await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill("index.html");
        await page.keyboard.press("Enter");
        await page.getByRole("textbox", { name: "Code editor index.html" }).waitFor();
      });
      await measure("reload", async () => {
        await page.reload();
        await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
        await page.getByRole("textbox", { name: /Code editor/ }).first().waitFor({ timeout: 120000 });
      });
      await measure("search", async () => {
        await page.keyboard.press("ControlOrMeta+p");
        const dialog = page.getByRole("dialog", { name: "Open file" });
        await dialog.getByRole("searchbox").fill(name);
        await dialog.getByText(name, { exact: false }).first().waitFor();
        await page.keyboard.press("Escape");
      });
      result.memory = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null);
      await measure("export", async () => {
        await page.getByRole("button", { name: "Project Options" }).click();
        const menu = page.getByRole("region", { name: "Project options" }).locator(".rn-project-submenu").filter({ hasText: "Export" });
        if (!await menu.evaluate(el => el.open)) await menu.locator("summary").click();
        const download = page.waitForEvent("download", { timeout: 120000 });
        await menu.getByRole("button", { name: "Source ZIP", exact: true }).click();
        const exported = unzipSync(await readFile((await (await download).path())));
        const editedName = `src/group-${Math.floor((count - 1) / 100)}/module-${count - 1}.js`;
        result.integrity = Object.keys(files).every(name => exported[name] && (name === editedName
          ? new TextDecoder().decode(exported[name]).includes("// edited")
          : digest(files[name]) === digest(exported[name])));
        result.exportedFiles = Object.keys(exported).length;
      });
    } catch { /* Keep the failure and continue with the next size. */ }
    finally { await context.close(); results.push(result); await writeFile(output, JSON.stringify({ browser: "Chromium", results }, null, 2) + "\n"); }
    console.log(count, result.timingsMs, result.errors.length ? "incomplete" : "complete");
  }
} finally { await browser.close(); }
