import { test, expect } from "@playwright/test";

test("mobile Simple Dev inserts editable structures and preserves them after reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  const shortcuts = page.getByLabel("Mobile code shortcuts");
  await shortcuts.getByRole("button", { name: "Insert", exact: true }).click();
  await shortcuts.getByRole("button", { name: "Form", exact: true }).click();
  await expect(editor).toContainText("<form>");
  await page.keyboard.insertText("Email");
  await shortcuts.getByRole("button", { name: "Next field" }).click();
  await shortcuts.getByRole("button", { name: "Undo" }).click();
  await shortcuts.getByRole("button", { name: "Redo" }).click();
  await expect(editor).toContainText("Email");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').locator("form")).toHaveCount(1);
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible().catch(async () => {
    await expect(page.getByText("Save failed", { exact: true })).toHaveCount(0);
    await page.waitForTimeout(1500);
  });
  await page.reload();
  await expect(editor).toContainText("Email");
});
