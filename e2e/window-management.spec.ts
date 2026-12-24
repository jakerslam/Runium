import { test, expect } from "@playwright/test";

test("tab context actions split panels into nested groups and keep the layout usable", async ({ page }) => {
  const pageErrors: string[] = [];
  const splitTimes: number[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();

  const problemsTab = () => page.locator(".dv-tab").filter({ hasText: /^Problems$/ });
  const initialGroupCount = await page.locator(".dv-tabs-and-actions-container").count();
  await expect(problemsTab()).toBeVisible();
  await problemsTab().focus();
  await page.keyboard.press("Shift+F10");
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.screenshot({ path: "docs/design/evidence/workbench-tab-context-menu.png", fullPage: true });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(problemsTab()).toBeFocused();

  for (let index = 0; index < 20; index++) {
    const direction = (["left", "right", "top", "bottom"] as const)[index % 4]!;
    const menuLabel = direction === "left" ? "Move to new group on the left"
      : direction === "right" ? "Move to new group on the right"
        : direction === "top" ? "Move to new group above" : "Move to new group below";
    const started = performance.now();
    if (index === 0) {
      await problemsTab().focus();
      await page.keyboard.press("Shift+F10");
    } else {
      await problemsTab().click({ button: "right" });
    }
    const menuItem = page.getByRole("menuitem", { name: menuLabel, exact: true });
    await expect(menuItem).toBeVisible();
    if (index === 0) {
      await expect(page.getByRole("menuitem").first()).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await expect(menuItem).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(problemsTab()).toBeFocused();
    } else {
      await menuItem.click();
    }
    await expect(problemsTab()).toBeVisible();
    await expect(problemsTab()).toBeFocused();
    await expect(menuItem).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: /Problems moved to a new group/ })).toBeVisible();
    splitTimes.push(performance.now() - started);
    if (index === 0) await page.screenshot({ path: "docs/design/evidence/workbench-panel-split.png", fullPage: true });
  }

  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toBeVisible();
  expect(await page.locator(".dv-tabs-and-actions-container").count()).toBeGreaterThan(initialGroupCount);
  expect(pageErrors).toEqual([]);
  const sorted = [...splitTimes].sort((a, b) => a - b);
  const metrics = { nestedSplits: splitTimes.length, p50Ms: Math.round(sorted[9]!), p95Ms: Math.round(sorted[18]!), pageErrors: pageErrors.length };
  console.log("[Nested panel split stress]", JSON.stringify(metrics));
  test.info().annotations.push({
    type: "metrics",
    description: JSON.stringify(metrics),
  });
  test.info().annotations.push({
    type: "usability",
    description: "Used the tab context menu to move Problems into new groups on all four sides 20 times. This provides a keyboard alternative to edge docking and preserves Explorer and Preview.",
  });
});

test("edge drag shows the prospective split before release", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const source = page.locator(".dv-tab").filter({ hasText: /^Problems$/ });
  const editor = page.locator(".dv-groupview").filter({ has: page.locator('.dv-tab[aria-label="Editor"]') }).first();
  await expect(source).toBeVisible();
  await expect(editor).toBeVisible();
  const sourceBounds = await source.boundingBox();
  const targetBounds = await editor.boundingBox();
  expect(sourceBounds).not.toBeNull();
  expect(targetBounds).not.toBeNull();
  const groupCount = await page.locator(".dv-tabs-and-actions-container").count();

  await page.mouse.move(sourceBounds!.x + sourceBounds!.width / 2, sourceBounds!.y + sourceBounds!.height / 2);
  await page.mouse.down();
  await page.mouse.move(targetBounds!.x + 3, targetBounds!.y + targetBounds!.height / 2, { steps: 10 });
  const dropOverlay = page.locator(".dv-drop-target-selection");
  await expect(dropOverlay).toBeVisible();
  await expect(dropOverlay).toHaveClass(/dv-drop-target-left/);
  await page.screenshot({ path: "docs/design/evidence/dockview-edge-drop-before-release.png", fullPage: true });
  await page.mouse.up();

  await expect(page.locator(".dv-tabs-and-actions-container")).toHaveCount(groupCount + 1);
  await expect(source).toBeVisible();
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toBeVisible();
  test.info().annotations.push({
    type: "usability",
    description: "Dragged Problems to the Editor group’s left edge. A labelled split preview appeared before pointer release, then the layout created the new group while keeping Explorer and Preview present.",
  });
});

test("Explorer edge group collapses and reopens at its saved width", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const explorer = page.locator('.dv-groupview[data-workbench-panel-types~="explorer"]');
  const before = (await explorer.boundingBox())?.width ?? 0;
  expect(before).toBeGreaterThan(150);
  const collapse = explorer.getByRole("button", { name: /Collapse edge group/ });
  await collapse.click();
  await expect.poll(async () => (await explorer.boundingBox())?.width ?? 0).toBeLessThan(60);
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  await expect.poll(async () => (await explorer.boundingBox())?.width ?? 0).toBeGreaterThan(150);
  const after = (await explorer.boundingBox())?.width ?? 0;
  expect(Math.abs(after - before)).toBeLessThan(3);
});

test("Dockview tabs reorder within a group and survive workspace reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const diagnostics = page.locator('.dv-groupview[data-workbench-panel-types~="problems"]');
  const tabLabels = () => diagnostics.locator(".dv-tab").evaluateAll((tabs) => tabs.map(tab => tab.getAttribute("aria-label")));
  const source = diagnostics.locator('.dv-tab[aria-label="Tests"]');
  const destination = diagnostics.locator('.dv-tab[aria-label="Problems"]');
  await expect(source).toBeVisible();
  const before = await tabLabels();
  await source.dragTo(destination, { targetPosition: { x: 2, y: 14 }, steps: 8 });
  const reordered = await tabLabels();
  expect(reordered.indexOf("Tests")).toBeLessThan(reordered.indexOf("Problems"));
  expect(reordered).toHaveLength(before.length);
  await page.screenshot({ path: "docs/design/evidence/workbench-tab-ordering.png", fullPage: true });

  await page.reload();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect.poll(tabLabels).toEqual(reordered);
});

test("Dockview maximize and restore keep the preview and neighboring panels recoverable", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const problemsTab = page.locator('.dv-tab[aria-label="Problems"]');
  const preview = page.getByTitle("Runium Preview");
  await expect(preview).toBeVisible();

  await problemsTab.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Maximize", exact: true }).click();
  await expect(preview).toBeHidden();
  await page.screenshot({ path: "docs/design/evidence/workbench-panel-maximized.png", fullPage: true });

  await problemsTab.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Restore", exact: true }).click();
  await expect(preview).toBeVisible();
  await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible();
});
