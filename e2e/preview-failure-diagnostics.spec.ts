import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strToU8, zipSync } from "fflate";

async function importProject(page: Page, source: string) {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const archive = zipSync({
    "index.html": strToU8('<div id="root"></div><script type="module" src="./App.tsx"></script>'),
    "App.tsx": strToU8(source),
  });
  await page.locator('input[type=file][accept=".html,.htm,.zip"]').setInputFiles({ name: "failure.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  await expect(page.getByRole("combobox", { name: "Select project" })).toBeVisible();
  const advanced = page.getByRole("button", { name: "Pro Dev" });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
}

async function downloadReport(page: Page) {
  const tools = page.getByRole("button", { name: "Preview tools and settings" });
  await tools.click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download last preview failure" }).click();
  return JSON.parse(await readFile((await (await download).path())!, "utf8"));
}

test("failed compilation reports the manifest, entry and resolution error", async ({ page }) => {
  await importProject(page, 'import "./missing.ts";');
  // A failed build may retain the previous live preview. The report is the
  // stable observable result for both fresh and stale previews.
  const report = await downloadReport(page);
  expect(report.phase).toBe("compile");
  expect(report.selectedEntry).toBe("App.tsx");
  expect(report.manifest.map((file: { path: string }) => file.path)).toEqual(expect.arrayContaining(["index.html", "App.tsx"]));
  expect(report.compilerErrors.join(" ")).toMatch(/missing/);
  expect(report.dependencyErrors.join(" ")).toMatch(/missing/);
});

test("runtime failure captures console and rendered document", async ({ page }) => {
  await importProject(page, 'document.getElementById("root")!.textContent = "Rendered sentinel"; console.log("Console sentinel"); throw new Error("Runtime sentinel");');
  const tools = page.getByRole("button", { name: "Preview tools and settings" });
  await tools.click();
  await expect(page.getByRole("button", { name: "Download last preview failure" })).toBeVisible();
  await page.keyboard.press("Escape");
  const report = await downloadReport(page);
  expect(report.phase).toBe("runtime");
  expect(report.runtimeExceptions.join(" ")).toMatch(/Runtime sentinel/);
  expect(report.consoleMessages.map((entry: { text: string }) => entry.text).join(" ")).toMatch(/Console sentinel/);
  await expect.poll(async () => report.renderedIframe?.html ?? "").toContain("Rendered sentinel");
});
