import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const) {
  test(`neutral selection retains semantics and keyboard focus · ${theme}`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: value })), theme);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await dismissHomeInvitation(page);
    const nav = page.getByRole("navigation", { name: "Home navigation" });
    await nav.getByRole("button", { name: "Library", exact: true }).click();
    await expect(nav.getByRole("button", { name: "Library", exact: true })).toHaveAttribute("aria-current", "page");
    const favorites = page.getByRole("button", { name: "Favorites", exact: true });
    await favorites.click();
    await expect(favorites).toHaveAttribute("aria-pressed", "true");
    await expect(favorites).toHaveCSS("border-bottom-width", "0px");
    await favorites.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(favorites).toBeFocused();
    await expect(favorites).toHaveCSS("outline-style", "solid");
    await page.getByRole("button", { name: "New project", exact: true }).click();
    await page.getByLabel("Project name").fill("Selection test");
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await expect(page).toHaveURL(/#\/studio\//);
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const activity = page.locator(".ly-workbench-activity button[aria-pressed=true]").first();
    await expect(activity).toBeVisible();
    expect(["none", "normal", ""]).toContain(await activity.evaluate(el => getComputedStyle(el, "::before").content));
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    const row = page.locator(".rn-vibe-sidebar-row.is-selected").first();
    await expect(row).toBeVisible();
    expect(["none", "normal", ""]).toContain(await row.evaluate(el => getComputedStyle(el, "::before").content));
    const source = page.getByRole("navigation", { name: "Development surfaces" }).getByRole("button", { name: "Source", exact: true });
    await source.click();
    await expect(source).toHaveAttribute("aria-pressed", "true");
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileSource = page.getByRole("navigation", { name: "Vibe workspace surface" }).getByRole("button", { name: "Source", exact: true });
    await expect(mobileSource).toHaveAttribute("aria-pressed", "true");
  });
}
