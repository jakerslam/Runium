import { test, expect } from "@playwright/test";

test("creates and runs a Python project in the isolated browser runtime", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(page.getByText("Problems", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  page.once("dialog", dialog => dialog.accept("Python starter"));
  await page.getByRole("button", { name: "New Python project", exact: true }).click();

  const panel = page.getByRole("region", { name: "Python project runtime" });
  await expect(panel).toBeVisible();
  await expect(page.locator(".cm-content").first()).toContainText("Hello from Runium Python");
  const run = panel.getByRole("button", { name: "Run Python" });
  await expect(run).toBeEnabled({ timeout: 90_000 });
  await run.click();
  await expect(panel.locator("pre")).toContainText("Hello from Runium Python", { timeout: 30_000 });
});