import { test, expect } from "@playwright/test";

test("detached preview follows browser edits and keeps a manual refresh control", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("combobox", { name: "Workspace layout" }).selectOption({ label: "Default development" });
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Preview tools and settings" }).click();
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

  await popup.getByRole("button", { name: "Refresh preview" }).click();
  await expect(preview.getByRole("heading", { name: "Detached preview updated" })).toBeVisible();
  await popup.close();
});
