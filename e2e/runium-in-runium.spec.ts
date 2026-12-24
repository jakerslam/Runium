import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { acceptRuniumDialog } from "./helpers/runiumSelect";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";

test("load Runium source, edit it, and save through the visible IDE", async ({ page }) => {
  // Keep the dogfood import focused on the source tree and test fixtures. The
  // full repository includes design evidence images that exceed the importer’s
  // 10 MiB expanded-archive limit, even though they are irrelevant to this test.
  const sourceArchive = execFileSync("git", [
    "archive", "--format=zip", "HEAD", "src", "e2e", "pnpm-lock.yaml", "README.md", "package.json", "index.html",
  ], { maxBuffer: 20 * 1024 * 1024 });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/workspace");

  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Runium source dogfood");
  await expect(page.getByRole("region", { name: "Project options" })).toBeHidden();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();

  await page.getByRole("button", { name: "Files", exact: true }).click();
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
  await page.getByRole("button", { name: "Expand all", exact: true }).click();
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
  await page.keyboard.type("color: #8b8b8b;");
  await editor.press("ControlOrMeta+f");
  await find.fill("color: #8b8b8b;");
  await expect(find).toBeVisible();
  await find.press("Escape");
  await expect(editor).toBeFocused();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/runium-in-runium-source-edit.png", fullPage: true });
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const problems = page.getByRole("list", { name: "Problem list" });
  await expect(problems).toContainText("Cannot resolve project import");
  await expect(problems).toContainText("This preview exceeds the 2 MiB source limit.");
});
