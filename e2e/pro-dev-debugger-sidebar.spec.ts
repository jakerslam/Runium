import { expect, test } from "@playwright/test";

test("debugger and tests activity buttons show their own sidebar panels", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const activity = page.getByRole("toolbar", { name: "Workspace views" });
  await activity.getByRole("button", { name: "JS Debugger", exact: true }).click();
  await expect(page.getByRole("region", { name: "JavaScript step debugger" })).toBeVisible();
  await expect(activity.getByRole("button", { name: "JS Debugger" })).toHaveAttribute("aria-pressed", "true");
  await activity.getByRole("button", { name: "Tests", exact: true }).click();
  await expect(page.getByRole("region", { name: "Project tests" })).toBeVisible();
  await expect(activity.getByRole("button", { name: "Tests" })).toHaveAttribute("aria-pressed", "true");
  await activity.getByRole("button", { name: "Files", exact: true }).click();
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
});
