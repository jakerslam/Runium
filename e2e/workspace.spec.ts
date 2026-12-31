import { openPlaygroundSettings } from "./helpers/projectMenu";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync, zipSync } from "fflate";
import { createCodeStudioArtifact } from "../src/components/Utilities/codeStudioArtifact";
import { makeProject } from "../src/components/Utilities/codePlaygroundHelpers";
import { acceptRuniumDialog, chooseRuniumOption } from "./helpers/runiumSelect";

test("advanced default workbench groups diagnostics and retains preview", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByText("Problems", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Problem list" })).toHaveText("No problems found.");
  await expect(page.getByText("Console", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Output", { exact: true }).first()).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toBeVisible();
  const diagnosticTabs = page.locator(".dv-tabs-and-actions-container").filter({ hasText: "Problems" }).filter({ hasText: "Console" });
  await expect(diagnosticTabs.getByText("Output", { exact: true })).toBeVisible();
  const preview = await page.getByTitle("Runium Preview").boundingBox();
  expect(preview?.height ?? 0).toBeGreaterThan(560);
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.screenshot({ path: "test-results/advanced-workbench-1440.png" });
});

test("narrow workspace keeps primary actions and keyboard project navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const header = page.locator(".rn-project-header");
  for (const name of ["Simple Dev", "Vibe Code", "Project Options", "More workspace actions", "Run"]) {
    await expect(header.getByRole("button", { name, exact: true })).toBeInViewport();
  }
  await header.getByRole("button", { name: "More workspace actions" }).click();
  for (const name of ["Project settings", "Publish", "Share"]) {
    await expect(header.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await header.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByLabel("Publish to GitHub Pages")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(header.getByRole("button", { name: "Pro Dev", exact: true })).toBeHidden();
  const project = header.getByRole("button", { name: "Project Options" });
  await project.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".rn-project-submenu").filter({ hasText: "New project" }).locator("summary")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(project).toBeFocused();
  await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.screenshot({ path: "test-results/simple-workbench-390.png" });
});

test("phone view falls back without replacing the saved desktop view and ignores height changes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspace");
  const header = page.locator(".rn-project-header");
  const advanced = header.getByRole("button", { name: "Pro Dev", exact: true });
  await advanced.click();
  const storedProjectKey = await page.evaluate(() => Object.keys(localStorage).find(key => key.startsWith("runium:view:")));
  expect(storedProjectKey).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(header.getByRole("button", { name: "Pro Dev", exact: true })).toBeHidden();
  await expect(header.getByRole("button", { name: "Simple Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key!), storedProjectKey)).toBe("advanced");
  await page.setViewportSize({ width: 390, height: 410 });
  await expect(header.getByRole("button", { name: "Simple Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 820, height: 768 });
  await expect(advanced).toBeVisible();
  await expect(advanced).toHaveAttribute("aria-pressed", "false");
  await advanced.click();
  await expect(advanced).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(header.getByRole("button", { name: "Simple Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 820, height: 390 });
  await expect(advanced).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key!), storedProjectKey)).toBe("advanced");
  await expect(advanced).toBeVisible();
});

test("view customization lists available views even when hidden from the toolbar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspace");
  const header = page.locator(".rn-project-header");
  const customize = header.getByRole("button", { name: "Customize visible views" });
  await customize.click();
  const menu = page.getByRole("menu", { name: "Visible workspace views" });
  const vibe = menu.getByRole("menuitemcheckbox", { name: "Vibe Code" });
  if (await vibe.getAttribute("aria-checked") === "true") await vibe.click();
  await expect(vibe).toHaveAttribute("aria-checked", "false");
  await expect(header.getByRole("button", { name: "Vibe Code", exact: true })).toHaveCount(0);
  await vibe.click();
  await expect(vibe).toHaveAttribute("aria-checked", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(menu.getByRole("menuitemcheckbox", { name: "Pro Dev" })).toHaveCount(0);
  await expect(menu.getByRole("menuitemcheckbox", { name: "Visual Dev" })).toHaveCount(0);
  await header.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Project options" }).getByRole("button", { name: "Project settings", exact: true }).click();
  await page.getByRole("checkbox", { name: "Allow Pro Dev on phone-sized screens" }).check();
  await page.getByRole("button", { name: "Close settings" }).click();
  await customize.click();
  await expect(menu.getByRole("menuitemcheckbox", { name: "Pro Dev" })).toBeVisible();
});

test("small screen Pro Dev override is accessible and persists", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const header = page.locator(".rn-project-header");
  await expect(header.getByRole("button", { name: "Pro Dev", exact: true })).toBeHidden();
  await header.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Project options" }).getByRole("button", { name: "Project settings", exact: true }).click();
  const override = page.getByRole("checkbox", { name: "Allow Pro Dev on phone-sized screens" });
  await override.check();
  await expect(header.getByRole("button", { name: "Pro Dev", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("lycium.code-studio.playground.preferences.v1") ?? "{}").advancedOnSmallScreens)).toBe(true);
  await override.uncheck();
  await expect(header.getByRole("button", { name: "Pro Dev", exact: true })).toBeHidden();
});

test("project library deep route survives navigation and reload on static hosting", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("link", { name: "Open Library" }).click();
  await expect(page).toHaveURL(/#\/home\/library$/);
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();

  await page.screenshot({ path: "test-results/projects-route-after.png", fullPage: true });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Open My Sandbox", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
});

test("workspace backup can be restored as a separate project", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator(".rn-project-submenu").filter({ hasText: "Backup and restore" }).locator("summary").click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Back up workspace" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const backup = await readFile(path!, "utf8");
  expect(JSON.parse(backup).format).toBe("runium-workspace");
  await page.locator('input[type="file"][accept=".json,application/json"]').setInputFiles({
    name: "backup.json", mimeType: "application/json", buffer: Buffer.from(backup),
  });
  await acceptRuniumDialog(page);
  const projectPicker = page.getByRole("combobox", { name: "Select project" });
  await projectPicker.click();
  await expect(page.getByRole("option")).toHaveCount(2);
  await page.keyboard.press("Escape");
});

test("project ZIP download completes with readable source files", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator(".rn-project-submenu").filter({ hasText: "Export" }).locator("summary").click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const entries = unzipSync(await readFile(path!));
  expect(Object.keys(entries)).toContain("index.html");
  expect(strFromU8(entries["index.html"]!)).toContain("Counter");
});

test("ZIP import resolves conflicts with accessible choices and safe cancellation", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Explorer actions" }).click();
  const archive = zipSync({ "index.html": new TextEncoder().encode("<h1>Imported page</h1>"), "styles.css": new TextEncoder().encode("body { color: purple; }"), "script.js": new TextEncoder().encode("console.log('updated script')"), "notes/readme.txt": new TextEncoder().encode("Imported notes") });
  const input = page.locator('input[type="file"][accept=".zip,application/zip"]');
  await input.setInputFiles({ name: "conflicts.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  const dialog = page.getByRole("dialog", { name: "Resolve import conflict" });
  await expect(dialog).toContainText("index.html already exists");
  await expect(dialog.getByRole("checkbox", { name: "Apply this choice to all remaining conflicts" })).not.toBeChecked();
  await expect(dialog.getByRole("button", { name: "Keep both index.html files" })).toBeFocused();
  await page.screenshot({ path: "test-results/import-conflict-choice.png" });
  await dialog.getByRole("button", { name: "Keep both index.html files" }).click();
  const nextDialog = page.getByRole("dialog", { name: "Resolve import conflict" });
  await expect(nextDialog).toContainText("styles.css already exists");
  await nextDialog.getByRole("checkbox", { name: "Apply this choice to all remaining conflicts" }).check();
  await nextDialog.getByRole("button", { name: "Replace styles.css" }).click();
  const tree = page.getByRole("tree", { name: "Project files" });
  await expect(tree.getByRole("treeitem", { name: /index \(2\)\.html/ })).toBeVisible();
  await expect(tree.getByRole("treeitem", { name: /notes\/readme\.txt/ })).toBeVisible();
  await tree.getByRole("treeitem", { name: /styles\.css/ }).getByRole("button").first().click();
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toContainText("body { color: purple; }");
  await tree.getByRole("treeitem", { name: /script\.js/ }).getByRole("button").first().click();
  await expect(page.getByRole("textbox", { name: "Code editor script.js" })).toContainText("console.log('updated script')");

  await page.getByRole("button", { name: "Explorer actions" }).click();
  const cancelledArchive = zipSync({ "index.html": new TextEncoder().encode("<h1>Should not import</h1>"), "cancelled.txt": new TextEncoder().encode("No changes") });
  await input.setInputFiles({ name: "cancelled.zip", mimeType: "application/zip", buffer: Buffer.from(cancelledArchive) });
  await page.getByRole("dialog", { name: "Resolve import conflict" }).getByRole("button", { name: "Cancel" }).click();
  await expect(tree.getByRole("treeitem", { name: /cancelled\.txt/ })).toHaveCount(0);
  await expect(tree.getByRole("treeitem", { name: /index \(2\)\.html/ })).toBeVisible();
});

test("Project Options dismisses outside the popover before Explorer actions", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await expect(page.getByRole("region", { name: "Project options" })).toBeVisible();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("region", { name: "Project options" })).toHaveCount(0);
  await page.getByRole("button", { name: "Explorer actions" }).click();
  const menu = page.getByRole("menu", { name: "Explorer actions" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: /New File|New Folder/i })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "Upload Files" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Select paths" })).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitemcheckbox", { name: /Show hidden files/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Explorer actions" })).toBeFocused();
});

test("Project menu groups actions and reveals utilities through submenus", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  const menu = page.getByRole("region", { name: "Project options" });
  await page.screenshot({ path: "test-results/project-menu-desktop.png" });
  for (const group of ["Creation", "Project management", "Utilities"]) {
    await expect(menu.getByRole("region", { name: group })).toBeVisible();
  }
  const exportMenu = menu.locator(".rn-project-submenu").filter({ hasText: "Export" });
  await exportMenu.locator("summary").click();
  await expect(exportMenu.getByRole("button", { name: "Source ZIP" })).toBeVisible();
  await expect(exportMenu.getByRole("button", { name: "Copy compiled HTML" })).toBeVisible();
  await menu.getByRole("button", { name: "Project settings" }).click();
  const settingsDialog = page.getByRole("dialog", { name: "Project Settings" });
  const settings = settingsDialog.getByRole("region", { name: "Project Settings" });
  await expect(settingsDialog).toBeVisible();
  await expect(settingsDialog.getByRole("button", { name: "Close settings" })).toBeFocused();
  await expect(settings.getByText("Default development view")).toBeVisible();
  await expect(settings.getByLabel("Automatic formatting")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settingsDialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Project settings", exact: true })).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Project Options" }).click();
  await expect(page.getByRole("region", { name: "Project options" })).toBeVisible();
  await page.screenshot({ path: "test-results/project-menu-mobile.png" });
});

test("renaming a project uses the accessible Runium dialog, not a browser prompt", async ({ page }) => {
  const browserDialogs: string[] = [];
  page.on("dialog", dialog => {
    browserDialogs.push(dialog.type);
    void dialog.dismiss();
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "Rename project", exact: true }).click();

  const renameDialog = page.getByRole("dialog", { name: "Rename project" });
  await expect(renameDialog).toBeVisible();
  const projectName = renameDialog.getByRole("textbox", { name: "Project name" });
  await expect(projectName).toHaveValue("My Sandbox");
  await projectName.fill("Rename Smoke");
  await projectName.press("Enter");

  await expect(renameDialog).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("Rename Smoke");
  expect(browserDialogs).toEqual([]);
});

test("stopped preview stays stopped until Run and auto-run still updates a live preview", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();

  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.fill("<main><h1>Pending edit before Stop</h1></main>");
  await page.getByRole("button", { name: "Stop Preview" }).click();
  await expect(page.getByText("Preview stopped · Run to resume")).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toHaveCount(0);
  await page.waitForTimeout(700);
  await expect(page.getByText("Preview stopped · Run to resume")).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toHaveCount(0);

  await editor.fill("<main><h1>Edited while stopped</h1></main>");
  await page.waitForTimeout(700);
  await expect(page.getByText("Preview stopped · Run to resume")).toBeVisible();
  await expect(page.getByTitle("Runium Preview")).toHaveCount(0);

  await page.getByRole("button", { name: "Run preview", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Edited while stopped" })).toBeVisible();
  await editor.fill("<main><h1>Auto-run still works</h1></main>");
  await expect(preview.getByRole("heading", { name: "Auto-run still works" })).toBeVisible();
});

test("authored exercise checks run in the embed", async ({ page }) => {
  const project = makeProject("Exercise", "blank");
  project.files = [
    { id: "source", name: "answer.js", lang: "js", content: "export const answer = 42;" },
    { id: "test", name: "answer.test.js", lang: "js", content: "import { answer } from './answer.js'; test('correct answer', () => assert.equal(answer, 42)); test('wrong answer', () => assert.equal(answer, 0));" },
  ];
  const artifact = { ...createCodeStudioArtifact(project), testFile: "answer.test.js" };
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto("/embed/code-studio#code=" + encoded);
  await page.getByRole("button", { name: "Run exercise checks" }).click();
  const results = page.getByRole("list", { name: "Exercise results" });
  await expect(results).toContainText("Passed: correct answer");
  await expect(results).toContainText("Failed: wrong answer");
  await results.getByText("Failure details").click();
  await expect(results).toContainText("Expected 0, received 42");
  await expect(page.getByRole("status")).toContainText("1 of 2 checks passed.");
});

test("simple file creation survives switching to advanced and back", async ({ page }) => {
  await page.goto("/workspace?workspace=playground");
  const files = page.getByRole("button", { name: "Files", exact: true });
  if (await files.getAttribute("aria-expanded") !== "true") await files.click();
  await page.getByRole("button", { name: "New file", exact: true }).click();
  const input = page.locator(".cp-explorer-create-input");
  await input.fill("src/helper.js");
  await input.press("Enter");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  if (await files.getAttribute("aria-expanded") !== "true") await files.click();
  await expect(page.locator(".cs-simple-fileview").getByRole("button", { name: "helper.js", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close FileView" }).click();
  await page.getByRole("button", { name: "Stop Preview", exact: true }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
});

test("local project library manages favorites and metadata", async ({ page }) => {
  await page.goto("/workspace");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("link", { name: "Open Library" }).click();
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Actions for My Sandbox" }).click();
  await page.getByRole("button", { name: "Add to favorites" }).click();
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await page.getByRole("button", { name: "Actions for My Sandbox" }).click();
  await page.getByRole("button", { name: "Project details" }).click();
  await page.getByRole("textbox", { name: "Description" }).fill("Counter example");
  await page.getByRole("textbox", { name: "Collection" }).fill("Examples");
  await page.getByRole("button", { name: "Save details" }).click();
  await page.getByRole("searchbox", { name: "Search projects" }).fill("Counter example");
  await expect(page.getByRole("button", { name: "Open My Sandbox" })).toBeVisible();
  await page.getByRole("button", { name: "Actions for My Sandbox" }).click();
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await acceptRuniumDialog(page);
  await page.getByRole("button", { name: "Trash", exact: true }).click();
  await page.getByRole("button", { name: "Actions for My Sandbox" }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(page.getByRole("button", { name: "Open My Sandbox" })).toBeVisible();
});

test("project library exposes storage status, backup recovery, and per-project export", async ({ page }) => {
  await page.addInitScript(() => {
    let persisted = false;
    Object.defineProperty(navigator, "storage", { configurable: true, value: {
      estimate: async () => ({ usage: 512, quota: 2048 }),
      persisted: async () => persisted,
      persist: async () => { persisted = true; return true; },
    } });
  });
  await page.goto("/workspace");
  await page.keyboard.press("ControlOrMeta+s");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("link", { name: "Open Library" }).click();
  await page.getByRole("button", { name: "Actions for My Sandbox" }).click();
  const zipPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export source ZIP" }).click();
  expect((await zipPromise).suggestedFilename()).toBe("My-Sandbox.zip");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("navigation", { name: "Settings navigation" }).getByRole("button", { name: "Workspace" }).click();
  const ownership = page.getByRole("region", { name: "Local storage and backups" });
  await expect(ownership).toContainText("512 B used of 2.0 KB available");
  await ownership.getByRole("button", { name: "Request persistent storage" }).click();
  await expect(page.getByRole("status")).toContainText("Persistent storage is enabled");
  const backupPromise = page.waitForEvent("download");
  await ownership.getByRole("button", { name: "Back up workspace" }).click();
  const backupPath = await (await backupPromise).path();
  expect(backupPath).toBeTruthy();
  const downloadedBackup = JSON.parse(await readFile(backupPath!, "utf8"));
  expect(downloadedBackup.format).toBe("runium-workspace");
  expect(downloadedBackup.projects).toHaveLength(1);
  const restoreChooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Restore backup" }).click();
  await (await restoreChooser).setFiles(backupPath!);
  await acceptRuniumDialog(page);
  await expect(page.getByRole("button", { name: "Open My Sandbox" })).toHaveCount(2);
  await expect(page.getByText("Projects imported.", { exact: true })).toBeVisible();
});

test("legacy project collection migrates without losing projects", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    const request = indexedDB.open("lycium-code-studio", 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.createObjectStore("projects");
      db.createObjectStore("snapshots");
      store.put([{ id: "legacy", name: "Legacy project", packages: [],
        files: [{ id: "file", name: "index.html", lang: "html", content: "<h1>Preserved</h1>" }] }], "lycium_code_sandbox_projects_v1");
    };
    request.onsuccess = () => request.result.close();
  });
  await page.goto("/projects");
  await expect(page.getByRole("button", { name: "Open Legacy project" })).toBeVisible();
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("lycium-code-studio");
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    const record = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(["project-records", "project-file-content"]);
      const request = tx.objectStore("project-records").get("legacy");
      request.onsuccess = () => {
        const project = request.result;
        const files = tx.objectStore("project-file-content").index("projectId").getAll("legacy");
        files.onsuccess = () => resolve({ ...project, files: project.files.map((file: { id: string }) => ({
          ...file, content: files.result.find((body: { id: string }) => body.id === file.id)?.content
        })) });
        files.onerror = () => reject(files.error);
      }; request.onerror = () => reject(request.error);
    });
    db.close(); return record;
  });
  expect(stored).toMatchObject({ id: "legacy", files: [{ content: "<h1>Preserved</h1>" }] });
});

test("custom preview dimensions apply and reset", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByText("Size", { exact: true }).click();
  await page.getByRole("spinbutton", { name: "Width (px)" }).fill("640");
  await page.getByRole("spinbutton", { name: "Height (px)" }).fill("480");
  const frame = page.getByTitle("Runium Preview");
  await expect(frame).toHaveCSS("width", "640px");
  await expect(frame).toHaveCSS("height", "480px");
  await page.getByRole("button", { name: "Reset size" }).click();
  await expect(frame).not.toHaveCSS("height", "480px");
});

test("embedded console forwards debug and unhandled rejections", async ({ page }) => {
  const project = makeProject("Console", "blank");
  project.files = [
    { id: "html", name: "index.html", lang: "html", content: "<main>Console fixture</main>" },
    { id: "js", name: "script.js", lang: "js", content: "console.debug('debug marker'); Promise.reject(new Error('rejection marker'));" },
  ];
  const artifact = createCodeStudioArtifact(project);
  artifact.execution.autoRun = true;
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto("/embed/code-studio#code=" + encoded);
  await expect(page.getByLabel("Console output")).toContainText("debug marker");
  await expect(page.getByRole("alert")).toContainText("rejection marker");
});

test("layout presets preserve the running preview", async ({ page }) => {
  await page.goto("/workspace");
  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await preview.getByRole("button", { name: "+" }).click();
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await chooseRuniumOption(page, page.getByLabel("Workspace layout", { exact: true }), "Debugging");
  await chooseRuniumOption(page, page.getByLabel("Workspace layout", { exact: true }), "Preview focused");
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
  await chooseRuniumOption(page, page.getByLabel("Workspace layout", { exact: true }), "Default development");
  await expect(preview.getByText("1", { exact: true })).toBeVisible();
});

test("simple editor preferences persist", async ({ page }) => {
  await page.goto("/workspace");
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  if (await simple.getAttribute("aria-pressed") !== "true") await simple.click();
  await openPlaygroundSettings(page);
  const settings = page.getByRole("region", { name: "Playground settings" });
  await chooseRuniumOption(page, settings.getByLabel("Indent using"), "Tabs");
  await chooseRuniumOption(page, settings.getByLabel("Font size"), "16px");
  await page.reload();
  await openPlaygroundSettings(page);
  await expect(settings.getByLabel("Indent using")).toHaveAttribute("data-value", "tabs");
  await expect(settings.getByLabel("Font size")).toHaveAttribute("data-value", "16");
});

test("switching workspace views preserves the live document", async ({ page }) => {
  await page.goto("/workspace");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await preview.getByRole("button", { name: "+" }).click();
  const count = preview.locator("#count");
  await expect(count).toHaveText("1");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(count).toHaveText("1");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await expect(count).toHaveText("1");
});

test("classic scripts share globals in authored order", async ({ page }) => {
  const project = makeProject("Classic scripts", "blank");
  project.previewDocument = "index.html";
  project.files = [
    { id: "html", name: "index.html", lang: "html", content: '<html><head><script src="first.js"></script></head><body><p id="result"></p><script src="second.js"></script></body></html>' },
    { id: "first", name: "first.js", lang: "js", content: 'var sharedValue = "first";' },
    { id: "second", name: "second.js", lang: "js", content: 'document.querySelector("#result").textContent = sharedValue + " second";' },
  ];
  const artifact = createCodeStudioArtifact(project);
  artifact.execution.autoRun = true;
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto("/embed/code-studio#code=" + encoded);
  await expect(page.frameLocator('iframe[title="Example result"]').getByText("first second")).toBeVisible();
});

test("Babel and custom PostCSS plugins transform preview without mutating source", async ({ page }) => {
  await page.goto("/workspace");
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  if (await simple.getAttribute("aria-pressed") !== "true") await simple.click();
  await openPlaygroundSettings(page);
  const settings = page.getByRole("region", { name: "Playground settings" });

  await settings.locator("summary").filter({ hasText: "Plugin settings" }).click();
  // Enable Babel Pipeline + Do Expressions preset, then add PostCSS Simple Vars + Nested + Calc
  await settings.getByRole("button", { name: "Preset: Pipeline + Do Expressions" }).click();
  await chooseRuniumOption(page, settings.getByLabel("Select PostCSS plugin"), "PostCSS Simple Vars");
  await settings.getByRole("button", { name: "Add PostCSS plugin" }).click();
  await chooseRuniumOption(page, settings.getByLabel("Select PostCSS plugin"), "PostCSS Nested");
  await settings.getByRole("button", { name: "Add PostCSS plugin" }).click();
  await chooseRuniumOption(page, settings.getByLabel("Select PostCSS plugin"), "PostCSS Calc");
  await settings.getByRole("button", { name: "Add PostCSS plugin" }).click();
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();

  const editors = page.locator(".cs-playground-editor .cm-content");
  // HTML
  await editors.nth(0).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('<div class="card"><span id="badge">pending</span></div>');
  // CSS using $var, nesting, and calc()
  await editors.nth(1).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("$pad: 12px;\n.card {\n  padding: calc($pad * 2);\n  #badge { color: rgb(10, 20, 30); }\n}");
  // JS using Babel |> pipeline operator and do expression
  await editors.nth(2).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('const double = n => n * 2;\nconst result = 21 |> double(%) |> do { if (% > 40) { "babel-ok:" + %; } else { "no"; } };\ndocument.querySelector("#badge").textContent = result;');

  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.locator("#badge")).toHaveText("babel-ok:42", { timeout: 15_000 });
  await expect(preview.locator(".card")).toHaveCSS("padding", "24px");
  await expect(preview.locator("#badge")).toHaveCSS("color", "rgb(10, 20, 30)");

  // Manual Run preserves behavior
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.locator("#badge")).toHaveText("babel-ok:42", { timeout: 15_000 });

  // Original source in editors remains untransformed
  await expect(editors.nth(2)).toContainText("|>");
  await expect(editors.nth(1)).toContainText("$pad: 12px");

  // Actionable error with plugin name and location on invalid PostCSS variable
  await editors.nth(1).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(".card { color: $missingToken; }");
  await expect(page.locator(".cs-playground-error")).toContainText("Stale preview ·", { timeout: 15_000 });
  await expect(page.locator(".cs-playground-error")).toContainText("PostCSS (postcss-simple-vars)", { timeout: 15_000 });
  // Previous working preview remains visible while stale
  await expect(preview.locator("#badge")).toHaveText("babel-ok:42");
});

test("mixed-technology project auto-detects processors and exposes Build manifest", async ({ page }) => {
  await page.goto("/workspace");
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  if (await simple.getAttribute("aria-pressed") !== "true") await simple.click();
  await openPlaygroundSettings(page);
  const settings = page.getByRole("region", { name: "Playground settings" });
  await chooseRuniumOption(page, settings.getByLabel("HTML preprocessor"), "Markdown");
  await chooseRuniumOption(page, settings.getByLabel("CSS preprocessor"), "scss");
  await chooseRuniumOption(page, settings.getByLabel("JavaScript preprocessor"), "typescript");
  await expect(settings).toContainText("Detected processors");
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();

  const editors = page.locator(".cs-playground-editor .cm-content");
  await editors.nth(0).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("# Mixed Title");
  await editors.nth(1).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("$accent: rgb(20, 40, 60); h1 { color: $accent; }");
  await editors.nth(2).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('const msg: string = "ts-ok"; document.querySelector("h1")!.dataset.status = msg;');

  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.locator("h1")).toHaveText("Mixed Title", { timeout: 15_000 });
  await expect(preview.locator("h1")).toHaveCSS("color", "rgb(20, 40, 60)");
  await expect(preview.locator("h1")).toHaveAttribute("data-status", "ts-ok");
});

test("automatic per-file processor detection compiles mixed extensions without global settings", async ({ page }) => {
  const project = makeProject("Auto Mixed", "blank");
  project.previewDocument = "about.html";
  project.entryFile = "main.ts";
  project.files = [
    { id: "md", name: "about.md", lang: "html", content: "# Auto Markdown" },
    { id: "scss", name: "theme.scss", lang: "css", content: "$fg: rgb(30, 60, 90); h1 { color: $fg; }" },
    { id: "ts", name: "main.ts", lang: "js", content: 'const label: string = "auto-ts"; document.querySelector("h1")!.dataset.auto = label;' },
  ];
  const artifact = createCodeStudioArtifact(project);
  artifact.execution.autoRun = true;
  const encoded = Buffer.from(encodeURIComponent(JSON.stringify(artifact))).toString("base64");
  await page.goto("/embed/code-studio#code=" + encoded);
  const frame = page.frameLocator('iframe[title="Example result"]');
  await expect(frame.locator("h1")).toHaveText("Auto Markdown", { timeout: 15_000 });
  await expect(frame.locator("h1")).toHaveCSS("color", "rgb(30, 60, 90)");
  await expect(frame.locator("h1")).toHaveAttribute("data-auto", "auto-ts");
});

test("custom templates persist, duplicate, and delete in the Project Library", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const templateSubmenu = page.getByRole("region", { name: "Project options" }).locator(".rn-project-submenu").filter({ hasText: "Templates" });
  await templateSubmenu.locator("summary").click();
  await templateSubmenu.getByRole("button", { name: "Save current project as template", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("link", { name: "Open Library" }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  const section = page.getByRole("region", { name: "Custom templates" });
  await expect(section).toBeVisible();
  await expect(section.locator("article")).toHaveCount(1);
  await section.getByRole("button", { name: "Preview template" }).click();
  await expect(section.getByRole("region", { name: /Preview of/ })).toBeVisible();
  await section.getByRole("button", { name: /Manage template/ }).click();
  await page.getByRole("button", { name: "Edit description" }).click();
  await acceptRuniumDialog(page, "Reusable counter starter");
  await expect(section.getByText("Reusable counter starter", { exact: true })).toBeVisible();
  await section.getByRole("button", { name: /Manage template/ }).click();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(section.locator("article")).toHaveCount(2);
  await page.reload();
  await expect(section.locator("article")).toHaveCount(2);
  const exportPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export templates" }).click();
  expect((await exportPromise).suggestedFilename()).toBe("runium-templates.json");
  await section.getByRole("button", { name: /Manage template/ }).last().click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await acceptRuniumDialog(page);
  await expect(section.locator("article")).toHaveCount(1);
  await section.getByRole("button", { name: "Use template" }).click();
  await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toBeVisible();

});

test("custom JSX pragma (h) and interactive state render in preview", async ({ page }) => {
  await page.goto("/workspace");
  const simple = page.getByRole("button", { name: "Simple Dev", exact: true });
  if (await simple.getAttribute("aria-pressed") !== "true") await simple.click();
  await openPlaygroundSettings(page);
  const settings = page.getByRole("region", { name: "Playground settings" });
  await settings.locator("summary").filter({ hasText: "Plugin settings" }).click();
  await settings.getByRole("button", { name: "Preset: Classic JSX (h pragma)" }).click();
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();

  const editors = page.locator(".cs-playground-editor .cm-content");
  await editors.nth(0).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('<div id="root"></div>');
  await editors.nth(2).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText([
    'function h(tag, props, ...children) {',
    '  const el = document.createElement(tag);',
    '  for (const [k, v] of Object.entries(props || {})) {',
    '    if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);',
    '    else el.setAttribute(k, v);',
    '  }',
    '  for (const c of children.flat()) el.append(c);',
    '  return el;',
    '}',
    'let count = 0;',
    'const render = () => {',
    '  const root = document.querySelector("#root");',
    '  root.replaceChildren(<button id="inc" onClick={() => { count++; render(); }}>Count: {String(count)}</button>);',
    '};',
    'render();',
  ].join("\n"));

  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.locator("#inc")).toHaveText("Count: 0", { timeout: 15_000 });
  await preview.locator("#inc").click();
  await expect(preview.locator("#inc")).toHaveText("Count: 1");
});
