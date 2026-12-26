import { expect, test } from "@playwright/test";

test("Pro Dev exposes workflows alongside editor commands and library renders a live project", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const commands = page.getByRole("group", { name: "Pro Dev commands" });
  await expect(commands.getByRole("button", { name: "Workflows" })).toBeVisible();
  await commands.getByRole("button", { name: "Workflows" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library", exact: true }).click();
  const card = page.getByRole("button", { name: "Open My Sandbox", exact: true });
  await expect(card.locator('iframe[title="Project UI preview"]')).toBeAttached({ timeout: 30_000 });
  await expect(page.frameLocator('iframe[title="Project UI preview"]').locator("body")).not.toBeEmpty();
});
