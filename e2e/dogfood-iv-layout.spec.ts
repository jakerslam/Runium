import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { openProjectSettings, closeProjectSettings } from "./helpers/projectMenu";

for (const width of [1024, 1280, 1440, 1920, 2560]) {
  test("preview expansion restores the workspace at " + width + "px", async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/workspace");
    const advanced = page.getByRole("button", { name: "Advanced Dev" });
    if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
    const slot = page.locator("[data-runium-preview-slot]");
    await expect(slot).toBeVisible();
    const before = await slot.boundingBox();
    const editor = await page.locator(".cm-editor").first().boundingBox();
    expect(before?.width).toBeGreaterThan(0);
    expect(editor?.width).toBeGreaterThan(0);
    await page.screenshot({ path: info.outputPath("workspace-before.png") });
    await page.getByRole("button", { name: "Expand preview" }).click();
    const expanded = page.getByRole("region", { name: "Expanded preview" });
    await expect(expanded).toBeVisible();
    const after = await slot.boundingBox();
    expect(after!.width).toBeGreaterThan(before!.width);
    await expect(page.getByTitle("Runium Preview")).toBeVisible();
    await page.screenshot({ path: info.outputPath("preview-expanded.png") });
    await expanded.getByRole("button", { name: "Return to workspace" }).click();
    await expect(expanded).toHaveCount(0);
    await expect.poll(async () => Math.abs((await slot.boundingBox())!.width - before!.width)).toBeLessThan(3);
    console.log("DOGFOOD_IV_LAYOUT", JSON.stringify({ width, preview: before?.width, editor: editor?.width, expanded: after?.width }));
  });
}

for (const fixture of ["portfolio.zip", "dashboard.zip", "inventory.zip"]) {
  for (const width of [1024, 1280, 1440, 1920, 2560]) {
    test("imported " + fixture + " stays reviewable at " + width + "px", async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      const consoleMessages: string[] = [];
      const runtimeErrors: string[] = [];
      page.on("console", message => consoleMessages.push(`${message.type()}: ${message.text().slice(0, 1000)}`));
      page.on("pageerror", error => runtimeErrors.push(error.message.slice(0, 1000)));
      await page.goto("/workspace");
      await page.getByRole("button", { name: "Project Options" }).click();
      const upload = page.locator('input[type=file][accept=".html,.htm,.zip"]');
      const location = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../docs/quality/dogfood-iv-evidence", fixture);
      await upload.setInputFiles(location);
      await expect(page.getByRole("combobox", { name: "Select project" })).toBeVisible();
      const advanced = page.getByRole("button", { name: "Advanced Dev" });
      if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
      await page.getByRole("button", { name: "Run", exact: true }).click();
      const title = fixture === "portfolio.zip" ? "Alex Morgan" : fixture === "dashboard.zip" ? "Signal dashboard" : "Stockroom inventory";
      const frame = page.frameLocator('iframe[title="Runium Preview"]');
      try {
        await expect(frame.getByRole("heading", { name: title })).toBeVisible({ timeout: 30000 });
      } catch (error) {
        const rendered = await page.locator('iframe[title="Runium Preview"]').evaluate(iframe => {
          try { return (iframe as HTMLIFrameElement).contentDocument?.documentElement?.outerHTML ?? "iframe document unavailable"; }
          catch { return "iframe document is not readable"; }
        }).catch(() => "iframe document unavailable");
        const pageDiagnostics = await page.locator('[role="alert"], .cp-build-output, .cp-problems-panel, [aria-label="Problem list"]').allTextContents().catch(() => []);
        const dependencyResolutionErrors = pageDiagnostics.filter(message => /dependenc|package|import|resolve|module/i.test(message));
        const compilerErrors = pageDiagnostics.filter(message => !dependencyResolutionErrors.includes(message));
        const importedProject = await page.evaluate(async () => {
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open("lycium-code-studio", 3);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
          try {
            const records = await new Promise<Array<{ name?: string; files?: Array<{ name: string }>; entryFile?: string }>>((resolve, reject) => {
              const request = db.transaction("project-records", "readonly").objectStore("project-records").getAll();
              request.onsuccess = () => resolve(request.result);
              request.onerror = () => reject(request.error);
            });
            return records.find(project => project.files?.some(file => file.name === "App.tsx")) ?? null;
          } finally { db.close(); }
        }).catch(() => null);
        await info.attach("preview-failure-diagnostics.json", { body: JSON.stringify({
          fixture, viewport: width,
          importedManifest: importedProject?.files?.map(file => file.name) ?? "project record unavailable",
          selectedEntry: importedProject?.entryFile ?? "entry point unavailable",
          compilerErrors, dependencyResolutionErrors, previewConsoleMessages: consoleMessages,
          runtimeExceptions: runtimeErrors, renderedIframeContent: rendered,
        }, null, 2), contentType: "application/json" });
        throw error;
      }
      const slot = page.locator("[data-runium-preview-slot]");
      await expect(slot).toBeVisible();
      const before = await slot.boundingBox();
      const editor = await page.locator(".cm-editor").first().boundingBox();
      expect(before?.width).toBeGreaterThan(0);
      expect(editor?.width).toBeGreaterThan(0);
      await page.screenshot({ path: info.outputPath("workspace-before.png") });
      await page.getByRole("button", { name: "Expand preview" }).click();
      const expanded = page.getByRole("region", { name: "Expanded preview" });
      await expect(expanded).toBeVisible();
      const after = await slot.boundingBox();
      expect(after!.width).toBeGreaterThan(before!.width);
      await page.screenshot({ path: info.outputPath("preview-expanded.png") });
      await expanded.getByRole("button", { name: "Return to workspace" }).click();
      await expect.poll(async () => Math.abs((await slot.boundingBox())!.width - before!.width)).toBeLessThan(3);
      console.log("DOGFOOD_IV_IMPORTED_LAYOUT", JSON.stringify({ fixture, width, preview: before?.width, editor: editor?.width, expanded: after?.width }));
    });
  }
}

test("exact dashboard archive persists and survives source ZIP export and reimport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const input = page.locator('input[type=file][accept=".html,.htm,.zip"]');
  const fixture = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../docs/quality/dogfood-iv-evidence/dashboard.zip");
  await input.setInputFiles(fixture);
  await expect(page.getByRole("combobox", { name: "Select project" })).toBeVisible();
  const advanced = page.getByRole("button", { name: "Advanced Dev" });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const settings = await openProjectSettings(page);
  await settings.getByRole("checkbox", { name: "Auto-run preview after edits" }).uncheck();
  await closeProjectSettings(page);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Signal dashboard" })).toBeVisible();
  // A pending auto-run must not replace a manually started document.
  await expect(async () => {
    await preview.getByRole("heading", { name: "Signal dashboard" }).evaluate(element => {
      element.ownerDocument.documentElement.dataset.manualRun = "stable";
    });
  }).toPass({ timeout: 10000 });
  const search = preview.getByRole("textbox", { name: "Search metrics" });
  // The first preview can be replaced while the initial build settles.
  // Verify the filtered UI before continuing, retrying only the same input.
  await expect(async () => {
    await search.fill("Retention");
    await expect(search).toHaveValue("Retention", { timeout: 1000 });
    await expect(preview.getByRole("heading", { name: "78%" })).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await expect(preview.getByRole("heading", { name: "62%" })).toBeVisible();
  await expect(preview.getByRole("heading", { name: "78%" })).toHaveCount(0);
  await preview.getByRole("heading", { name: "Signal dashboard" }).evaluate(() => new Promise(resolve => setTimeout(resolve, 800)));
  expect(await preview.getByRole("heading", { name: "Signal dashboard" }).evaluate(element => element.ownerDocument.documentElement.dataset.manualRun)).toBe("stable");
  await expect(search).toHaveValue("Retention");
  await search.fill("not a metric");
  await expect(preview.getByText("No matching metrics", { exact: true })).toBeVisible();
  await search.fill("");
  await preview.getByRole("combobox", { name: "Period" }).selectOption("Week");
  await expect(preview.getByRole("heading", { name: "43%" })).toBeVisible();
  await preview.getByRole("combobox", { name: "Period" }).selectOption("All");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  const reloadedAdvanced = page.getByRole("button", { name: "Advanced Dev" });
  if (await reloadedAdvanced.getAttribute("aria-pressed") !== "true") await reloadedAdvanced.click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const persistedPreview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(persistedPreview.getByRole("heading", { name: "Signal dashboard" })).toBeVisible();

  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator(".rn-project-submenu").filter({ hasText: "Export" }).locator("summary").click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click();
  const download = await downloadPromise;
  const downloadedPath = await download.path();
  expect(downloadedPath).toBeTruthy();
  const exported = await readFile(downloadedPath!);
  const entries = await import("fflate").then(({ unzipSync }) => unzipSync(exported));
  expect(Object.keys(entries)).toEqual(expect.arrayContaining(["index.html", "App.tsx", "styles.css", "src/components/Metric.tsx", "src/data.ts"]));

  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Import project", exact: true }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: download.suggestedFilename(), mimeType: "application/zip", buffer: exported });
  await page.getByRole("combobox", { name: "Select project" }).click();
  await expect(page.getByRole("option")).toHaveCount(3, { timeout: 15_000 });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Signal dashboard" })).toBeVisible();
});
