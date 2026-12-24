import { expect, test } from "@playwright/test";

test("mobile Vibe Code keeps provider controls inside the composer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const settings = page.getByRole("button", { name: "AI Connections" });
  await expect(settings).toBeVisible();
  const bounds = await settings.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.width).toBeGreaterThan(40);
  await settings.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
