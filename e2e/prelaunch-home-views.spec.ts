import { expect, test } from "@playwright/test";
import { dismissHomeInvitation } from "./helpers/homeInvitation";

test.skip(process.env.VITE_VISUAL_DEV_ENABLED === "false", "Visual Dev is disabled for this build.");

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [320, 390, 1440]) {
    test(`home describes available development views at ${width}px in ${colorScheme} mode`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(theme => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme })), colorScheme);
      await page.goto("/");
      await dismissHomeInvitation(page);
      const heading = page.getByRole("heading", { name: "Development views" });
      await expect(heading).toBeVisible();
      for (const name of ["Simple Dev", "Pro Dev", "Vibe Code", "Visual Dev"]) {
        await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}

for (const theme of ["light", "dark"] as const) {
  test(`Pro Dev shows the complete default layout label in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const layout = page.getByRole("combobox", { name: "Workspace layout" });
    await expect(layout).toBeVisible();
    const value = layout.locator(".runium-select-value");
    await expect(value).toHaveText("Default development");
    expect(await value.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await layout.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox", { name: "Workspace layout" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(layout).toBeFocused();
  });
}
