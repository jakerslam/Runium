import { expect, test } from "@playwright/test";
import { dismissHomeInvitation } from "./helpers/homeInvitation";

for (const width of [1440, 390, 320]) {
  test(`project card actions stay with metadata at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await dismissHomeInvitation(page);
    await page.getByRole("button", { name: width < 760 ? "New" : "New project", exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Project name").fill("Card alignment");
    await dialog.getByRole("button", { name: "Create project" }).click();
    await page.getByRole("link", { name: "Runium", exact: true }).click();
    if (width < 760) await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library", exact: true }).click();
    const card = page.locator("article.home-card").filter({ has: page.getByRole("button", { name: "Open Card alignment" }) });
    const artwork = await card.locator(".home-card-art").boundingBox();
    const action = card.getByRole("button", { name: "Actions for Card alignment" });
    const button = await action.boundingBox();
    expect(artwork).not.toBeNull();
    expect(button).not.toBeNull();
    expect(button!.y).toBeGreaterThanOrEqual(artwork!.y + artwork!.height);
    await action.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Rename", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(action).toBeFocused();
    await action.click();
    await page.getByRole("button", { name: "Rename", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
}
