import { expect, test } from "@playwright/test";

for (const width of [320, 390, 700]) {
  test("Vibe Code uses the available width at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    const chat = page.locator(".rn-vibe-chat");
    await expect(chat).toBeVisible();
    const bounds = await chat.boundingBox();
    expect(bounds!.width).toBeGreaterThanOrEqual(width - 2);
    const nav = await page.locator(".rn-vibe-mobile-nav").boundingBox();
    expect(nav!.width).toBeGreaterThanOrEqual(width - 2);
    await page.locator(".rn-vibe-mobile-nav").getByRole("button", { name: "Source", exact: true }).click();
    await expect(page.getByRole("button", { name: "Open Explorer" })).toBeVisible();
    await page.getByRole("button", { name: "Open Explorer" }).click();
    await expect(page.getByRole("button", { name: "Close", exact: true }).last()).toBeVisible();
    await page.locator(".rn-inspector-mobile-explorer-heading").getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("button", { name: "Open Explorer" })).toBeVisible();
    await page.locator(".rn-vibe-mobile-nav").getByRole("button", { name: "Chat", exact: true }).click();
    await expect(chat).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });
}

test("Simple Dev file browser closes after choosing a file", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  const browser = page.locator(".cs-simple-fileview");
  await expect(browser).toBeVisible();
  await browser.locator("[data-file-name-id]").first().click();
  await expect(browser).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
