import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("Simple and Pro Dev primary surfaces have no WCAG 2 A/AA automated violations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/workspace?workspace=playground");
  const audit = async (surface: string) => {
    await page.evaluate(async () => { await Promise.all(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {}))); });
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    await page.screenshot({ path: `test-results/a11y-${surface}.png`, fullPage: true });
    expect(results.violations, `${surface}: ${JSON.stringify(results.violations, null, 2)}`).toEqual([]);
  };

  await expect(page.getByRole("button", { name: "Simple Dev", exact: true })).toBeVisible();
  await audit("simple-primary");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await audit("advanced-primary");
});
