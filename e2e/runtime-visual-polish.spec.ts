import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`workspace console and terminal remain legible in ${theme} theme`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    const page = await context.newPage();
    try {
      await page.goto("/workspace");
      await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
      await expect(page.locator(".cp-ide")).toHaveAttribute("data-theme", theme);
      await page.getByText("Console", { exact: true }).first().click();
      const entry = page.locator(".cp-console-entry.is-log").first();
      await expect(entry).toContainText("Counter initialized");
      await expect(entry).toHaveCSS("color", theme === "light" ? "rgb(0, 0, 0)" : "rgb(229, 229, 229)");
      await expect(entry).toHaveCSS("border-left-width", "0px");
      await page.getByText("Terminal", { exact: true }).first().click();
      await page.getByRole("button", { name: "New terminal session" }).click();
      await expect(page.locator(".cs-terminal-session").first()).toBeVisible();
      await expect(page.locator(".cs-terminal-session").first()).toHaveCSS("border-left-width", "0px");
      await page.setViewportSize({ width: 900, height: 700 });
      await expect(page.locator(".rn-project-header")).toBeVisible();
    } finally {
      await context.close();
    }
  });
}
