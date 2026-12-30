import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect as playwrightExpect, test } from "@playwright/test";
const expect = playwrightExpect.configure({ timeout: 30_000 });

test("Home is the root and legacy Home links resolve to it", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  const nav = page.getByRole("navigation", { name: "Home navigation" });
  await expect(page.getByRole("heading", { name: "One workspace. Multiple ways to build." })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Overview", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("button", { name: "Library", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  await nav.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "One workspace. Multiple ways to build." })).toBeVisible();
  await page.goto("/#/home/overview");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "One workspace. Multiple ways to build." })).toBeVisible();
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await page.getByLabel("Project name").fill("Home navigation test");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/#\/studio\//);
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});
