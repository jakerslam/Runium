import { expect, test } from "@playwright/test";

test("loaded browser workspace can edit and preview HTML while offline", async ({ page, context }) => {
  await page.goto("/workspace");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await context.setOffline(true);
  try {
    expect(await page.evaluate(() => navigator.onLine)).toBe(false);
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("<h1>Offline edit</h1>");
    await expect(preview.getByRole("heading", { name: "Offline edit" })).toBeVisible({ timeout: 20_000 });
  } finally { await context.setOffline(false); }
});
