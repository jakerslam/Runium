import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { clickProjectSubmenuAction, openProjectSubmenu } from "./helpers/projectMenu";

test("Project History snapshots, compares, restores, and preserves pre-restore recovery", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const historyActivity = page.getByRole("button", { name: "History", exact: true });
  if (await historyActivity.getAttribute("aria-pressed") !== "true") await historyActivity.click();

  const history = page.locator("section[aria-label='Project History']");
  await expect(history).toBeVisible();

  const creation = history.locator(".cp-history-create");
  if (!(await creation.evaluate(element => element.hasAttribute("open")))) await creation.locator("summary").click();
  await history.getByRole("textbox", { name: "New snapshot name" }).fill("Before edits");
  await history.getByRole("button", { name: "Save snapshot" }).click();
  await expect(history.getByText("Before edits", { exact: true }).first()).toBeVisible();

  // Edit the existing entry file through the visible editor.
  const editorTab = page.getByRole("tab", { name: "Editor", exact: true });
  await editorTab.click();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("<h1>History acceptance edited</h1>");
  await expect(page.frameLocator("iframe").getByRole("heading", { name: "History acceptance edited" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  if (await historyActivity.getAttribute("aria-pressed") !== "true") await historyActivity.click();
  if (!(await creation.evaluate(element => element.hasAttribute("open")))) await creation.locator("summary").click();
  await expect(history.getByRole("textbox", { name: "New snapshot name" })).toBeVisible();
  await history.getByRole("textbox", { name: "New snapshot name" }).fill("After edits");
  await history.getByRole("button", { name: "Save snapshot" }).click();
  await expect(history.getByText("After edits", { exact: true }).first()).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  if (await historyActivity.getAttribute("aria-pressed") !== "true") await historyActivity.click();
  const reloadedHistory = page.locator("section[aria-label='Project History']");
  const beforeEdits = reloadedHistory.locator("article").filter({ hasText: "Before edits" }).first();
  await expect(beforeEdits).toBeVisible();
  await beforeEdits.locator(".cp-history-revision-menu > summary").click();
  await beforeEdits.getByRole("button", { name: "Compare" }).click();
  await expect(beforeEdits.locator(".cp-snapshot-diff")).toContainText("Changed: index.html");
  await expect(beforeEdits.getByRole("region", { name: "Revision comparison" }).locator(".cm-mergeView")).toBeVisible();
  await expect(beforeEdits.locator(".cp-snapshot-diff .cm-content").last()).toContainText("History acceptance edited");

  await beforeEdits.getByRole("button", { name: "Preview revision" }).click();
  await expect(reloadedHistory.getByRole("status")).toContainText("Previewing revision");

  await beforeEdits.getByRole("button", { name: "Restore revision" }).click();
  await expect(page.getByRole("dialog")).toContainText("A recovery snapshot of the current project will be saved first.");
  await page.getByRole("dialog").getByRole("button", { name: "Restore revision" }).click();

  await editorTab.click();
  await expect(page.locator(".cm-content").first()).toContainText("Counter", { timeout: 20_000 });
  if (await historyActivity.getAttribute("aria-pressed") !== "true") await historyActivity.click();
  const restoredHistory = page.locator("section[aria-label='Project History']");
  await expect(restoredHistory.getByText("Before restoring Before edits", { exact: true })).toBeVisible();
  await expect(page.locator(".cm-content").first()).not.toContainText("History acceptance edited");

  await page.getByRole("button", { name: "Project Options" }).click();
  await openProjectSubmenu(page, "Export");
  const archivePromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click();
  const archive = await archivePromise;
  const archivePath = await archive.path();
  expect(archivePath).toBeTruthy();
  await page.getByRole("button", { name: "Project Options" }).click();
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project", exact: true }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: archive.suggestedFilename(), mimeType: "application/zip", buffer: await readFile(archivePath!) });
  const projectPicker = page.getByRole("combobox", { name: "Select project" });
  await projectPicker.click();
  await expect(page.getByRole("option")).toHaveCount(2, { timeout: 15_000 });
  await page.keyboard.press("Escape");
  await expect(page.locator(".cm-content").first()).toContainText("Counter", { timeout: 20_000 });
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.screenshot({ path: "test-results/dx-maintenance-imported-project.png", fullPage: true });
});
