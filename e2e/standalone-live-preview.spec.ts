import { test, expect } from "@playwright/test";

test("detached preview follows browser edits and keeps a manual refresh control", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  const panelCatalog = page.getByRole("dialog", { name: "Add a workspace panel" });
  await panelCatalog.getByRole("button", { name: /^Preview\b/ }).click();
  const previewTools = page.getByRole("toolbar", { name: "Preview controls" }).getByRole("button", { name: "Preview tools and settings" });
  await expect(previewTools).toBeVisible();
  await previewTools.click();
  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("group", { name: "Preview tools and settings" }).getByRole("button", { name: "Open in new tab" }).click();
  const popup = await popupPromise;
  const preview = popup.frameLocator("iframe[title$='preview']");
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();

  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("<h1>Detached preview updated</h1>");
  await expect(preview.getByRole("heading", { name: "Detached preview updated" })).toBeVisible({ timeout: 20_000 });
  await expect(popup.getByRole("status")).toContainText("Live preview · updated");
  const secondPreview = await page.context().newPage();
  await secondPreview.goto(popup.url());
  await expect(secondPreview.frameLocator("iframe[title$='preview']").getByRole("heading", { name: "Detached preview updated" })).toBeVisible();

  await popup.getByRole("button", { name: "Refresh preview" }).click();
  await expect(preview.getByRole("heading", { name: "Detached preview updated" })).toBeVisible();
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("<h1>Reconnected preview</h1>");
  await expect(preview.getByRole("heading", { name: "Reconnected preview" })).toBeVisible({ timeout: 20_000 });
  await expect(secondPreview.frameLocator("iframe[title$='preview']").getByRole("heading", { name: "Reconnected preview" })).toBeVisible();
  await secondPreview.close();
  await popup.close();
});
