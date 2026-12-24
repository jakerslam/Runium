import { expect, test } from "@playwright/test";

test("mobile keeps Simple Dev primary and tablet enables Advanced Dev", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const header = page.locator(".rn-project-header");
  const simple = header.getByRole("button", { name: "Simple Dev", exact: true });
  const advanced = header.getByRole("button", { name: "Advanced Dev", exact: true });
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(simple).toBeVisible();
  await expect(simple).toHaveAttribute("aria-pressed", "true");
  await expect(advanced).toBeHidden();
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 410 });
  await expect(simple).toHaveAttribute("aria-pressed", "true");
  await expect(advanced).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/dx-simple-mobile-390.png", fullPage: true });

  await page.setViewportSize({ width: 820, height: 844 });
  await expect(advanced).toBeVisible();
  await expect(simple).toHaveAttribute("aria-pressed", "true");
  await advanced.click();
  await expect(page.getByRole("toolbar", { name: "Workspace views" })).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/dx-advanced-tablet-820.png", fullPage: true });
});
