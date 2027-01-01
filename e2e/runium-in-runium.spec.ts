import { ensureActivityOpen } from "./helpers/activity";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "@playwright/test";
import { acceptRuniumDialog } from "./helpers/runiumSelect";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";

test("load Runium source, edit it, and save through the visible IDE", async ({ page }) => {
  // This imports and exports the entire repository. The suite's 60s default
  // also includes indexing, editing, reload and ZIP compression on CI.
  test.setTimeout(120_000);
  // The source tree and project metadata fit the importer's 512-entry limit.
  // The full repository and browser test fixtures exceed it.
  const sourceArchive = execFileSync("git", [
    "archive", "--format=zip", "HEAD", "src", "pnpm-lock.yaml", "README.md", "package.json", "index.html",
  ], { maxBuffer: 20 * 1024 * 1024 });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/workspace");

  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Runium source dogfood");
  await expect(page.getByRole("region", { name: "Project options" })).toBeHidden();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();

  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await page.getByRole("menuitem", { name: "Import ZIP", exact: true }).click();
  const archiveInput = page.locator('input[type="file"][accept=".zip,application/zip"]').last();
  await archiveInput.setInputFiles({ name: "runium-source.zip", mimeType: "application/zip", buffer: sourceArchive });
  const compatibilityDialog = page.getByRole("dialog", { name: "Review import compatibility" });
  await expect(compatibilityDialog).toBeVisible();
  await expect(compatibilityDialog).toContainText("Node.js APIs");
  await compatibilityDialog.getByRole("button", { name: "Import source files" }).click();
  const conflictDialog = page.getByRole("dialog", { name: "Resolve import conflict" });
  await expect(conflictDialog).toBeVisible();
  const applyToRemaining = conflictDialog.locator(".runium-dialog-apply input[type=checkbox]");
  await expect(applyToRemaining).toBeVisible();
  await applyToRemaining.check();
  await expect(applyToRemaining).toBeChecked();
  await conflictDialog.getByRole("button", { name: /Keep both .* files/ }).click();

  const tree = page.getByRole("tree", { name: "Project files" });
  await expect(tree.getByRole("button", { name: "codePlayground.css", exact: true })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Collapse all folders" }).click();
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await page.getByRole("menuitem", { name: "Expand all folders" }).click();
  expect(await tree.getByRole("treeitem").count()).toBeGreaterThan(200);
  await tree.getByRole("button", { name: "codePlayground.css", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor src/components/Utilities/codePlayground.css" });
  await editor.click();
  await editor.press("ControlOrMeta+f");
  const find = page.getByRole("textbox", { name: "Find" });
  await expect(find).toBeVisible();
  await find.fill("color: #8a8a8a;");
  await find.press("Escape");
  await expect(editor).toBeFocused();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n/* Runium self development marker */\n");
  await editor.press("ControlOrMeta+f");
  await find.fill("Runium self development marker");
  await expect(find).toBeVisible();
  await find.press("Escape");
  await expect(editor).toBeFocused();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.screenshot({ path: "test-results/runium-in-runium-source-edit.png", fullPage: true });
  await page.reload();
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await pro.getAttribute("aria-pressed") !== "true") await pro.click();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "codePlayground.css", exact: true }).click();
  const restoredEditor = page.getByRole("textbox", { name: "Code editor src/components/Utilities/codePlayground.css" });
  await expect(restoredEditor).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  const downloadPromise = page.waitForEvent("download", { timeout: 60_000 });
  await clickProjectSubmenuAction(page, "Export", "Source ZIP");
  const download = await Promise.race([
    downloadPromise,
    page.locator(".runium-dialog").waitFor({ state: "visible", timeout: 60_000 }).then(async () => {
      throw new Error("Export requires attention: " + await page.locator(".runium-dialog").innerText());
    }),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  const exportPath = test.info().outputPath("runium-source-export.zip");
  await download.saveAs(exportPath);
  const exported = unzipSync(await readFile(exportPath));
  const css = Object.entries(exported).find(([name]) => name.endsWith("src/components/Utilities/codePlayground.css"));
  expect(css).toBeDefined();
  expect(strFromU8(css![1])).toContain("Runium self development marker");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const problems = page.getByRole("list", { name: "Problem list" });
  await expect(problems).toContainText("Cannot resolve project import");
  await expect(problems).toContainText("This preview exceeds the 2 MiB source limit.");
});
