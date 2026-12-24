import { test, expect } from "@playwright/test";

test("library creation and development modes remain reachable across viewport sizes", async ({ page }) => {
  for (const width of [320, 375, 390, 480, 768, 1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/#/home/library");
    await page.getByRole("button", { name: "New project", exact: true }).first().click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Project name")).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), String(width)).toBeLessThanOrEqual(width);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    await expect(page.locator(".cm-content").first()).toBeVisible();
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await expect(page.getByLabel("Message Runium")).toBeVisible();
    if (width <= 480) await expect(page.getByRole("button", { name: "Advanced Dev", exact: true })).toBeHidden();
  }
});
