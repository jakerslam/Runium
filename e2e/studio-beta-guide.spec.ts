import { expect, test } from "@playwright/test";
test("mobile beta guide opens feedback", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Getting started" }).click();
  await expect(page.getByRole("dialog", { name: "Getting started with Runium" })).toBeVisible();
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByRole("dialog", { name: "Send feedback" })).toBeVisible();
});
