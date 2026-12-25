import { expect, test } from "@playwright/test";

test("Development Coordination: loads public GitHub snapshot for Runium", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/home/development");

  await expect(page.getByRole("heading", { name: "Development Coordination" })).toBeVisible();

  const repo = page.getByLabel("GitHub repository");
  await repo.fill("jakerslam/Runium");
  await page.getByRole("button", { name: "Load", exact: true }).click();

  await expect(page.getByRole("region", { name: "Coordination summary" }).getByText(/\d+/).first()).toBeVisible({
    timeout: 45000,
  });

  await page.getByRole("button", { name: "Merge Queue", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Merge Queue/ })).toBeVisible();

  await page.screenshot({ path: "docs/quality/evidence/development-coordination/coordination-github-1440.png" });
});