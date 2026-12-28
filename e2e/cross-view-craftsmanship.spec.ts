import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`neutral selection and contextual Explorer actions · ${theme}`, async ({ page }) => {
    await page.addInitScript(app => localStorage.setItem("runium:theme:v1", JSON.stringify({ app })), theme);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
    const explorer = page.getByRole("button", { name: "Explorer actions" });
    await explorer.click();
    await expect(page.getByRole("menuitem", { name: "Select paths" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Expand all folders" })).toBeVisible();
    await page.keyboard.press("Escape");
    const activity = page.locator('.ly-workbench-activity button[aria-pressed="true"]').first();
    await expect(activity).toBeVisible();
    expect(await activity.evaluate(el => getComputedStyle(el, "::before").content)).toMatch(/none|normal/);
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await expect(page.getByRole("heading", { name: "What are we building?" })).toBeVisible();
    await expect(page.getByRole("button", { name: "AI Connections", exact: true })).toContainText("Connect AI");
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    await expect(page.getByRole("toolbar", { name: "Preview controls" })).toBeVisible();
  });
}
