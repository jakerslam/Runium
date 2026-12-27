// Exercise a public import in an isolated browser profile. No repository writes.
import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ acceptDownloads: true });
let clicks = 0;
await page.exposeFunction("recordClick", () => clicks++);
await page.addInitScript(() => document.addEventListener("click", () => window.recordClick(), true));
const start = performance.now();
try {
  await page.goto((process.env.RUNIUM_DOGFOOD_URL || "https://runium.vercel.app/") + "#/home/overview");
  await page.getByRole("button", { name: "Import project", exact: true }).click();
  await page.getByRole("button", { name: /GitHub repository/ }).click();
  await page.getByLabel("Repository URL").fill("https://github.com/sindresorhus/is-plain-obj");
  await page.getByRole("button", { name: "Import repository" }).click();
  await expect(page).toHaveURL(/#\/studio\//, { timeout: 90000 });
  const importMs = Math.round(performance.now() - start);
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("button", { name: "New file", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "New file", exact: true }).click();
  await page.getByPlaceholder("src/utils.js").fill("index.html");
  await page.getByPlaceholder("src/utils.js").press("Enter");
  await page.getByRole("textbox", { name: "Code editor index.html" }).click();
  await page.keyboard.insertText("<!doctype html><html><body><h1>Runium public workflow</h1></body></html>");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Runium public workflow" })).toBeVisible();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Runium public workflow" })).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator(".rn-project-submenu").filter({ hasText: "Export" }).locator("summary").click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click();
  const download = await pending;
  console.log(JSON.stringify({ publicImport: true, edit: true, preview: true, saveReload: true, export: true,
    clicks, importMs, elapsedMs: Math.round(performance.now() - start), download: download.suggestedFilename() }));
} finally { await browser.close(); }
