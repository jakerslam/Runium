import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`guided connection surfaces fit in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).click();
    const dialog = page.locator("dialog.rn-ai-connections");
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 500 ? 568 : 900 });
      for (const category of ["AI models", "Local models", "External coding agents", "MCP tools"]) {
        await dialog.getByRole("button", { name: new RegExp(category) }).click();
        const dimensions = await dialog.evaluate(el => ({ width: el.clientWidth, scroll: el.scrollWidth, height: el.getBoundingClientRect().bottom }));
        expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
        expect(dimensions.height).toBeLessThanOrEqual((width < 500 ? 568 : 900) + 1);
        await dialog.getByRole("button", { name: "Back to connections" }).click();
      }
    }
    await dialog.getByRole("button", { name: "Close AI Connections" }).click();
    await expect(dialog).toBeHidden();
  });
}
