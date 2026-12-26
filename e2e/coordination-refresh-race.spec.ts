import { expect, test } from "@playwright/test";

test("a late GitHub refresh does not replace the local task board", async ({ page }) => {
  await page.route("https://api.github.com/**", async route => {
    await new Promise(resolve => setTimeout(resolve, 1200));
    const url = route.request().url();
    const body = url.includes("/pulls") || url.includes("/issues") || url.includes("/deployments")
      ? "[]"
      : JSON.stringify({ default_branch: "main" });
    await route.fulfill({ status: 200, contentType: "application/json", body });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/home/development");
  await expect(page.getByRole("heading", { name: "Development", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Local only", exact: true }).click();
  await expect(page.getByText(/Local-only mode/i)).toBeVisible();

  await page.getByRole("button", { name: "New task", exact: true }).click();
  await page.getByPlaceholder("Fix editor focus after Escape").fill("Command registry integration");
  await page.getByPlaceholder("Codex, Gemini, or name").fill("Codex");
  await page.getByPlaceholder("src/App.tsx, api/vibe.ts").fill("src/components/Utilities/CodeStudioWorkspace.tsx");
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await expect(page.getByLabel("Task board").getByRole("button", { name: /Command registry integration/ })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Local only", exact: true }).click();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  const task = page.getByLabel("Task board").getByRole("button", { name: /Command registry integration/ });
  await expect(task).toBeVisible();
  await page.waitForTimeout(1800);
  await expect(task).toBeVisible();
  await expect(page.getByRole("button", { name: "Local only", exact: true })).toHaveAttribute("aria-pressed", "true");
});
