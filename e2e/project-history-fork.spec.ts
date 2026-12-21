import { test, expect } from "@playwright/test";

test("forking a history revision creates a separately selectable project", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();

  const history = page.locator("section[aria-label='Project History']");
  await history.getByRole("combobox", { name: "Project history retention" }).selectOption("10");
  for (let index = 0; index < 11; index += 1) {
    await history.getByRole("textbox", { name: "New snapshot name" }).fill(`Retention check ${index}`);
    await history.getByRole("button", { name: "Save snapshot" }).click();
  }
  await expect(history.locator("article")).toHaveCount(10);
  await history.getByRole("textbox", { name: "New snapshot name" }).fill("Independent fork point");
  await history.getByRole("button", { name: "Save snapshot" }).click();
  await expect(history.locator("article")).toHaveCount(10);
  const revision = history.locator("article").filter({ hasText: "Independent fork point" }).first();
  await expect(revision).toBeVisible();
  await revision.getByRole("button", { name: "Fork revision" }).click();

  const projects = page.getByRole("combobox", { name: "Select project" });
  await expect(projects.locator("option")).toHaveCount(2);
  await expect(projects.locator("option:checked")).toContainText("(fork)");
  await expect(page.locator(".cm-content").first()).toContainText("Counter");
  await expect(page.frameLocator("iframe[title='Runium Preview']").getByRole("heading", { name: "Counter" })).toBeVisible();
});
