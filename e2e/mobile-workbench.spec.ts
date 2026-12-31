import { expect, test } from "@playwright/test";

test("mobile keeps Simple Dev primary and tablet enables Pro Dev", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const header = page.locator(".rn-project-header");
  const simple = header.getByRole("button", { name: "Simple Dev", exact: true });
  const advanced = header.getByRole("button", { name: "Pro Dev", exact: true });
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(simple).toBeVisible();
  await expect(simple).toHaveAttribute("aria-pressed", "true");
  await expect(advanced).toBeHidden();
  await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" }).click();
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

test("phone Pro Dev switches panes when the user has enabled it", async ({ page }) => {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const key = "lycium.code-studio.playground.preferences.v1";
    const preferences = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(key, JSON.stringify({ ...preferences, advancedOnSmallScreens: true }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const header = page.locator(".rn-project-header");
  const advanced = header.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const switcher = page.getByRole("navigation", { name: "Workspace panes" });
  await expect(switcher).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Workspace views" })).toBeHidden();
  const panePicker = switcher.getByRole("combobox", { name: "Workspace panel" });
  await expect(panePicker.locator("option")).toHaveCount(8);
  await panePicker.selectOption({ label: "Explorer" });
  await expect(page.locator(".ly-workbench-canvas .dv-active-group")).toContainText("Explorer");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
