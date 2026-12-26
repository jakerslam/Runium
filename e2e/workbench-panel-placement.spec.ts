import { ensureActivityOpen } from "./helpers/activity";
import { expect, test } from "@playwright/test";

async function openAdvanced(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
}

test("Add panel opens in the viewport after Explorer is focused", async ({ page }) => {
  await openAdvanced(page);
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Project Search\b/ }).click();
  const searchGroup = page.locator('.dv-groupview[data-workbench-panel-types~="search"]');
  await expect(searchGroup).toBeVisible();
  await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
  await expect(page.locator(".ly-workbench-sidebar-pane")).toBeVisible();
  await expect(searchGroup.getByRole("button", { name: /left-activity/ })).toHaveCount(0);
  await expect(searchGroup).toHaveAttribute("data-workbench-panel-types", /\beditor\b/);
});

test("Add panel opens in the viewport after closing the viewport panels", async ({ page }) => {
  await openAdvanced(page);
  const closeViewport = page.getByRole("button", {
    name: /^Close (Editor|Preview|Problems|Debug Console|Build Output|Terminal|Tests)$/,
  });
  for (let i = 0; i < 12 && await closeViewport.count(); i++) {
    const count = await page.locator("[data-workbench-panel-type]").count();
    await closeViewport.first().click();
    await expect.poll(() => page.locator("[data-workbench-panel-type]").count()).toBeLessThan(count);
  }
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Project Search\b/ }).click();
  const searchGroup = page.locator('.dv-groupview[data-workbench-panel-types~="search"]');
  await expect(searchGroup).toBeVisible();
  await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
  await expect(searchGroup.getByRole("button", { name: /left-activity/ })).toHaveCount(0);
});

test("Add panel to an editor group stays in that group", async ({ page }) => {
  await openAdvanced(page);
  await page.getByRole("button", { name: "Add panel to group 1" }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Project Search\b/ }).click();
  await expect(page.locator('[data-workbench-panel-types~="editor"][data-workbench-panel-types~="search"]')).toBeVisible();
});

test("Clicking a file icon opens that file and keeps the editor measurable", async ({ page }) => {
  await openAdvanced(page);
  const tree = page.getByRole("tree", { name: "Project files" });
  await tree.getByRole("treeitem").filter({ has: page.getByRole("button", { name: "styles.css", exact: true }) }).locator("img, svg").first().click();
  const editor = page.getByRole("textbox", { name: "Code editor styles.css" });
  await expect(editor).toBeVisible();
  await expect(editor).not.toBeEmpty();
  const box = await page.locator(".cp-editor-pane .cm-content").evaluate(element => {
    const rect = element.getBoundingClientRect();
    const viewport = element.closest(".cm-scroller")!.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && viewport.width > 0 && viewport.height > 0;
  });
  expect(box).toBe(true);
});
