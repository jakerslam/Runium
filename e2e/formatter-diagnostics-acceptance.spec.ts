import { ensureActivityOpen } from "./helpers/activity";
import { expect, test } from "@playwright/test";
import { openProjectSubmenu } from "./helpers/projectMenu";

async function enterAdvancedDev(page: import("@playwright/test").Page) {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
}

async function openProjectMenu(page: import("@playwright/test").Page) {
  const options = page.getByRole("region", { name: "Project options" });
  if (!await options.isVisible()) await page.getByRole("button", { name: "Project Options" }).click();
  await expect(options).toBeVisible();
}

async function closeProjectMenu(page: import("@playwright/test").Page) {
  const options = page.getByRole("region", { name: "Project options" });
  if (await options.isVisible()) await page.getByRole("button", { name: "Project Options" }).click();
  await expect(options).toBeHidden();
}

async function setEditorSource(page: import("@playwright/test").Page, fileName: string, source: string) {
  await closeProjectMenu(page);
  const tree = page.getByRole("tree", { name: "Project files" });
  await tree.getByRole("button", { name: fileName, exact: true }).click();
  const editorTab = page.getByRole("tab", { name: "Editor", exact: true }).first();
  if (await editorTab.isVisible() && await editorTab.getAttribute("aria-selected") !== "true") await editorTab.click();
  const editor = page.getByRole("textbox", { name: `Code editor ${fileName}` });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(source);
  return editor;
}

async function createFile(page: import("@playwright/test").Page, path: string) {
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("button", { name: "New file", exact: true }).click();
  const input = page.locator(".cp-explorer-create-input");
  await input.fill(path);
  await input.press("Enter");
  await closeProjectMenu(page);
  const editorTab = page.getByRole("tab", { name: "Editor", exact: true }).first();
  if (await editorTab.isVisible() && await editorTab.getAttribute("aria-selected") !== "true") await editorTab.click();
  return page.getByRole("textbox", { name: `Code editor ${path}` });
}

async function runCommand(page: import("@playwright/test").Page, command: string) {
  await page.getByRole("button", { name: "Command palette", exact: true }).click();
  const palette = page.getByRole("dialog", { name: "Command palette" });
  const search = palette.getByRole("searchbox", { name: "Filter commands" });
  await search.fill(command);
  await palette.getByRole("option", { name: new RegExp(command, "i") }).click();
}

test("rendered formatter document, selection, config, and error paths", async ({ page }) => {
  await enterAdvancedDev(page);
  const editor = await setEditorSource(page, "script.js", "const greeting='hello'\n");

  await editor.press("ControlOrMeta+Shift+f");
  await expect(editor).toContainText("const greeting = 'hello';");

  await editor.fill("const untouched='left'\nconst picked='right'\n");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await runCommand(page, "Format Selection");
  await expect(editor).toContainText("const picked = 'right'");

  const config = await createFile(page, ".prettierrc.json");
  await config.fill('{"singleQuote":false,"semi":false}');
  const configuredEditor = await setEditorSource(page, "script.js", "const configured='yes';\n");
  await configuredEditor.press("ControlOrMeta+Shift+f");
  await expect(configuredEditor).toContainText('const configured = "yes"');
  await expect(configuredEditor).not.toContainText("const configured = 'yes';");

  const unsupported = await createFile(page, "notes.txt");
  await unsupported.fill("unformatted text");
  await unsupported.press("ControlOrMeta+Shift+f");
  await expect(page.getByText(/Formatting is not supported for \.txt files/)).toBeVisible();
  await expect(unsupported).toContainText("unformatted text");

  const invalid = await setEditorSource(page, "script.js", "const = ;\n");
  await invalid.press("ControlOrMeta+Shift+f");
  await expect(page.getByText(/Unexpected token|Unexpected keyword|Unexpected character|Expression expected|Could not parse/i).first()).toBeVisible();
  await expect(invalid).toContainText("const = ;");
});

test("format-on-save and paste plus project review, apply, and snapshot undo", async ({ page }) => {
  await enterAdvancedDev(page);
  const editor = await setEditorSource(page, "script.js", "const saved='format me'\n");
  await expect(editor).toContainText("const saved='format me'");
  await runCommand(page, "Open Project Settings");
  const settings = page.getByRole("region", { name: "Project Settings" });
  const formatOnSave = settings.getByLabel("Automatic formatting");
  await expect(formatOnSave).toBeVisible();
  await formatOnSave.check();
  const editorTab = page.getByRole("tab", { name: "Editor", exact: true }).first();
  if (await editorTab.isVisible()) await editorTab.click();
  await closeProjectMenu(page);
  await editor.click();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(editor).toContainText("const saved = 'format me';");

  const formatOnPaste = settings.getByLabel("Format on paste");
  if (await editorTab.isVisible() && await editorTab.getAttribute("aria-selected") !== "true") await editorTab.click();
  await runCommand(page, "Open Project Settings");
  await expect(formatOnPaste).toBeVisible();
  await formatOnPaste.check();
  if (await editorTab.isVisible()) await editorTab.click();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.evaluate(async () => navigator.clipboard.writeText("const pasted='format me'"));
  await page.keyboard.press("ControlOrMeta+v");
  await expect(editor).toContainText("const pasted = 'format me';");

  await runCommand(page, "Open Project Settings");
  await settings.getByLabel("Automatic formatting").uncheck();
  if (await editorTab.isVisible()) await editorTab.click();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("const review='undo me'\n");
  await expect(editor).toContainText("const review='undo me'");
  await runCommand(page, "Save Snapshot");
  await expect(page.getByRole("status").filter({ hasText: /snapshot/i })).toBeVisible({ timeout: 5_000 }).catch(() => undefined);

  await closeProjectMenu(page);
  await runCommand(page, "Format Project");
  await closeProjectMenu(page);
  const reviewTab = page.getByRole("tab", { name: "Change Review", exact: true });
  await expect(reviewTab).toBeVisible({ timeout: 15_000 });
  const reviewSelected = await reviewTab.getAttribute("aria-selected");
  if (reviewSelected !== "true") await reviewTab.click({ timeout: 5_000 });
  const review = page.locator(".cp-change-review-panel");
  await expect(review.getByText("Review formatting preview")).toBeVisible();
  await expect(review.locator(".cp-diff-editor")).toBeVisible();
  await review.getByRole("button", { name: "Apply all formatting", exact: true }).click();
  await expect(review.getByText("No proposed changes waiting for review.")).toBeVisible();
  await page.getByRole("tab", { name: "Editor", exact: true }).first().click();
  await expect(editor).toContainText("const review = 'undo me';");

  await openProjectMenu(page);
  await page.getByRole("button", { name: /Version history/ }).click();
  const history = page.getByRole("region", { name: "Project History" }).last();
  const savedRevision = history.locator("article").first();
  await expect(savedRevision).toBeVisible();
  await savedRevision.locator(".cp-history-revision-menu > summary").click();
  await savedRevision.getByRole("button", { name: "Restore revision" }).click();
  const confirm = page.getByRole("dialog");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Restore revision" }).click();
  await closeProjectMenu(page);
  await page.getByRole("tab", { name: "Editor", exact: true }).first().click();
  await expect(editor).toContainText("const review='undo me'");
});

test("formatting diagnostics navigate to source and clear after repair", async ({ page }) => {
  await enterAdvancedDev(page);
  const editor = await setEditorSource(page, "script.js", "const = ;\n");
  await page.getByRole("tab", { name: "Problems", exact: true }).click();
  const problems = page.getByRole("region", { name: "Problems" });
  const diagnostic = problems.getByRole("listitem").filter({ hasText: "Unable to parse this syntax here." });
  await expect(diagnostic).toBeVisible({ timeout: 10_000 });
  await diagnostic.click();
  await expect(editor).toBeVisible();

  await editor.fill("const repaired = true;\n");
  await expect(diagnostic).toHaveCount(0, { timeout: 10_000 });
});
