import { expect, test, type Page } from "@playwright/test";

const destinations = [
  ["Files", "explorer"],
  ["Search", "search"],
  ["Packages", "dependencies"],
  ["History", "history"],
  ["Git", "git"],
  ["Tests", "tests"],
  ["JS Debugger", "step-debugger"],
  ["Python", "python"],
] as const;

async function activateAdvancedDev(page: Page) {
  await page.goto("/workspace");
  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await expect(page.getByRole("toolbar", { name: "Workspace views" })).toBeVisible();
}

async function groupBounds(page: Page, type: string) {
  return groupLocator(page, type).evaluate((group, expectedType) => {
    const rect = group.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, active: group.classList.contains("dv-active-group"), type: expectedType };
  }, type);
}

function groupLocator(page: Page, type: string) {
  return page.locator(`.dv-groupview[data-workbench-panel-types~="${type}"]`);
}

test("activity destinations preserve sidebar geometry, editor and preview", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await activateAdvancedDev(page);
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  const files = rail.getByRole("button", { name: "Files", exact: true });
  await expect(rail).toHaveAttribute("aria-orientation", "vertical");
  await expect(rail.locator("button")).toHaveCount(destinations.length + 1);
  await expect(files).toHaveAttribute("aria-pressed", "true");
  const addMenuTrigger = page.getByRole("button", { name: "Explorer actions" });
  await addMenuTrigger.click();
  const addMenu = page.getByRole("menu", { name: "Create or import files" });
  await expect(page.getByRole("menuitem", { name: "New File" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "New Folder" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByRole("menuitem", { name: "New File" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(addMenu).toBeHidden();
  await expect(addMenuTrigger).toBeFocused();
  const fileActions = page.getByRole("button", { name: "File actions for index.html" });
  await fileActions.click();
  await expect(page.getByRole("group", { name: "Actions for index.html" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fileActions).toBeFocused();

  const sidebar = page.locator(".ly-workbench-sidebar-pane");
  const initialSidebar = (await sidebar.boundingBox())!;
  const initialEditor = await groupBounds(page, "editor");
  const initialPreview = await groupBounds(page, "preview");
  const railBounds = (await rail.boundingBox())!;
  expect(Math.abs(railBounds.x + railBounds.width - initialSidebar.x)).toBeLessThan(2);
  expect(initialSidebar.width).toBeGreaterThan(180);
  expect(initialSidebar.x).toBeLessThan(initialEditor.x);
  expect(initialPreview.x).toBeGreaterThan(initialEditor.x);
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  const originalSource = await editor.innerText();
  const marker = '<span id="sidebar-marker">sidebar navigation keeps edits</span>';
  await editor.fill(originalSource + "\n" + marker);
  await expect(editor).toContainText(marker);
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.locator("#sidebar-marker")).toHaveText("sidebar navigation keeps edits");
  await expect(preview.locator("#count")).toBeVisible();
  await preview.getByRole("button", { name: "+", exact: true }).click();
  await expect(preview.locator("#count")).toHaveText("1");

  for (let repeat = 0; repeat < 3; repeat++) {
    for (const [label, type] of destinations) {
      const button = rail.getByRole("button", { name: label, exact: true });
      await expect(button).toHaveAttribute("title", new RegExp(label));
      const target = await button.boundingBox();
      expect(target?.width).toBe(42);
      expect(target?.height).toBe(42);
      if (await button.getAttribute("aria-pressed") !== "true") await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      if (type !== "tests") {
        const bounds = (await sidebar.boundingBox())!;
        expect(Math.abs(bounds.x - initialSidebar.x)).toBeLessThan(2);
        expect(Math.abs(bounds.width - initialSidebar.width)).toBeLessThan(2);
      }
      expect(Math.abs((await groupBounds(page, "editor")).x - initialEditor.x)).toBeLessThan(2);
      expect(Math.abs((await groupBounds(page, "preview")).x - initialPreview.x)).toBeLessThan(2);
      await expect(editor).toContainText(marker);
      await expect(preview.locator("#count")).toHaveText("1");
    }
  }
  await rail.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search all project files" }).fill("Counter");
  await expect(page.getByRole("listitem").filter({ hasText: "index.html" })).toBeVisible();
  const sash = page.getByRole("separator", { name: "Resize sidebar" });
  await sash.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBeGreaterThan(initialSidebar.width + 20);
  const resizedWidth = (await sidebar.boundingBox())!.width;
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(sidebar).toBeHidden();
  await files.click();
  await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBe(resizedWidth);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await activateAdvancedDev(page);
  await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBe(resizedWidth);
  await expect(editor).toContainText(marker);
  await expect(pageErrors).toEqual([]);
});

test("activity rail keeps keyboard access and phones fall back to Simple Dev", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await activateAdvancedDev(page);
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  const files = rail.getByRole("button", { name: "Files", exact: true });
  await files.focus();
  await page.keyboard.press("ArrowDown");
  await expect(rail.getByRole("button", { name: "Search", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(rail).toHaveAttribute("data-active-panel-type", "search");
  await page.keyboard.press("Home");
  await expect(files).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rail).toBeHidden();
  await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "Simple Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "docs/design/evidence/activity-sidebar-mobile-390.png" });
});
