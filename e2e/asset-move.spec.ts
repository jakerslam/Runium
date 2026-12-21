import { expect, test } from "@playwright/test";

test("explorer rename preserves responsive local image references", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("tab", { name: /Explorer/ }).click();

  const html = page.locator('[aria-label="Code editor index.html"]');
  await html.fill('<img src="/image.svg" srcset="./image.svg 1x, /image.svg 2x">');
  await expect(html).toContainText('<img src="/image.svg" srcset="./image.svg 1x, /image.svg 2x">');
  await expect(page.getByRole("button", { name: "index.html •", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "New file or folder" }).click();
  await page.getByRole("button", { name: "New File", exact: true }).click();
  await page.locator("input:focus").fill("image.svg");
  await page.locator("input:focus").press("Enter");
  await expect(page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "image.svg", exact: true })).toBeVisible();

  const fileTree = page.getByRole("tree", { name: "Project files" });
  await fileTree.getByRole("button", { name: "File actions for image.svg" }).click();
  await expect(page.getByRole("group", { name: "Actions for image.svg" }).getByRole("button", { name: "Rename", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/asset-rename-menu-before.png", fullPage: true });
  await Promise.all([
    page.waitForEvent("dialog").then(dialog => dialog.accept("renamed.svg")),
    page.getByRole("group", { name: "Actions for image.svg" }).getByRole("button", { name: "Rename", exact: true }).click(),
  ]);
  await expect(fileTree.getByRole("button", { name: "renamed.svg", exact: true })).toBeVisible();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "index.html", exact: true }).click();
  await expect(html).toContainText('<img src="/renamed.svg" srcset="./renamed.svg 1x, /renamed.svg 2x">');
  await page.screenshot({ path: "test-results/asset-rename-repaired-after.png", fullPage: true });
});
