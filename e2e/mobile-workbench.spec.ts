import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const key = "lycium.code-studio.playground.preferences.v1";
    const preferences = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(key, JSON.stringify({ ...preferences, advancedOnSmallScreens: true }));
  });
});

test("mobile Advanced Dev switches panes without changing desktop layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const header = page.locator(".rn-project-header");
  const mode = header.getByRole("button", { name: "Simple Dev", exact: true });
  await expect(mode).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  const advanced = header.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const switcher = page.getByRole("navigation", { name: "Workspace panes" });
  await expect(switcher).toBeVisible();
  await expect(switcher.getByText("Panel", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Workspace views" })).toBeHidden();
  const panePicker = switcher.getByRole("combobox", { name: "Workspace panel" });
  await expect(panePicker.locator("option")).toHaveCount(8);
  await expect.poll(() => page.locator(".ly-workbench-canvas .dv-groupview.dv-active-group").evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(340);
  await page.screenshot({ path: "test-results/dx-advanced-mobile-390.png", fullPage: true });
  await panePicker.selectOption({ label: "Explorer" });
  await expect(panePicker.locator("option:checked")).toHaveText("Explorer");
  await expect(page.locator(".ly-workbench-canvas .dv-active-group")).toContainText("Explorer");
  await page.screenshot({ path: "test-results/dx-advanced-mobile-explorer-selected.png", fullPage: true });
  await expect.poll(() => page.locator(".ly-workbench-canvas .dv-groupview.dv-active-group").evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(340);
  await expect.poll(() => switcher.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(switcher).toBeHidden();
  await expect(page.locator(".ly-workbench-sidebar-group .ly-workbench-group-active-title")).toHaveText("Explorer");
  await expect(page.getByRole("region", { name: "Explorer" })).toBeVisible();
  await expect(page.getByRole("tab").filter({ hasText: "Editor" })).toBeVisible();
  await expect(page.getByRole("tab").filter({ hasText: "Preview" })).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/dx-advanced-desktop-1280.png", fullPage: true });
});
