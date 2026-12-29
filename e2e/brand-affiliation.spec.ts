import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`About attribution remains readable in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#/home/settings");
    await page.evaluate(value => document.documentElement.setAttribute("data-theme", value), theme);
    const search = page.getByRole("searchbox", { name: "Find a setting" });
    if (!await search.isVisible()) await page.getByRole("button", { name: "Toggle navigation" }).click();
    await search.fill("About Runium");
    await page.getByRole("button", { name: /About Runium/ }).click();
    const about = page.getByRole("region", { name: "About Runium" });
    await expect(about.getByText("By Protheus Labs", { exact: true })).toBeVisible();
    await expect(page.locator(".home-brand").filter({ hasText: "By Protheus Labs" })).toHaveCount(0);
    await about.screenshot({ path: `docs/design/evidence/brand-affiliation-${theme}.png` });
  });
}
