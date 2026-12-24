import { expect, test } from "@playwright/test";

test("Advanced Dev panel overflow controls open accessibly inside the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(page.locator(".ly-workbench-canvas .dv-groupview.dv-active-group").first()).toBeVisible();

  const panels = [
    { label: "Preview tools and settings" },
    { label: "Console settings and actions", tab: "Debug Console" },
    { label: "Build output settings and actions", tab: "Build Output" },
    { label: "Terminal session actions", tab: "Terminal" },
  ];
  const inspected: string[] = [];
  for (let index = 0; index < panels.length; index++) {
    const { label, tab } = panels[index];
    if (tab) await page.locator(".dv-tab").filter({ hasText: tab }).click();
    const summary = page.getByRole("button", { name: label, exact: true });
    await expect(summary, `${label} should be visible after selecting its panel`).toBeVisible();
    await summary.hover();
    await page.screenshot({ path: `test-results/panel-overflow-hover-${index}.png` });
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(summary).toHaveAttribute("aria-expanded", "true");
    const content = page.getByRole("group", { name: label });
    await expect(content).toBeVisible();
    const focusableItems = content.locator("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']");
    const firstItem = focusableItems.first();
    await expect(firstItem).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(focusableItems.nth(1)).toBeFocused();
    const box = await content.boundingBox();
    expect(box, `${label} menu should have a measurable box`).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(1440);
    const hitTarget = await content.evaluate(element => {
      const rect = element.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + Math.min(15, rect.height / 2));
      return Boolean(hit && (hit === element || element.contains(hit)));
    });
    expect(hitTarget, `${label} menu should receive pointer events at its visible center`).toBe(true);
    await page.screenshot({ path: `test-results/panel-overflow-open-${index}.png` });
    await page.keyboard.press("Escape");
    await expect(summary).toHaveAttribute("aria-expanded", "false");
    await expect(summary).toBeFocused();
    await summary.click();
    await expect(summary).toHaveAttribute("aria-expanded", "true");
    await page.locator(".rn-project-header").click({ position: { x: 320, y: 5 } });
    await expect(summary).toHaveAttribute("aria-expanded", "false");
    await summary.click();
    await expect(summary).toHaveAttribute("aria-expanded", "true");
    const tabStops = await content.locator("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']").count();
    for (let tab = 0; tab <= tabStops; tab++) await page.keyboard.press("Tab");
    await expect(summary).toHaveAttribute("aria-expanded", "false");
    inspected.push(label);
  }
  test.info().annotations.push({ type: "usability", description: `Opened and dismissed ${panels.length} panel overflow popovers by keyboard: ${inspected.join(", ")}. Each remained in viewport, was above its panel content, and returned focus to its trigger after Escape.` });
});
