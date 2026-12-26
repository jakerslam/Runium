import { ensureActivityOpen } from "./helpers/activity";
import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

test("opt-in preview capture persists and appears in grid and list without a live preview", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Preview\b/ }).click();
  const tools = page.getByRole("toolbar", { name: "Preview controls" }).getByRole("button", { name: "Preview tools and settings" });
  await tools.click();
  await page.getByRole("button", { name: "Enable automatic thumbnails" }).click();
  await page.getByRole("button", { name: "Enable automatic thumbnails", exact: true }).click();
  await tools.click();
  await expect(page.getByRole("status").filter({ hasText: "Thumbnail updated locally." })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library", exact: true }).click();
  const card = page.getByRole("button", { name: "Open My Sandbox", exact: true });
  await expect(card.locator("img")).toBeVisible();
  await expect.poll(() => card.locator("img").evaluate((image: HTMLImageElement) => {
    if (!image.complete || !image.naturalWidth) return 0;
    const canvas = document.createElement("canvas"); canvas.width = 64; canvas.height = 36;
    const context = canvas.getContext("2d")!; context.drawImage(image, 0, 0, 64, 36);
    const pixels = context.getImageData(0, 0, 64, 36).data;
    const colors = new Set<string>();
    for (let i = 0; i < pixels.length; i += 4) colors.add(`${pixels[i]! >> 4},${pixels[i + 1]! >> 4},${pixels[i + 2]! >> 4}`);
    return colors.size;
  })).toBeGreaterThan(3);
  const captured = await card.locator("img").getAttribute("src");
  if (process.env.RUNIUM_THUMBNAIL_EVIDENCE === "1") {
    await mkdir("docs/quality/evidence/thumbnails", { recursive: true });
    await card.screenshot({ path: "docs/quality/evidence/thumbnails/captured-card.png" });
    await writeFile("docs/quality/evidence/thumbnails/storage.json", JSON.stringify({
      method: "Chromium, synthetic Runium counter preview, local WebP",
      width: 640, height: 360, dataUrlCharacters: captured!.length,
      decodedBytes: Buffer.from(captured!.split(",")[1]!, "base64").length
    }, null, 2) + "\n");
  }
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.reload();
  await expect(card.locator("img")).toBeVisible();
  await card.click();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  const files = page.getByRole("tree", { name: "Project files" });
  await files.getByRole("button", { name: "styles.css", exact: true }).click();
  await page.getByRole("textbox", { name: "Code editor styles.css" }).first().fill(
    "body { display: grid; place-items: center; min-height: 100vh; margin: 0; background: #aabbcc; } .card { background: white; padding: 24px; }"
  );
  await page.getByRole("button", { name: "Preview tools and settings" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Thumbnail updated locally." })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  await page.getByRole("textbox", { name: "Code editor script.js" }).first().fill("const = ;");
  await page.getByRole("button", { name: "Preview tools and settings" }).click();
  await expect(page.getByRole("button", { name: "Download last preview failure" })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library", exact: true }).click();
  await expect(card.locator("img")).not.toHaveAttribute("src", captured!);
  const refreshed = await card.locator("img").getAttribute("src");
  await page.getByRole("button", { name: "List view" }).click();
  await expect(card.locator("img")).toBeVisible();
  await page.getByRole("button", { name: "Actions for My Sandbox" }).click();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  const copy = page.getByRole("button", { name: "Open My Sandbox (Copy)", exact: true });
  await expect(copy.locator("img")).toHaveAttribute("src", refreshed!);
  await page.getByRole("button", { name: "Actions for My Sandbox", exact: true }).click();
  await page.getByRole("button", { name: "Remove thumbnail" }).click();
  await expect(copy.locator("img")).toHaveAttribute("src", refreshed!);
  await expect(card.locator("img")).toHaveCount(0);
  if (process.env.RUNIUM_THUMBNAIL_EVIDENCE === "1") {
    await card.screenshot({ path: "docs/quality/evidence/thumbnails/fallback-list.png" });
    await page.getByRole("button", { name: "Grid view" }).click();
    await card.screenshot({ path: "docs/quality/evidence/thumbnails/fallback-grid.png" });
  }
});

test("credential screens retain the previous thumbnail", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Preview\b/ }).click();
  const tools = page.getByRole("button", { name: "Preview tools and settings" });
  await tools.click();
  await page.getByRole("button", { name: "Enable automatic thumbnails" }).click();
  await page.getByRole("button", { name: "Enable automatic thumbnails", exact: true }).click();
  await tools.click();
  await expect(page.getByRole("status").filter({ hasText: "Thumbnail updated locally." })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library", exact: true }).click();
  const card = page.getByRole("button", { name: "Open My Sandbox", exact: true });
  await expect(card.locator("img")).toBeVisible();
  const previous = await card.locator("img").getAttribute("src");
  await card.click();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "index.html", exact: true }).click();
  await page.getByRole("textbox", { name: "Code editor index.html" }).first().fill(
    '<label>Password<input type="password"></label><p id="count">0</p><button id="dec">-</button><button id="inc">+</button>'
  );
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByLabel("Password")).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2500);
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library", exact: true }).click();
  await expect(card.locator("img")).toHaveAttribute("src", previous!);
});

test("thumbnail quota failure leaves the project editable and preserves source", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Preview\b/ }).click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (this.name === "project-thumbnails") throw new DOMException("Storage full", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  const tools = page.getByRole("button", { name: "Preview tools and settings" }).first();
  await tools.click();
  await page.getByRole("button", { name: "Enable automatic thumbnails" }).click();
  await page.getByRole("button", { name: "Enable automatic thumbnails", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Thumbnail preference could not be saved." })).toBeVisible();
  await page.keyboard.press("Escape");
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "index.html", exact: true }).click();
  await page.getByRole("textbox", { name: "Code editor index.html" }).first().fill("<h1>Still editable</h1>");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "index.html", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" }).first()).toContainText("Still editable");
});
