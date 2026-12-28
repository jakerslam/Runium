import { ensureActivityOpen } from "./helpers/activity";
import { expect, test } from "@playwright/test";

test("Explorer fortification: keyboard focus into files, footer count, nested workflows, and persistence", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");

  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));

  const tree = page.getByRole("tree", { name: "Project files" });
  const createFile = async (name: string) => {
    await page.getByRole("button", { name: "New file", exact: true }).click();
    const input = page.getByPlaceholder("src/utils.js");
    await input.fill(name);
    await input.press("Enter");
  };

  // Workflow 1: Populate a realistic nested repo layout and verify hierarchy and folder count.
  await createFile("src/components/Utilities/Button.tsx");
  await createFile("src/runtime/store.ts");
  await createFile("docs/guide.md");
  await createFile("package.json");
  await createFile("tsconfig.json");

  const docsFolder = tree.getByRole("button", { name: "docs", exact: true });
  const guideFile = tree.getByRole("button", { name: "guide.md", exact: true });
  await expect(guideFile).toBeVisible();

  // The Explorer heading counts implicit and explicit directories.
  const summary = page.getByLabel("Explorer summary");
  await expect(summary).toHaveText("5 folders");

  // EXP-01 regression: ArrowRight on an expanded folder with a file child must focus the file button
  await docsFolder.click();
  await expect(docsFolder).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("ArrowRight");
  await expect(docsFolder).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowRight");
  await expect(guideFile).toBeFocused();

  await page.screenshot({ path: "docs/quality/evidence/explorer-fortification/explorer-nested-tree-1440.png" });

  // Workflow 2: Create a deeply nested file, verify active editor synchronization
  await createFile("src/components/Utilities/panel.ts");
  const panelFile = tree.getByRole("button", { name: "panel.ts", exact: true });
  await expect(panelFile).toBeVisible();
  await panelFile.click();
  await expect(page.locator(".cp-file-entry.is-active").filter({ hasText: "panel.ts" })).toBeVisible();

  // Workflow 3: Collapse/expand, reload page, and confirm nested files & folder count persist
  await page.getByRole("button", { name: "Collapse all folders" }).click();
  await expect(panelFile).toHaveCount(0);
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await page.getByRole("menu", { name: "Explorer actions" }).getByRole("menuitem", { name: "Expand all folders" }).click();
  await expect(panelFile).toBeVisible();

  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toHaveCount(1);
  await page.reload();
  const advancedAfter = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advancedAfter.getAttribute("aria-pressed") !== "true") await advancedAfter.click();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));

  await expect(tree.getByRole("button", { name: "panel.ts", exact: true })).toBeVisible();
  await expect(tree.getByRole("button", { name: "guide.md", exact: true })).toBeVisible();
  await expect(page.getByLabel("Explorer summary")).toHaveText("5 folders");

  await page.screenshot({ path: "docs/quality/evidence/explorer-fortification/explorer-after-workflow-1440.png" });
});

test("Explorer fortification: folder rename collision protection (EXP-02) and valid rename persistence", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");

  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));

  const tree = page.getByRole("tree", { name: "Project files" });
  const createFile = async (name: string) => {
    await page.getByRole("button", { name: "New file", exact: true }).click();
    const input = page.getByPlaceholder("src/utils.js");
    await input.fill(name);
    await input.press("Enter");
  };

  await createFile("alpha/one.ts");
  await createFile("beta/two.ts");

  // EXP-02: Rename "alpha" to existing implicit directory "beta" -> rejected with alert
  await tree.getByRole("button", { name: "alpha", exact: true }).dblclick();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Value" }).fill("beta");
  await dialog.getByRole("textbox", { name: "Value" }).press("Enter");
  await expect(dialog).toContainText(/already exists/i);
  await dialog.getByRole("button", { name: /OK|Close dialog/i }).first().click();
  await expect(tree.getByRole("button", { name: "alpha", exact: true })).toBeVisible();

  // Valid rename: "alpha" -> "gamma"
  await tree.getByRole("button", { name: "alpha", exact: true }).dblclick();
  await page.getByRole("dialog").getByRole("textbox", { name: "Value" }).fill("gamma");
  await page.getByRole("dialog").getByRole("textbox", { name: "Value" }).press("Enter");
  await expect(tree.getByRole("button", { name: "gamma", exact: true })).toBeVisible();
  await expect(tree.getByRole("button", { name: "one.ts", exact: true })).toBeVisible();

  // EXP-05: Dragging a file onto its own parent folder is a safe no-op
  const fileEntry = tree.locator(".cp-file-entry").filter({ hasText: "two.ts" });
  const betaBtn = tree.getByRole("button", { name: "beta", exact: true });
  await fileEntry.dragTo(betaBtn);
  await expect(tree.getByRole("button", { name: "two.ts", exact: true })).toBeVisible();
  await expect(page.getByLabel("Explorer summary")).toHaveText("2 folders");
});
