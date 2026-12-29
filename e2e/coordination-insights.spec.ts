import { expect, test } from "@playwright/test";

test("Insights distinguishes merged history from closed work and updates the period", async ({ page }) => {
  const now = new Date();
  const merged = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const created = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();
  await page.route("https://api.github.com/**", async route => {
    const url = new URL(route.request().url());
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    const body = url.pathname.endsWith("/pulls") && url.searchParams.get("state") === "closed"
      ? [{ number: 1, title: "Merged change", created_at: created, updated_at: merged, merged_at: merged },
         { number: 2, title: "Closed without merge", created_at: created, updated_at: merged, merged_at: null }]
      : url.pathname.endsWith("/pulls") || url.pathname.endsWith("/issues") || url.pathname.endsWith("/deployments")
        ? [] : { default_branch: "main" };
    await route.fulfill({ json: body, headers });
  });
  await page.goto("/#/home/development");
  await page.getByRole("button", { name: "GitHub", exact: true }).click();
  await page.getByRole("textbox", { name: "Repository" }).fill("example/repo");
  await page.getByRole("button", { name: "Load", exact: true }).click();
  await expect(page.getByText(/Snapshot.*example\/repo/)).toBeVisible();
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  const insights = page.getByRole("region", { name: "Development Insights" });
  await insights.getByRole("button", { name: "Load insights" }).click();
  await expect(insights.getByText("Merged pull requests", { exact: true })).toBeVisible();
  await expect(insights.getByRole("link", { name: /Merged change/ })).toBeVisible();
  await expect(insights.getByText("Closed without merge")).toHaveCount(0);
  await insights.getByLabel("Period").selectOption("30");
  await expect(insights.getByRole("button", { name: "Load insights" })).toBeVisible();
});
