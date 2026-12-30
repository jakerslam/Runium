import { dismissHomeInvitation } from "./helpers/homeInvitation";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const colorScheme of ["light", "dark"] as const) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`fresh and returning home at ${viewport.width}px in ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
      await dismissHomeInvitation(page);
      await expect(page.getByRole("heading", { name: /One workspace/ })).toBeVisible();
      await expect(page.getByRole("button", { name: "Create project", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Import project" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByRole("button", { name: "Try an example" }).click();
      await expect(page).toHaveURL(/#\/studio\//);
      await page.goto("/");
      await dismissHomeInvitation(page);
      await expect(page.getByRole("heading", { name: "Continue working" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Open Counter example" })).toBeVisible();
      await expect(page.getByRole("heading", { name: /One workspace/ })).toBeHidden();
      await page.reload();
      await dismissHomeInvitation(page);
      await page.getByRole("button", { name: "Open Counter example" }).click();
      await expect(page).toHaveURL(/#\/studio\//);
    });
  }
}

test("fresh home import and project creation remain available", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Import project" }).click();
  await expect(page.getByRole("heading", { name: "Import", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /ZIP archive/ })).toBeVisible();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Overview" }).click();
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Project name").fill("Launch test");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/#\/studio\//);
});


test("fresh home meets automated accessibility checks", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("heading", { name: /One workspace/ })).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations).toEqual([]);
});
