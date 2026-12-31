import { test, expect } from "@playwright/test";
import { dismissHomeInvitation } from "./helpers/homeInvitation";

test("Vibe connections reopen at the root and mobile view buttons remain compact", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const vibe = page.getByRole("button", { name: "Vibe Code", exact: true });
  await expect(vibe).toHaveCSS("min-height", "34px");
  await vibe.click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Connect to Runium" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /AI models/ }).click();
  await expect(page.getByRole("heading", { name: "Connect AI" })).toBeVisible();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /External coding agents/ })).toBeVisible();
});

test("home displays the local holiday greeting", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 25, 12));
  await page.goto("/");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("heading", { name: "Merry Christmas" })).toBeVisible();
});
