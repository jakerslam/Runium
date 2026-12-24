import { expect, test } from "@playwright/test";

test("workspace sashes resize with the keyboard and expose their size", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const sash = page.getByRole("separator", { name: "Resize workspace width" }).first();
  await expect(sash).toBeVisible();
  await sash.focus();
  const before = Number(await sash.getAttribute("aria-valuenow"));
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => Number(await sash.getAttribute("aria-valuenow"))).toBeGreaterThan(before);
  await page.keyboard.press("Shift+ArrowLeft");
  await expect.poll(async () => Number(await sash.getAttribute("aria-valuenow"))).toBeLessThanOrEqual(before + 2);
  const height = page.getByRole("separator", { name: "Resize workspace height" }).first();
  await height.focus();
  const oldHeight = Number(await height.getAttribute("aria-valuenow"));
  await page.keyboard.press("Shift+ArrowUp");
  await expect.poll(async () => Number(await height.getAttribute("aria-valuenow"))).toBeLessThan(oldHeight);
});

test("blocked popups retain the panel and explain recovery", async ({ page }) => {
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const tab = page.locator(".dv-tab").filter({ hasText: /^Problems$/ });
  await tab.click({ button: "right" });
  await page.getByRole("menuitem", { name: /open in new window/i }).click();
  await expect(page.getByText(/Pop-up blocked. Allow pop-ups/)).toBeVisible();
  await expect(tab).toBeVisible();
});

test("closing a workspace window rejoins its panel", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const tab = page.locator(".dv-tab").filter({ hasText: /^Problems$/ });
  await tab.click({ button: "right" });
  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("menuitem", { name: /open in new window/i }).click();
  const popup = await popupPromise;
  await expect(popup.locator("body")).toBeVisible();
  await popup.close();
  await expect(tab).toBeVisible();
});
