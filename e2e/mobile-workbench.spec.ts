import { expect, test } from "@playwright/test";

test("mobile Advanced Dev switches panes without changing desktop layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const header = page.locator(".rn-project-header");
  const mode = header.getByRole("button", { name: "Simple Dev", exact: true });
  await expect(mode).toBeVisible();
  const advanced = header.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const switcher = page.getByRole("navigation", { name: "Workspace panes" });
  await expect(switcher).toBeVisible();
  const paneButtons = switcher.getByRole("button");
  await expect(paneButtons).toHaveCount(8);
  await expect.poll(() => page.locator(".ly-workbench-canvas .dv-groupview.dv-active-group").evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(340);
  await paneButtons.nth(1).click();
  await expect(paneButtons.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.locator(".ly-workbench-canvas .dv-groupview.dv-active-group").evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(340);
  await expect(paneButtons).toHaveCount(8);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(switcher).toBeHidden();
  await expect(page.getByRole("tab").filter({ hasText: "Explorer" })).toBeVisible();
  await expect(page.getByRole("tab").filter({ hasText: "Editor" })).toBeVisible();
  await expect(page.getByRole("tab").filter({ hasText: "Preview" })).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
