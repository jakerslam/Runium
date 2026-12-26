import { expect, test } from "@playwright/test";

test("project search follows edits and supports literal and regular expression modes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Search", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search all project files" });
  await search.fill("Counter");
  await expect(page.getByRole("button", { name: /Line 2/ })).toBeVisible();
  await page.getByRole("button", { name: "Regular expression" }).click();
  await search.fill("Count(er|ing)");
  await expect(page.getByRole("button", { name: /Line 2/ })).toBeVisible();
  await search.fill("[");
  await expect(page.getByRole("alert").filter({ hasText: /Invalid regular expression/i })).toContainText(/regular expression|unterminated|invalid/i);
  await page.getByRole("button", { name: "Regular expression" }).click();
  await search.fill("Counter");
  await page.getByRole("button", { name: /Line 2/ }).click();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await expect(editor).toBeVisible();
  await editor.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n<!-- search-revision-marker -->");
  await search.fill("search-revision-marker");
  await expect(page.getByRole("button", { name: /search-revision-marker/ })).toBeVisible();
});
