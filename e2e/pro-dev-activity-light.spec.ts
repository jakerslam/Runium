import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`Pro Dev activity bar interaction colors in ${theme} mode`, async ({ page }) => {
    await page.addInitScript(value => {
      localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value, editor: "match", terminal: "match" }));
    }, theme);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const bar = page.getByRole("toolbar", { name: "Workspace views" });
    const buttons = bar.getByRole("button");
    await expect(bar).toBeVisible();
    await page.mouse.move(0, 0);
    const color = (element: Element) => {
      const style = getComputedStyle(element);
      return { foreground: style.color, background: style.backgroundColor, outline: style.outlineStyle };
    };
    if (theme === "light") {
      const selectedBackground = await bar.evaluate(element => {
        const probe = document.createElement("span");
        probe.style.backgroundColor = "color-mix(in srgb, var(--rn-text) 10%, var(--rn-sidebar))";
        element.appendChild(probe);
        const background = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return background;
      });
      for (const button of await buttons.all()) {
        expect((await button.evaluate(color)).foreground).toBe("rgb(0, 0, 0)");
        await button.hover();
        await expect.poll(async () => (await button.evaluate(color)).background)
          .not.toBe("rgba(0, 0, 0, 0)");
      }
      await buttons.first().focus();
      await page.keyboard.press("ArrowDown");
      const focused = buttons.nth(1);
      await expect(focused).toBeFocused();
      expect((await focused.evaluate(color)).outline).not.toBe("none");
      await page.keyboard.down("Space");
      await page.keyboard.up("Space");
      await expect(focused).toHaveAttribute("aria-pressed", "true");
      await expect.poll(async () => (await focused.evaluate(color)).background).toBe(selectedBackground);
      await bar.getByRole("button", { name: "Files", exact: true }).click();
      const explorer = page.locator(".cp-explorer");
      for (const icon of await explorer.locator(".cp-icon-btn").all()) {
        expect((await icon.evaluate(color)).foreground).toBe("rgb(0, 0, 0)");
      }
      const dots = explorer.locator(".cp-file-actions-trigger").first();
      await dots.hover();
      expect((await dots.evaluate(color)).background).toBe("rgba(0, 0, 0, 0)");
      await dots.click();
      await expect(dots).toHaveAttribute("aria-expanded", "true");
      expect((await dots.evaluate(color)).background).toBe("rgba(0, 0, 0, 0)");
    } else {
      const selected = bar.locator('[aria-pressed="true"]');
      await expect(selected).toHaveCount(1);
      await expect.poll(async () => (await selected.evaluate(color)).background).not.toBe("rgba(0, 0, 0, 0)");
    }
  });
}
