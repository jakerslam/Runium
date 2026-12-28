import { expect, test } from "@playwright/test";

test("disconnected welcome opens AI settings", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByRole("heading", { name: "What are we building?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Explain this project" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await expect(page.getByRole("button", { name: "Close AI Connections" })).toBeVisible();
});

test("conversation title actions persist and support keyboard navigation", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const trigger = page.locator(".rn-vibe-title-trigger");
  await expect(trigger).toBeVisible();
  await trigger.click();
  const menu = page.getByRole("menu", { name: "Conversation actions" });
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /Pin/ }).click();
  await trigger.click();
  await expect(menu.getByRole("menuitem", { name: /Unpin/ })).toBeVisible();
  await menu.getByRole("menuitem", { name: "Copy", exact: true }).click();
  await expect(menu.getByRole("menuitem", { name: "Copy title" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu.getByRole("menuitem", { name: /Unpin/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole("menuitem", { name: /Mark as unread/ }).click();
  await trigger.click();
  await expect(menu.getByRole("menuitem", { name: /Mark as read/ })).toBeVisible();
  await menu.getByRole("menuitem", { name: /Archive/ }).click();
  await page.getByRole("button", { name: "Show archived" }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await page.locator(".rn-vibe-sidebar-row:has(.rn-vibe-unread-dot) .rn-vibe-sidebar-open").click();
  await trigger.click();
  await menu.getByRole("menuitem", { name: /Restore/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Conversation restored." })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await trigger.click();
  await expect(menu.getByRole("menuitem", { name: /Unpin/ })).toBeVisible();
});
