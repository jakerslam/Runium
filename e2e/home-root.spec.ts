import { expect as playwrightExpect, test } from "@playwright/test";
const expect = playwrightExpect.configure({ timeout: 30_000 });

test("Home is the root and legacy Home links resolve to it", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Home navigation" });
  await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("button", { name: "Library", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  await nav.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
  await page.goto("/#/home/overview");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
  await page.getByRole("link", { name: "Workspace", exact: true }).first().click();
  await expect(page).toHaveURL(/\/workspace$/);
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});
