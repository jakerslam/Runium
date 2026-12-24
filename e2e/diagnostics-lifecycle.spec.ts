import { expect, test } from "@playwright/test";

test("Problems navigation follows an HTML warning and clears after the source is fixed", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();

  const editor = page.locator(".cm-content[contenteditable='true']:visible").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText('<img src="photo.png">');

  await page.getByText("Problems", { exact: true }).first().click();
  const panel = page.getByRole("region", { name: "Problems" });
  const warning = panel.getByRole("listitem").filter({ hasText: '<img> element is missing an alt attribute.' });
  await expect(warning).toBeVisible();
  await warning.click();
  await expect(editor).toBeVisible();

  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText('<img src="photo.png" alt="A portrait">');
  await expect(panel.getByRole("listitem").filter({ hasText: '<img> element is missing an alt attribute.' })).toHaveCount(0);
});
