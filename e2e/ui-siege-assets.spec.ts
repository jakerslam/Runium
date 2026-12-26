import { ensureActivityOpen } from "./helpers/activity";
import { expect, test } from "@playwright/test";

test("binary assets open as preview tabs and survive reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Explorer actions" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "Upload Files" }).click();
  await (await chooser).setFiles([
    { name: "picture.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64") },
    { name: "document.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
  ]);
  const tree = page.getByRole("tree", { name: "Project files" });
  await tree.getByRole("button", { name: "picture.png", exact: true }).click();
  const image = page.getByRole("img", { name: "picture.png" });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "picture.png", exact: true }).and(page.locator(".cp-tab"))).toBeVisible();
  await tree.getByRole("button", { name: "document.pdf", exact: true }).click();
  await expect(page.locator('iframe[title="Preview document.pdf"]')).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  await tree.getByRole("button", { name: "picture.png", exact: true }).click();
  await expect(image).toBeVisible();
});
