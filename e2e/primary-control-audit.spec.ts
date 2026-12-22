import { expect, test } from "@playwright/test";

const views = ["Simple Dev", "Advanced Dev", "Vibe Code"] as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const key = "lycium.code-studio.playground.preferences.v1";
    const preferences = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(key, JSON.stringify({ ...preferences, advancedOnSmallScreens: true }));
  });
});

test("primary controls remain named and usable across all development views", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    if (width === 1440) await page.goto("/");
    const evidence: Record<string, string[]> = {};

    for (const view of views) {
      const trigger = page.getByRole("button", { name: view, exact: true });
      if (view === "Advanced Dev" && width === 390) {
        await expect(trigger).toBeHidden();
        continue;
      }
      if (await trigger.getAttribute("aria-pressed") !== "true") await trigger.click();
      await expect(trigger).toHaveAttribute("aria-pressed", "true");
      if (view === "Advanced Dev") await expect(page.locator(".ly-workbench-canvas .dv-groupview.dv-active-group").first()).toBeVisible();
      if (view === "Vibe Code") await expect(page.getByRole("textbox", { name: "Message Runium" })).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

      const controls = await page.locator("button:visible").evaluateAll(buttons => buttons.map(button => {
        const element = button as HTMLButtonElement;
        return {
          name: element.getAttribute("aria-label")?.trim() || element.innerText.trim(),
          disabled: element.disabled,
          pressed: element.getAttribute("aria-pressed"),
        };
      }));
      const unnamed = controls.filter(control => !control.name);
      expect(unnamed, `${view} at ${width}px has unnamed visible buttons`).toEqual([]);
      evidence[view] = controls.map(control => `${control.name}${control.disabled ? " [disabled]" : ""}${control.pressed ? ` [${control.pressed}]` : ""}`);
      await page.screenshot({ path: `test-results/control-audit-${width}-${view.toLowerCase().replaceAll(" ", "-")}.png`, fullPage: true });
      console.info(`[Control audit] ${width}px ${view}: ${controls.length} visible named buttons`);
    }

    test.info().annotations.push({
      type: "rendered-control-inventory",
      description: `${width}px: ${JSON.stringify(evidence)}`,
    });
  }
});
