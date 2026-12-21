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
  ["Terminal", "terminal"],
] as const;

async function activateAdvancedDev(page: Page) {
  await page.goto("/");
  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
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

test("activity destinations share Files' Dockview group and preserve the workspace", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await activateAdvancedDev(page);
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  await expect(rail).toHaveAttribute("aria-orientation", "vertical");
  await expect(rail.locator("button")).toHaveCount(destinations.length);
  const filesButton = rail.getByRole("button", { name: "Files", exact: true });
  await expect(filesButton).toHaveAttribute("aria-pressed", "true");
  await expect(filesButton).toHaveAttribute("title", /browse and organize project files/i);
  for (const [label] of destinations) {
    const button = rail.getByRole("button", { name: label, exact: true });
    await expect(button).toHaveAttribute("title", new RegExp(label));
    const target = await button.boundingBox();
    expect(target?.width, `${label} should have the shared 42px hit target`).toBe(42);
    expect(target?.height, `${label} should have the shared 42px hit target`).toBe(42);
  }

  const addMenuTrigger = page.getByRole("button", { name: "New file or folder" });
  await addMenuTrigger.click();
  const addMenu = page.getByRole("menu", { name: "Create or import files" });
  await expect(addMenu).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "New File" })).toBeFocused();
  await page.screenshot({ path: "docs/design/evidence/activity-sidebar-create-menu-open-1440.png" });
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "New Folder" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByRole("menuitem", { name: "New File" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(addMenu).toBeHidden();
  await expect(addMenuTrigger).toBeFocused();
  await addMenuTrigger.click();
  await expect(addMenu).toBeVisible();
  await filesButton.click();
  await expect(addMenu).toBeHidden();
  const fileActionsTrigger = page.getByRole("button", { name: "File actions for index.html" });
  await fileActionsTrigger.click();
  await expect(page.getByRole("group", { name: "Actions for index.html" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Actions for index.html" })).toBeHidden();
  await expect(fileActionsTrigger).toBeFocused();

  const initialRail = await rail.boundingBox();
  const initialSidebar = await groupBounds(page, "explorer");
  const initialEditor = await groupBounds(page, "editor");
  const initialPreview = await groupBounds(page, "preview");
  await expect(groupLocator(page, "explorer").locator(".dv-tabs-container")).toBeHidden();
  await expect(groupLocator(page, "explorer").locator(".ly-workbench-group-active-title")).toBeVisible();
  expect(initialRail).not.toBeNull();
  expect(Math.abs(initialRail!.x + initialRail!.width - initialSidebar.x)).toBeLessThan(2);
  expect(initialSidebar.width).toBeGreaterThan(180);
  expect(initialSidebar.x).toBeLessThan(initialEditor.x);
  expect(initialPreview.x).toBeGreaterThan(initialEditor.x);
  await page.screenshot({ path: "docs/design/evidence/activity-sidebar-files-1440.png" });

  const htmlEditor = page.getByRole("textbox", { name: "Code editor index.html" });
  const originalSource = await htmlEditor.innerText();
  const sourceMarker = "<!-- sidebar navigation keeps edits -->";
  await htmlEditor.fill(`${originalSource}\n${sourceMarker}`);
  await expect(htmlEditor).toContainText(sourceMarker);
  await page.waitForTimeout(1200);
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.locator("#count")).toBeVisible();
  await preview.getByRole("button", { name: "+", exact: true }).click();
  await expect(preview.locator("#count")).toHaveText("1");

  for (const [label, type] of destinations) {
    await rail.getByRole("button", { name: label, exact: true }).click();
    await expect(rail).toHaveAttribute("data-active-panel-type", type);
    await expect(rail.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
    const target = page.locator(`[data-workbench-panel-type="${type}"]`);
    await expect(target).toHaveCount(1);
    const bounds = await groupBounds(page, type);
    expect(bounds.active, `${label} should be the active panel in the shared group`).toBe(true);
    expect(Math.abs(bounds.x - initialSidebar.x), `${label} should occupy Files' horizontal position`).toBeLessThan(2);
    if (type === "terminal") {
      expect(bounds.width, "Terminal should expand the shared sidebar for its controls").toBeGreaterThanOrEqual(520);
    } else {
      expect(Math.abs(bounds.width - initialSidebar.width), `${label} should preserve the sidebar width`).toBeLessThan(2);
    }
    const sidebarExpansion = type === "terminal" ? bounds.width - initialSidebar.width : 0;
    expect(Math.abs((await groupBounds(page, "editor")).x - initialEditor.x - sidebarExpansion)).toBeLessThan(2);
    const previewBounds = await groupBounds(page, "preview");
    if (type === "terminal") {
      const editorBounds = await groupBounds(page, "editor");
      expect(previewBounds.x).toBeGreaterThan(editorBounds.x);
      expect(previewBounds.width, "the preview should remain visible beside the wider terminal").toBeGreaterThan(220);
    } else {
      expect(Math.abs(previewBounds.x - initialPreview.x)).toBeLessThan(2);
    }
    await expect(htmlEditor).toContainText(sourceMarker);
    await expect(preview.locator("#count"), `Preview state should survive selecting ${label}`).toHaveText("1");
  }

  await rail.getByRole("button", { name: "Search", exact: true }).click();
  expect(Math.abs((await groupBounds(page, "search")).width - initialSidebar.width)).toBeLessThan(2);
  const search = page.getByRole("searchbox", { name: "Search all project files" });
  await expect(page.locator(".ly-workbench-sidebar-panel .cp-search-panel > header > strong")).toBeHidden();
  await search.fill("Counter");
  await expect(page.getByRole("listitem").filter({ hasText: "index.html" })).toBeVisible();
  await page.screenshot({ path: "docs/design/evidence/activity-sidebar-search-1440.png" });

  const explorerGroup = groupLocator(page, "explorer");
  const beforeResize = await explorerGroup.boundingBox();
  const sashes = await page.locator(".dv-sash").evaluateAll(elements => elements.map(element => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }));
  const sidebarRightSash = sashes.find(sash => Math.abs(sash.x - (initialSidebar.x + initialSidebar.width)) < 5 && sash.height > 200);
  expect(sidebarRightSash, "the shared sidebar should retain a Dockview resize sash").toBeTruthy();
  await page.mouse.move(sidebarRightSash!.x + 2, sidebarRightSash!.y + sidebarRightSash!.height / 2);
  await page.mouse.down();
  await page.mouse.move(sidebarRightSash!.x + 44, sidebarRightSash!.y + sidebarRightSash!.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await explorerGroup.boundingBox())?.width ?? 0).toBeGreaterThan((beforeResize?.width ?? 0) + 25);

  const resizedBounds = await explorerGroup.boundingBox();
  const collapse = explorerGroup.getByRole("button", { name: /Collapse edge group/ });
  await collapse.click();
  await rail.getByRole("button", { name: "Files", exact: true }).click();
  await expect.poll(async () => (await explorerGroup.boundingBox())?.width ?? 0).toBeGreaterThan(180);
  expect(Math.abs((await explorerGroup.boundingBox())!.width - resizedBounds!.width)).toBeLessThan(3);

  for (let repeat = 0; repeat < 3; repeat++) {
    for (const [label, type] of destinations) {
      await rail.getByRole("button", { name: label, exact: true }).click();
      await expect(rail).toHaveAttribute("data-active-panel-type", type);
      await expect(page.locator(`[data-workbench-panel-type="${type}"]`)).toHaveCount(1);
    }
  }

  const projectId = await page.getByRole("combobox", { name: "Select project" }).getAttribute("data-value");
  expect(projectId).toBeTruthy();
  const selectedActivity = await page.evaluate(id => localStorage.getItem(`lycium.code-studio.workbench.v1:${id}:activity-view`), projectId);
  expect(selectedActivity).toBe("terminal");
  await page.screenshot({ path: "docs/design/evidence/activity-sidebar-terminal-1440.png" });
  await expect(pageErrors).toEqual([]);

  await page.reload();
  await activateAdvancedDev(page);
  const restoredRail = page.getByRole("toolbar", { name: "Workspace views" });
  await expect(restoredRail).toHaveAttribute("data-active-panel-type", "terminal");
  await expect(restoredRail.getByRole("button", { name: "Terminal", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText(sourceMarker);
  const restoredTerminalBounds = await groupBounds(page, "terminal");
  expect(Math.abs(restoredTerminalBounds.x - initialSidebar.x)).toBeLessThan(2);
  expect(restoredTerminalBounds.width).toBeGreaterThanOrEqual(520);
  expect(await page.locator('[data-workbench-panel-type="search"]').count()).toBe(1);
});

test("activity rail keeps keyboard access and touch layouts use the pane selector", async ({ page }) => {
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
  const mobilePicker = page.getByRole("combobox", { name: "Workspace panel" });
  await expect(mobilePicker).toBeVisible();
  await mobilePicker.selectOption({ label: "Terminal" });
  await expect(page.locator('[data-workbench-panel-type="terminal"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "docs/design/evidence/activity-sidebar-mobile-390.png" });
});
