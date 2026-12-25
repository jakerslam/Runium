import { expect, test } from "@playwright/test";

test("Development Coordination: local drag-and-drop moves task to Blocked column", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/home/development");
  await page.getByRole("button", { name: "Local only", exact: true }).click();
  await page.getByText(/Local-only mode/i).waitFor();

  await page.getByRole("button", { name: "New task", exact: true }).click();
  await page.getByPlaceholder("Fix editor focus after Escape").fill("Drag status test");
  await page.getByRole("button", { name: "Create task", exact: true }).click();

  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  const card = page.getByLabel("Task board").getByRole("button", { name: /Drag status test/ });
  await expect(card).toBeVisible();

  const blockedColumn = page.getByLabel("Blocked", { exact: true });
  await card.dragTo(blockedColumn);
  await expect(blockedColumn.getByRole("button", { name: /Drag status test/ })).toBeVisible({ timeout: 5000 });
});