import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";

test("Home navigation, template discovery and settings search remain usable", async ({ page }) => {
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  const nav = page.getByRole("navigation", { name: "Home navigation" });
  await nav.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search templates" }).fill("Vanilla HTML");
  const card = page.locator(".home-starter-card").filter({ has: page.getByRole("heading", { name: "Vanilla HTML starter" }) });
  await expect(card).toBeVisible();
  await expect(page.locator(".home-starter-card")).toHaveCount(1);
  await card.getByRole("button", { name: "Preview" }).click();
  await expect(card.getByText("Starter files")).toBeVisible();
  await card.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("dialog", { name: "New project" })).toBeVisible();
  await page.keyboard.press("Escape");
  await nav.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("searchbox", { name: "Find a setting" }).fill("version");
  await expect(page.getByRole("button", { name: /About Runium/ })).toBeVisible();
  await page.getByRole("button", { name: /About Runium/ }).click();
  await expect(page.getByRole("region", { name: "About Runium" })).toBeVisible();
  await expect(page.getByRole("region", { name: "About Runium" }).getByText("By Protheus Labs", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("region", { name: "Device profile" })).toBeVisible();
  await page.goBack();
  await expect(nav).toBeVisible();
});

test("Phone navigation can open, dismiss and navigate without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  await toggle.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Home navigation" })).toBeHidden();
  await toggle.click();
  await page.getByRole("button", { name: "Trash", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Trash", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trash is empty" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
