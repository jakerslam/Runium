import { expect, test } from "@playwright/test";

test("Development Coordination: loads a GitHub snapshot for Runium", async ({ page }) => {
  await page.route("https://api.github.com/**", async route => {
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const body = path.endsWith("/issues") ? [{
      number: 42, title: "Fixture issue", body: "Test issue", state: "open",
      html_url: "https://github.com/jakerslam/Runium/issues/42",
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z"
    }] : path.endsWith("/repos/jakerslam/Runium") ? { default_branch: "main" } : [];
    await route.fulfill({ json: body, headers });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/home/development");

  await expect(page.getByRole("heading", { name: "Development", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "GitHub", exact: true }).click();
  const repo = page.getByLabel("GitHub repository");
  await repo.fill("jakerslam/Runium");
  await page.getByRole("button", { name: "Load", exact: true }).click();

  await page.getByRole("navigation", { name: "Coordination views" }).getByRole("button", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("region", { name: "Coordination summary" }).getByText(/\d+/).first()).toBeVisible({
    timeout: 45000,
  });

  await page.getByRole("button", { name: "Merge Queue", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Merge Queue/ })).toBeVisible();

  await page.screenshot({ path: "docs/quality/evidence/development-coordination/coordination-github-1440.png" });
});