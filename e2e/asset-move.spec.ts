import { expect, test } from "@playwright/test";

test("explorer rename preserves responsive local image references", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const files = page.getByRole("button", { name: "Files", exact: true });
  if (await files.getAttribute("aria-pressed") !== "true") await files.click();

  const html = page.locator('[aria-label="Code editor index.html"]');
  await html.fill('<img src="/image.svg" srcset="./image.svg 1x, /image.svg 2x">');
  await expect(html).toContainText('<img src="/image.svg" srcset="./image.svg 1x, /image.svg 2x">');
  await expect(page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "index.html", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await page.getByRole("menuitem", { name: "New File", exact: true }).click();
  await page.locator("input:focus").fill("image.svg");
  await page.locator("input:focus").press("Enter");
  await expect(page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "image.svg", exact: true })).toBeVisible();

  const tree = page.getByRole("tree", { name: "Project files" });
  await tree.getByRole("button", { name: "File actions for image.svg" }).click();
  await page.getByRole("group", { name: "Actions for image.svg" }).getByRole("button", { name: "Rename" }).click();
  const rename = page.getByRole("textbox", { name: "Rename image.svg before its extension" });
  await expect(rename).toBeFocused();
  await expect(rename).toHaveValue("image");
  await rename.fill("renamed");
  await rename.press("Enter");
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "index.html", exact: true }).click();
  await expect(html).toContainText('<img src="/renamed.svg" srcset="./renamed.svg 1x, /renamed.svg 2x">');
  await page.screenshot({ path: "test-results/asset-rename-repaired-after.png", fullPage: true });
});
